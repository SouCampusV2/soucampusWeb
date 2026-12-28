"use client";

import { useState } from "react";
import { ArrowSquareOut, Check, CircleNotch, Copy, DownloadSimple, Sparkle } from "@phosphor-icons/react";
import { BUTTON_COLORS, BUTTON_PILL, INLINE_LINK, NEW_TAB, TOGGLE_PILL_COLORS } from "@/components/Button";
import DiscordPreview from "@/components/DiscordPreview";
import { FillReport, useFormFiller, type Filler } from "@/components/FormFiller";
import { TextField } from "@/components/MapFormParts";
import { PictureCover, usePatchedImages } from "@/components/PictureCover";
import { PlatformPreview } from "@/components/PlatformPreview";
import { ZoomImage } from "@/components/ZoomImage";
import { useHydrated } from "@/lib/useHydrated";
import {
  buildListing,
  defaultBlocks,
  FILLABLE,
  fillData,
  formAnswers,
  formUrl,
  PLATFORM_KEYS,
  PLATFORMS,
  roleKey,
  withRoles,
  type Block,
  type ImageRole,
  type Listing,
  type ListingSource,
  type PlatformKey,
} from "@/lib/crosspost";
import { draftProblems, siteProblems } from "@/lib/crosspost-checks";
import { drawPicture, type Patch, type Patches } from "@/lib/picture-patches";
import type { ShowcasePost } from "@/lib/discord-showcase";

// Рабочее место /admin/crosspost: превью поста на каждой площадке, правка,
// сохранённые блоки.
//
// Текст собирается из описания сайта на лету и хранится, только если его
// поправили руками: иначе правка карты на сайте сюда бы не дошла.
//
// Всё сохранённое живёт в localStorage этого браузера, миграции ради него не
// заводили. Другой компьютер правок не увидит, а исходные блоки — увидит:
// они в lib/crosspost.ts.

type AiText = Pick<ListingSource, "title" | "summary" | "descriptionHtml">;
type Draft = {
  /** Описание, которое переписал ИИ. Нет — берётся с сайта. */
  ai?: AiText;
  /** Правка руками: заменяет всё собранное. */
  edited?: Listing;
  posted?: boolean;
  /** Черновик, который расширение завело на площадке: второй раз открыть его же. */
  formUrl?: string;
};
type Tab = "discord" | PlatformKey;
type View = "preview" | "edit" | "pictures" | "blocks";

const draftKey = (s: ListingSource, key: PlatformKey) => `crosspost2:${s.kind}:${s.slug}:${key}`;
const blocksKey = (key: PlatformKey) => `crosspost:blocks:${key}`;
const ROLES_KEY = "crosspost:pictures";
const PATCHES_KEY = "crosspost:patches";
const NO_PATCHES: Patches = {};

function read<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(window.localStorage.getItem(key) ?? "null") as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Хранилище закрыто — правка проживёт до ухода со страницы.
  }
}

