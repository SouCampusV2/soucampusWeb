"use client";

import { useState } from "react";
import { ArrowSquareOut, Check, CircleNotch, Copy, DownloadSimple, Sparkle } from "@phosphor-icons/react";
import { BUTTON_COLORS, BUTTON_PILL, NEW_TAB, TOGGLE_PILL_COLORS } from "@/components/Button";
import { TextField } from "@/components/MapFormParts";
import { ZoomImage } from "@/components/ZoomImage";
import { useHydrated } from "@/lib/useHydrated";
import {
  buildListing,
  forbiddenMentions,
  formAnswers,
  PLATFORM_KEYS,
  PLATFORMS,
  type Listing,
  type ListingSource,
  type PlatformKey,
} from "@/lib/crosspost";

// Тексты и картинки для площадок без API (/admin/crosspost).
//
// Правки и отметка «Posted» живут в localStorage этого браузера: первая
// версия, миграции ради неё не заводили. Другой компьютер их не увидит.

/** ai — текст в полях написал ИИ: у BuiltByBit об этом спрашивает форма. */
type Draft = Listing & { posted: boolean; ai?: boolean };

const storageKey = (s: ListingSource, key: PlatformKey) => `crosspost:${s.kind}:${s.slug}:${key}`;

function readDraft(source: ListingSource, key: PlatformKey): Draft {
  const fresh = { ...buildListing(key, source), posted: false };
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey(source, key)) ?? "null") as Partial<Draft> | null;
    return {
      title: typeof saved?.title === "string" ? saved.title : fresh.title,
      // Поле есть, только если оно есть у площадки.
      summary:
        fresh.summary !== undefined && typeof saved?.summary === "string" ? saved.summary : fresh.summary,
      body: typeof saved?.body === "string" ? saved.body : fresh.body,
      posted: saved?.posted === true,
      ai: saved?.ai === true,
    };
  } catch {
    return fresh;
  }
}

/** Картинка сайта → JPG: webp площадка может и не принять. */
async function saveAsJpg(url: string, name: string, maxBytes = Infinity): Promise<void> {
  // reload: в кэше может лежать ответ на обычный <img>, без разрешения CORS.
  const res = await fetch(url, { cache: "reload" });
  if (!res.ok) throw new Error(`picture answered ${res.status}`);
  const bitmap = await createImageBitmap(await res.blob());
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  // У JPG нет прозрачности — без фона она стала бы чёрной.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  // Не влезла в предел площадки — жмём сильнее, размер кадра не трогаем.
  let blob: Blob | null = null;
  for (const quality of [0.95, 0.88, 0.8, 0.7, 0.6]) {
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= maxBytes) break;
  }
  if (!blob || blob.size > maxBytes) throw new Error("picture is too big");
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}

export function CrosspostKit({ source, aiReady }: { source: ListingSource; aiReady: boolean }) {
  // Черновики — в браузере: до гидратации показать их нечем.
  const hydrated = useHydrated();
  if (!hydrated) {
    return <div className="mt-8 h-96 animate-pulse rounded-3xl bg-zinc-950/[0.04] dark:bg-zinc-50/[0.05]" />;
  }
  return <Kit source={source} aiReady={aiReady} />;
}