/** Картинка сайта → JPG: webp площадка может и не принять. */
async function saveAsJpg(url: string, name: string, maxBytes = Infinity, patches: Patch[] = []): Promise<void> {
  const canvas = await drawPicture(url, patches);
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

export type DiscordState = {
  post: ShowcasePost;
  color: number;
  /** Редактор поста: там кнопка Publish. */
  href: string;
  status: "Posted" | "Draft" | "Not posted";
};

type KitProps = { source: ListingSource; aiReady: boolean; discord: DiscordState; editHref: string };

export function CrosspostKit(props: KitProps) {
  // Правки — в браузере: до гидратации показать их нечем.
  const hydrated = useHydrated();
  if (!hydrated) {
    return <div className="mt-8 h-96 animate-pulse rounded-3xl bg-zinc-950/[0.04] dark:bg-zinc-50/[0.05]" />;
  }
  return <Kit {...props} />;
}

const byKey = <T,>(keys: PlatformKey[], make: (key: PlatformKey) => T) =>
  Object.fromEntries(keys.map((key) => [key, make(key)])) as Record<PlatformKey, T>;

const ROLE_LABELS: Record<ImageRole, string> = {
  heading: "Title “About the build”",
  covered: "Banner: said in words",
  picture: "Keep as a picture",
  skip: "Leave out",
};

function Kit({ source: original, aiReady, discord, editHref }: KitProps) {
  const keys = PLATFORM_KEYS.filter((key) => original.kind === "map" || PLATFORMS[key].takesWorks);
  const [tab, setTab] = useState<Tab>("discord");
  const [view, setView] = useState<View>("preview");
  const [drafts, setDrafts] = useState(() => byKey(keys, (key) => read<Draft>(draftKey(original, key), {})));
  const [blocks, setBlocks] = useState(() =>
    byKey(PLATFORM_KEYS, (key) => read<Block[]>(blocksKey(key), defaultBlocks(key))),
  );
  const [roles, setRoles] = useState(() => read<Record<string, ImageRole>>(ROLES_KEY, {}));

  const [patches, setPatches] = useState(() => read<Patches>(PATCHES_KEY, {}));
  // Закрашиваем только там, где ссылка на наш сайт запрещена.
  const patchesFor = (key: PlatformKey) => (PLATFORMS[key].ownLinks === true ? NO_PATCHES : patches);

  const sourceFor = (key: PlatformKey) => withRoles(key, original, roles);
  const siteIssues = siteProblems(original);
  const listingFor = (key: PlatformKey) =>
    drafts[key].edited ?? buildListing(key, { ...sourceFor(key), ...drafts[key].ai }, blocks[key]);

  const filler = useFormFiller((key, url) => {
    // Свой адрес черновика есть только у BuiltByBit, у остальных он до
    // сохранения общий для всех.
    if (key === "bbb") saveDraft(key, { ...drafts[key], formUrl: url });
  });
  const fill = (list: PlatformKey[]) =>
    filler.fill(
      list.map((key) => ({
        url: drafts[key].formUrl ?? formUrl(key, original),
        data: fillData(key, original, listingFor(key), patchesFor(key)),
      })),
    );
  const toFill = keys.filter((key) => FILLABLE.includes(key) && !drafts[key].posted);
  const unfinished = toFill.filter((key) => draftProblems(key, original, listingFor(key), blocks[key]).length > 0);
  const names = (list: PlatformKey[]) => list.map((key) => PLATFORMS[key].label).join(", ");

  function saveDraft(key: PlatformKey, next: Draft) {
    setDrafts((current) => ({ ...current, [key]: next }));
    write(draftKey(original, key), next);
  }
  function saveBlocks(key: PlatformKey, next: Block[]) {
    setBlocks((current) => ({ ...current, [key]: next }));
    write(blocksKey(key), next);
  }
  function savePatches(url: string, list: Patch[]) {
    const next = { ...patches, [url]: list };
    if (!list.length) delete next[url];
    setPatches(next);
    write(PATCHES_KEY, next);
  }
  function saveRole(key: PlatformKey, hash: string, role: ImageRole) {
    const next = { ...roles, [roleKey(key, hash)]: role };
    setRoles(next);
    write(ROLES_KEY, next);
  }

  return (
    <section className="mt-8">
      {siteIssues.length > 0 && (
        <div role="alert" className="mb-8 rounded-2xl border border-red-500/40 p-4 text-sm">
          <p className="font-semibold text-zinc-950 dark:text-zinc-50">Fix this on the site first</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-zinc-700 dark:text-zinc-300">
            {siteIssues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
          <a href={editHref} {...NEW_TAB} className={`mt-3 inline-block font-medium ${INLINE_LINK}`}>
            Open the editor
          </a>
        </div>
      )}

      {toFill.length > 0 && (
        <div className="mb-8 rounded-2xl border border-zinc-950/[0.08] p-4 text-sm dark:border-zinc-50/[0.08]">
          <p className="font-semibold text-zinc-950 dark:text-zinc-50">Fill the forms on {names(toFill)}</p>
          {filler.version ? (
            <>
              <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                Read the texts below first. Each form opens in its own tab and fills in. You add the map file, check it
                and publish.
              </p>
              {unfinished.length > 0 && (
                <p className="mt-2 text-red-600 dark:text-red-400">Something to fix in the text: {names(unfinished)}.</p>
              )}
              <button
                type="button"
                onClick={() => fill(toFill)}
                disabled={filler.busy}
                className={`mt-3 ${BUTTON_PILL} ${BUTTON_COLORS.primary}`}
              >
                {filler.busy ? "Filling…" : "Open and fill all"}
              </button>
            </>
          ) : (
            <p className="mt-1 text-zinc-600 dark:text-zinc-400">
              Needs the SouCampus form filler 2.3 in Chrome. Open chrome://extensions, press the reload arrow on its
              card, allow the new sites, then reload this page.
            </p>
          )}
          {filler.error && (
            <p role="alert" className="mt-2 text-red-600 dark:text-red-400">
              {filler.error}
            </p>
          )}
          <FillReport reports={filler.reports} />
        </div>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Platform">
        {(["discord", ...keys] as Tab[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === tab}
            onClick={() => setTab(key)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
              key === tab ? TOGGLE_PILL_COLORS.on : TOGGLE_PILL_COLORS.off
            }`}
          >
            {(key === "discord" ? discord.status === "Posted" : drafts[key].posted) && (
              <Check size={14} weight="bold" aria-label="Posted" />
            )}
            {key === "discord" ? "Discord" : PLATFORMS[key].label}
          </button>
        ))}
      </div>

      {tab === "discord" ? (
        <div className="mt-6 max-w-2xl">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Our site posts this one for you: open the editor and press Publish. Now: {discord.status.toLowerCase()}.
          </p>
          <a href={discord.href} {...NEW_TAB} className={`mb-6 mt-4 ${BUTTON_PILL} ${BUTTON_COLORS.primary}`}>
            {discord.status === "Posted" ? "Open the post" : "Check and publish"}
            <ArrowSquareOut size={16} weight="bold" aria-hidden />
          </a>
          <DiscordPreview post={discord.post} accentColor={discord.color} />
        </div>
      ) : (
        <PlatformPanel
          key={tab}
          platform={tab}
          source={sourceFor(tab)}
          aiReady={aiReady}
          view={view}
          onView={setView}
          draft={drafts[tab]}
          onDraft={(next) => saveDraft(tab, next)}
          blocks={blocks[tab]}
          onBlocks={(next) => saveBlocks(tab, next)}
          onRole={(hash, role) => saveRole(tab, hash, role)}
          patches={patchesFor(tab)}
          onPatches={savePatches}
          filler={filler}
          onFill={() => fill([tab])}
        />
      )}
    </section>
  );
}

function Step({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-zinc-950 dark:text-zinc-50">{title}</h3>
      {children}
    </div>
  );
}

function PlatformPanel({
  platform: key,
  source,
  aiReady,
  view,
  onView,
  draft,
  onDraft,
  blocks,
  onBlocks,
  onRole,
  patches,
  onPatches,
  filler,
  onFill,
}: {
  platform: PlatformKey;
  source: ListingSource;
  aiReady: boolean;
  view: View;
  onView: (view: View) => void;
  draft: Draft;
  onDraft: (next: Draft) => void;
  blocks: Block[];
  onBlocks: (next: Block[]) => void;
  onRole: (hash: string, role: ImageRole) => void;
  patches: Patches;
  onPatches: (url: string, next: Patch[]) => void;
  filler: Filler;
  onFill: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [imageNote, setImageNote] = useState<string | null>(null);

  const platform = PLATFORMS[key];
  const images = usePatchedImages(source.images, patches);
  const canCover = platform.ownLinks !== true && source.images.length > 0;
  // Вкладка общая на все площадки, а закраска есть не у каждой.
  const shown = view === "pictures" && !canCover ? "preview" : view;
  const listing = draft.edited ?? buildListing(key, { ...source, ...draft.ai }, blocks);
  const answers = formAnswers(key, source);
  const problems = draftProblems(key, source, listing, blocks);
  const edit = (patch: Partial<Listing>) => onDraft({ ...draft, edited: { ...listing, ...patch } });

  async function savePictures() {
    setSaving(true);
    setImageNote(null);
    let failed = 0;
    for (const [i, url] of source.images.entries()) {
      try {
        await saveAsJpg(url, `${source.slug}-${i + 1}.jpg`, platform.imageMaxBytes, patches[url]);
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

  const fillable = FILLABLE.includes(key);
  const copyFields = (
    <div className="flex flex-wrap gap-2">
      <CopyButton text={listing.title} label="Title" />
      {listing.summary !== undefined && (
        <CopyButton text={listing.summary} label={key === "chunkfactory" ? "Tag line" : "Summary"} />
      )}
      <CopyButton text={listing.body} label="Description" />
    </div>
  );
  const pictures = (
    <div>
      <button type="button" onClick={savePictures} disabled={saving} className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}>
        {saving ? "Saving…" : `Save ${source.images.length} as JPG`}
        <DownloadSimple size={16} weight="bold" aria-hidden />
      </button>
      <p aria-live="polite" className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
        {imageNote}
      </p>
    </div>
  );
  const openForm = (
    <a href={platform.openUrl} {...NEW_TAB} className={`${BUTTON_PILL} ${BUTTON_COLORS.primary}`}>
      Open {platform.label}
      <ArrowSquareOut size={16} weight="bold" aria-hidden />
    </a>
  );
  const postedButton = (
    <button
      type="button"
      aria-pressed={!!draft.posted}
      onClick={() => onDraft({ ...draft, posted: !draft.posted })}
      className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border px-5 text-sm font-semibold transition-colors ${
        draft.posted ? TOGGLE_PILL_COLORS.on : TOGGLE_PILL_COLORS.off
      }`}
    >
      {draft.posted ? "Posted" : "Mark as posted"}
      {draft.posted && <Check size={16} weight="bold" aria-hidden />}
    </button>
  );

  return (
    <div className="mt-6">
      <p className="max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
        Nothing is published on {platform.label} by itself. Follow the numbered steps, then publish it there yourself.
      </p>
      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5">
          <div className="flex flex-wrap gap-2" role="group" aria-label="View">
            {(
              [
                ["preview", "Preview"],
                ["edit", "Edit text"],
                ...(canCover ? [["pictures", "Pictures"]] : []),
                ["blocks", "Saved blocks"],
              ] as [View, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={shown === id}
                onClick={() => onView(id)}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  shown === id ? TOGGLE_PILL_COLORS.on : TOGGLE_PILL_COLORS.off
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {platform.ai && shown !== "blocks" && shown !== "pictures" && (
            <AiWriter
              source={source}
              platform={key}
              hint={platform.ai}
              ready={aiReady}
              draft={draft}
              onWrite={onDraft}
            />
          )}

          {problems.length > 0 && (
            <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-red-600 dark:text-red-400">
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          )}

          {shown === "pictures" && <PictureCover images={source.images} patches={patches} onChange={onPatches} />}

          {shown === "preview" && (
            <>
              <PlatformPreview platform={key} listing={listing} images={images} />
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                The text, its order and the pictures are exact. Fonts and layout on {platform.label} will differ.
              </p>
            </>
          )}

          {shown === "edit" && (
            <>
              <TextField id="crosspost-title" label="Title" value={listing.title} onChange={(title) => edit({ title })} />
              {listing.summary !== undefined && (
                <TextField
                  id="crosspost-summary"
                  label={key === "chunkfactory" ? "Tag line" : "Summary"}
                  hint="one line"
                  value={listing.summary}
                  onChange={(summary) => edit({ summary })}
                />
              )}
              <div>
                <label htmlFor="crosspost-body" className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Description{" "}
                  <span className="font-normal text-zinc-500 dark:text-zinc-400">
                    {platform.format === "bbcode" ? "BBCode" : "Plain text"}
                  </span>
                </label>
                <textarea
                  id="crosspost-body"
                  rows={22}
                  value={listing.body}
                  onChange={(e) => edit({ body: e.target.value })}
                  className={`${TEXTAREA} font-mono`}
                />
              </div>
              {(draft.edited || draft.ai) && (
                <div className="space-y-2">
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    {draft.edited
                      ? "Edited by hand: changes on the site and in saved blocks no longer reach this text."
                      : "Written with AI: changes on the site no longer reach this text."}
                  </p>
                  <button
                    type="button"
                    onClick={() => onDraft({ posted: draft.posted, formUrl: draft.formUrl })}
                    className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}
                  >
                    Back to the site text
                  </button>
                </div>
              )}
              {platform.format === "bbcode" && !!source.textImages?.length && (
                <div>
                  <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">Pictures inside the description</h3>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    Your choice is remembered for the same picture on every map.
                  </p>
                  <ul className="mt-3 space-y-3">
                    {source.textImages.map((img) => (
                      <li key={img.url} className="flex flex-wrap items-center gap-3">
                        <ZoomImage images={[img.url]} title="Picture from the description" className="h-14 w-40 rounded-lg bg-zinc-800">
                          {/* eslint-disable-next-line @next/next/no-img-element -- баннер целиком, без обрезки */}
                          <img src={img.url} alt="" className="h-full w-full object-contain" />
                        </ZoomImage>
                        <select
                          aria-label="What to do with this picture"
                          value={img.role}
                          onChange={(e) => onRole(img.hash, e.target.value as ImageRole)}
                          className="cursor-pointer rounded-full border border-zinc-950/[0.08] bg-[#fbfbff] px-4 py-2 text-sm text-zinc-950 dark:border-zinc-50/[0.08] dark:bg-zinc-950 dark:text-zinc-50"
                        >
                          {(Object.keys(ROLE_LABELS) as ImageRole[]).map((role) => (
                            <option key={role} value={role}>
                              {ROLE_LABELS[role]}
                            </option>
                          ))}
                        </select>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {shown === "blocks" && (
            <BlocksEditor
              label={platform.label}
              blocks={blocks}
              onChange={onBlocks}
              onReset={() => onBlocks(defaultBlocks(key))}
              frozen={!!draft.edited}
            />
          )}
        </div>

        <aside className="space-y-6">
          {fillable && filler.version ? (
            <>
              <Step title="1. Fill their form">
                <button
                  type="button"
                  onClick={onFill}
                  disabled={filler.busy}
                  className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}
                >
                  {filler.busy ? "Filling…" : `Open and fill ${platform.label}`}
                </button>
                {draft.formUrl && (
                  <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                    Opens the draft it made before.{" "}
                    <button
                      type="button"
                      onClick={() => onDraft({ ...draft, formUrl: undefined })}
                      className={`cursor-pointer font-medium ${INLINE_LINK}`}
                    >
                      Start a new one
                    </button>
                  </p>
                )}
              </Step>
              <Step title="2. Finish it there">
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Add the map file and what the report left to you. Check it, then publish.
                </p>
              </Step>
              <Step title="3. Done?">{postedButton}</Step>
              <details>
                <summary className="cursor-pointer text-sm font-medium text-zinc-600 dark:text-zinc-400">
                  Copy by hand instead
                </summary>
                <div className="mt-3 space-y-3">
                  {copyFields}
                  {pictures}
                  {openForm}
                </div>
              </details>
            </>
          ) : fillable ? (
            <>
              <Step title="1. Copy the post">
                <CopyButton text={JSON.stringify(fillData(key, source, listing))} label="Copy for the form filler" />
              </Step>
              <Step title="2. Open their form">
                {openForm}
                {platform.formHint && (
                  <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{platform.formHint}</p>
                )}
              </Step>
              <Step title="3. Fill it">
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  On their page click the SouCampus icon in Chrome, then Fill the form. Check it, save a draft, publish.
                </p>
              </Step>
              <Step title="4. Done?">{postedButton}</Step>
              <details>
                <summary className="cursor-pointer text-sm font-medium text-zinc-600 dark:text-zinc-400">
                  Copy by hand instead
                </summary>
                <div className="mt-3 space-y-3">
                  {copyFields}
                  {pictures}
                </div>
              </details>
            </>
          ) : (
            <>
              <Step title="1. Copy">{copyFields}</Step>
              <Step title="2. Pictures">{pictures}</Step>
              <Step title="3. Open their form and paste">{openForm}</Step>
              <Step title="4. Done?">{postedButton}</Step>
            </>
          )}
          <Step title="Remember">
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-zinc-600 dark:text-zinc-400">
              {platform.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </Step>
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
        </aside>
      </div>
    </div>
  );
}

const TEXTAREA =
  "w-full rounded-2xl border border-zinc-950/[0.08] bg-transparent px-4 py-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/25 dark:border-zinc-50/[0.08] dark:text-zinc-50 dark:placeholder:text-zinc-500";

/** Куски текста в конце поста, общие для всех карт на этой площадке. */
function BlocksEditor({
  label,
  blocks,
  onChange,
  onReset,
  frozen,
}: {
  label: string;
  blocks: Block[];
  onChange: (next: Block[]) => void;
  onReset: () => void;
  frozen: boolean;
}) {
  const patch = (id: string, change: Partial<Block>) =>
    onChange(blocks.map((b) => (b.id === id ? { ...b, ...change } : b)));
  return (
    <div className="space-y-5">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        These go at the end of every post on {label}. Change one here and it changes for all builds.
        {frozen && " This build's text was edited by hand, so blocks don't reach it."}
      </p>
      {blocks.map((b) => (
        <div key={b.id} className="space-y-3 rounded-2xl border border-zinc-950/[0.08] p-4 dark:border-zinc-50/[0.08]">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-zinc-950 dark:text-zinc-50">
            <input
              type="checkbox"
              checked={b.on}
              onChange={(e) => patch(b.id, { on: e.target.checked })}
              className="h-4 w-4 accent-orange-500"
            />
            {b.title}
          </label>
          <textarea
            aria-label={`Text of ${b.title}`}
            rows={5}
            value={b.text}
            onChange={(e) => patch(b.id, { text: e.target.value })}
            className={`${TEXTAREA} font-mono`}
          />
          <button
            type="button"
            onClick={() => onChange(blocks.filter((other) => other.id !== b.id))}
            className="cursor-pointer text-sm font-medium text-red-600 hover:underline dark:text-red-400"
          >
            Remove
          </button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onChange([...blocks, { id: crypto.randomUUID(), title: "Your block", text: "", on: true }])}
          className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}
        >
          Add a block
        </button>
        <button type="button" onClick={onReset} className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}>
          Restore the originals
        </button>
      </div>
    </div>
  );
}

/** Просит /api/admin/crosspost переписать описание с сайта под площадку. Публикует — человек. */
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
        text?: AiText;
        sawPictures?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || !data.text) {
        setMessage({ text: data.message ?? data.error ?? "Something went wrong.", bad: true });
        return;
      }
      setBefore(draft);
      onWrite({ ai: data.text, posted: draft.posted, formUrl: draft.formUrl });
      setMessage({
        text: data.sawPictures
          ? "Done. Check it in Preview and fix anything that isn't true."
          : "Done, without looking at the pictures. Check it in Preview and fix anything that isn't true.",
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
        rows={2}
        maxLength={2000}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="What is on the map, what matters most"
        className={TEXTAREA}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={write}
          disabled={busy || !ready}
          className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}
        >
          {busy ? "Writing…" : "Adapt with AI"}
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
              onWrite({ ...before, posted: draft.posted, formUrl: draft.formUrl });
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