function Kit({ source, aiReady }: { source: ListingSource; aiReady: boolean }) {
  const keys = PLATFORM_KEYS.filter((key) => source.kind === "map" || PLATFORMS[key].takesWorks);
  const [active, setActive] = useState<PlatformKey>(keys[0]);
  const [drafts, setDrafts] = useState(
    () => Object.fromEntries(keys.map((key) => [key, readDraft(source, key)])) as Record<PlatformKey, Draft>,
  );
  const [saving, setSaving] = useState(false);
  const [imageNote, setImageNote] = useState<string | null>(null);

  const platform = PLATFORMS[active];
  const draft = drafts[active];
  const answers = formAnswers(active, source);
  const banned = forbiddenMentions(active, `${draft.title}\n${draft.summary ?? ""}\n${draft.body}`);
  const tooLong = platform.titleMax !== undefined && draft.title.length > platform.titleMax;

  function change(patch: Partial<Draft>) {
    save(active, { ...draft, ...patch });
  }

  // Площадка — параметром: ответ ИИ идёт секунды, и вкладку успеют сменить.
  function save(key: PlatformKey, next: Draft) {
    setDrafts((current) => ({ ...current, [key]: next }));
    try {
      window.localStorage.setItem(storageKey(source, key), JSON.stringify(next));
    } catch {
      // Хранилище закрыто — правка проживёт до ухода со страницы.
    }
  }

  async function savePictures() {
    setSaving(true);
    setImageNote(null);
    let failed = 0;
    for (const [i, url] of source.images.entries()) {
      try {
        await saveAsJpg(url, `${source.slug}-${i + 1}.jpg`, platform.imageMaxBytes);
      } catch (err) {
        console.warn("Картинка не сохранилась:", url, err);
        failed += 1;
      }
    }
    setImageNote(
      failed ? `${failed} of ${source.images.length} pictures could not be saved.` : "Pictures sent to your downloads.",
    );
    setSaving(false);
  }

  return (
    <section className="mt-8">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Platform">
        {keys.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === active}
            onClick={() => setActive(key)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
              key === active ? TOGGLE_PILL_COLORS.on : TOGGLE_PILL_COLORS.off
            }`}
          >
            {drafts[key].posted && <Check size={14} weight="bold" aria-label="Posted" />}
            {PLATFORMS[key].label}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          {platform.ai && (
            <AiWriter
              key={active}
              source={source}
              platform={active}
              hint={platform.ai}
              ready={aiReady}
              draft={draft}
              onWrite={(next) => save(active, next)}
            />
          )}
          <div className="space-y-2">
            <TextField id="crosspost-title" label="Title" value={draft.title} onChange={(title) => change({ title })} />
            {tooLong && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                {draft.title.length} characters. {platform.label} takes up to {platform.titleMax}.
              </p>
            )}
            <CopyButton key={`${active}-title`} text={draft.title} label="Copy title" />
          </div>
          {draft.summary !== undefined && (
            <div className="space-y-2">
              <TextField
                id="crosspost-summary"
                label="Summary"
                hint="one line"
                value={draft.summary}
                onChange={(summary) => change({ summary })}
              />
              <CopyButton key={`${active}-summary`} text={draft.summary} label="Copy summary" />
            </div>
          )}
          <div className="space-y-2">
            <label
              htmlFor="crosspost-body"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
            >
              Description{" "}
              <span className="font-normal text-zinc-500 dark:text-zinc-400">
                {platform.format === "bbcode" ? "BBCode" : "Plain text"}
              </span>
            </label>
            <textarea
              id="crosspost-body"
              rows={18}
              value={draft.body}
              onChange={(e) => change({ body: e.target.value })}
              className="w-full rounded-2xl border border-zinc-950/[0.08] bg-transparent px-4 py-3 font-mono text-sm text-zinc-950 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/25 dark:border-zinc-50/[0.08] dark:text-zinc-50"
            />
            {banned.length > 0 && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                Remove outside links before posting: {banned.join(", ")}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <CopyButton key={`${active}-body`} text={draft.body} label="Copy description" />
              <button
                type="button"
                onClick={() => change({ ...buildListing(active, source), ai: false })}
                className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}
              >
                Start over
              </button>
            </div>
          </div>
        </div>

        <aside className="space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">Before you post</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-zinc-600 dark:text-zinc-400">
              {platform.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
          {answers.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">What to pick in the form</h3>
              <dl className="mt-2 space-y-2 text-sm">
                {answers.map((a) => (
                  <div key={a.label} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3">
                    <dt className="text-zinc-500 dark:text-zinc-400">{a.label}</dt>
                    <dd className="break-words text-zinc-950 dark:text-zinc-50">
                      {a.value}
                      {a.warning && (
                        <span className="block text-xs text-zinc-500 dark:text-zinc-400">{a.warning}</span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          <div>
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">Pictures</h3>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {source.images.map((url, i) => (
                <ZoomImage
                  key={url}
                  images={source.images}
                  index={i}
                  title={source.title}
                  className="aspect-video w-full rounded-lg"
                />
              ))}
            </div>
            <button
              type="button"
              onClick={savePictures}
              disabled={saving}
              className={`mt-3 ${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}
            >
              <DownloadSimple size={16} weight="bold" aria-hidden />
              {saving ? "Saving…" : "Save all as JPG"}
            </button>
            <p aria-live="polite" className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
              {imageNote}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a href={platform.openUrl} {...NEW_TAB} className={`${BUTTON_PILL} ${BUTTON_COLORS.primary}`}>
              Open {platform.label}
              <ArrowSquareOut size={16} weight="bold" aria-hidden />
            </a>
            <button
              type="button"
              aria-pressed={draft.posted}
              onClick={() => change({ posted: !draft.posted })}
              className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border px-5 text-sm font-semibold transition-colors ${
                draft.posted ? TOGGLE_PILL_COLORS.on : TOGGLE_PILL_COLORS.off
              }`}
            >
              {draft.posted && <Check size={16} weight="bold" aria-hidden />}
              {draft.posted ? "Posted" : "Mark as posted"}
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
}

/** Просит текст у /api/admin/crosspost и кладёт в поля. Публикует — человек. */
function AiWriter({
  source,
  platform,
  hint,
  ready,
  draft,
  onWrite,
}: {
  source: ListingSource;
  platform: PlatformKey;
  hint: string;
  ready: boolean;
  draft: Draft;
  onWrite: (next: Draft) => void;
}) {
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  // Что было в полях до ИИ: ручные правки не должны пропасть от одного клика.
  const [before, setBefore] = useState<Draft | null>(null);

  async function write() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/crosspost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform, kind: source.kind, slug: source.slug, notes }),
      });
      const data = (await res.json()) as {
        listing?: Listing;
        sawPictures?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || !data.listing) {
        setMessage({ text: data.message ?? data.error ?? "Something went wrong.", bad: true });
        return;
      }
      setBefore(draft);
      onWrite({ ...draft, ...data.listing, ai: true });
      setMessage({
        text: data.sawPictures
          ? "Done. Read it and fix anything that isn't true."
          : "Done, without looking at the pictures. Read it and fix anything that isn't true.",
      });
    } catch {
      setMessage({ text: "Couldn't reach the site. Try again.", bad: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-zinc-950/[0.08] p-4 dark:border-zinc-50/[0.08]">
      <label htmlFor="crosspost-notes" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
        Notes for AI{" "}
        <span className="font-normal text-zinc-500 dark:text-zinc-400">optional, any language</span>
      </label>
      <textarea
        id="crosspost-notes"
        rows={3}
        maxLength={2000}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="What is on the map, what matters most"
        className="w-full rounded-2xl border border-zinc-950/[0.08] bg-transparent px-4 py-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/25 dark:border-zinc-50/[0.08] dark:text-zinc-50 dark:placeholder:text-zinc-500"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={write}
          disabled={busy || !ready}
          className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}
        >
          {busy ? "Writing…" : "Write with AI"}
          {busy ? (
            <CircleNotch size={16} weight="bold" aria-hidden className="animate-spin" />
          ) : (
            <Sparkle size={16} weight="bold" aria-hidden />
          )}
        </button>
        {before && !busy && (
          <button
            type="button"
            onClick={() => {
              onWrite({ ...before, posted: draft.posted });
              setBefore(null);
              setMessage(null);
            }}
            className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}
          >
            Undo
          </button>
        )}
      </div>
      <p
        aria-live="polite"
        className={`text-sm ${message?.bad ? "text-red-600 dark:text-red-400" : "text-zinc-600 dark:text-zinc-400"}`}
      >
        {ready ? message?.text : "Off for now: add MISTRAL_API_KEY in Vercel."}
      </p>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        {draft.ai && "The text below was written with AI. "}
        {hint}
      </p>
    </div>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  // Помним, ЧТО скопировали: поправили текст — «Copied» гаснет само.
  const [copied, setCopied] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const done = copied === text;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  const Icon = done ? Check : Copy;
  return (
    <button type="button" onClick={copy} className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}>
      <Icon size={16} weight="bold" aria-hidden />
      <span aria-live="polite">{failed ? "Couldn't copy" : done ? "Copied" : label}</span>
    </button>
  );
}
