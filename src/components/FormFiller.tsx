"use client";

import { useEffect, useRef, useState } from "react";
import { PLATFORMS, type fillData, type PlatformKey } from "@/lib/crosspost";

// Разговор страницы /admin/crosspost с расширением tools/form-filler. Оно
// само открывает формы площадок и заполняет их; публикует человек.
// Другая сторона — tools/form-filler/bridge.js.

type Job = { url: string; data: ReturnType<typeof fillData> };
/** ok: true — вставлено, false — не вышло, null — сделать самому. */
type Line = { ok: boolean | null; text: string };
export type Report = { platform: PlatformKey; status: string; lines: Line[]; done: boolean };

type Message =
  | { type: "ready"; version: string }
  | { type: "status"; platform: PlatformKey; text: string }
  | { type: "form"; platform: PlatformKey; url: string }
  | ({ type: "line"; platform: PlatformKey } & Line)
  | { type: "done"; platform: PlatformKey }
  | { type: "end"; error?: string };

export type Filler = {
  /** null — расширения нет или оно старое. */
  version: string | null;
  busy: boolean;
  error: string | null;
  reports: Report[];
  fill: (jobs: Job[]) => void;
};

/**
 * 2.4 — первая, что убирает из черновика Planet Minecraft картинки, метки и
 * ссылку прошлой карты. Старая оставила бы чужие, поэтому для страницы её нет.
 */
function isCurrent(version: string): boolean {
  const [major = 0, minor = 0] = version.split(".").map(Number);
  return major > 2 || (major === 2 && minor >= 4);
}

const ask = (message: object) => window.postMessage({ to: "soucampus-filler", ...message }, window.location.origin);

export function useFormFiller(onForm: (platform: PlatformKey, url: string) => void): Filler {
  const [version, setVersion] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  // Слушатель один на всю жизнь страницы, а обработчик меняется с каждым рендером.
  const formFound = useRef(onForm);
  useEffect(() => {
    formFound.current = onForm;
  });

  useEffect(() => {
    const patch = (platform: PlatformKey, change: (report: Report) => Partial<Report>) =>
      setReports((all) => all.map((r) => (r.platform === platform ? { ...r, ...change(r) } : r)));

    function listen(event: MessageEvent) {
      if (event.source !== window || event.origin !== window.location.origin) return;
      if (event.data?.from !== "soucampus-filler") return;
      const message = event.data as Message;
      if (message.type === "ready") setVersion(isCurrent(message.version) ? message.version : null);
      else if (message.type === "status") patch(message.platform, () => ({ status: message.text }));
      else if (message.type === "form") formFound.current(message.platform, message.url);
      else if (message.type === "line")
        patch(message.platform, (r) => ({ lines: [...r.lines, { ok: message.ok, text: message.text }] }));
      else if (message.type === "done") patch(message.platform, () => ({ status: "", done: true }));
      else if (message.type === "end") {
        setBusy(false);
        if (message.error) setError(message.error);
      }
    }
    window.addEventListener("message", listen);
    // Мостик мог встать раньше страницы: тогда его приветствие уже пропущено.
    ask({ type: "ping" });
    return () => window.removeEventListener("message", listen);
  }, []);

  function fill(jobs: Job[]) {
    setBusy(true);
    setError(null);
    setReports(jobs.map(({ data }) => ({ platform: data.platform, status: "Waiting", lines: [], done: false })));
    ask({ type: "fill", jobs });
  }

  return { version, busy, error, reports, fill };
}

const LINE_COLORS = {
  true: "text-zinc-600 dark:text-zinc-400",
  false: "text-red-600 dark:text-red-400",
  null: "font-medium text-zinc-950 dark:text-zinc-50",
};
const LINE_LABELS = { true: "Filled", false: "Not filled", null: "Yours to do" };

/** Что вставлено, что не вышло и что осталось человеку, по площадкам. */
export function FillReport({ reports }: { reports: Report[] }) {
  if (!reports.length) return null;
  return (
    <div aria-live="polite" className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {reports.map((report) => (
        <div key={report.platform}>
          <h3 className="font-semibold text-zinc-950 dark:text-zinc-50">{PLATFORMS[report.platform].label}</h3>
          {report.status && <p className="mt-1 text-zinc-600 dark:text-zinc-400">{report.status}</p>}
          {([null, false, true] as const).map((ok) => {
            const lines = report.lines.filter((line) => line.ok === ok);
            if (!lines.length) return null;
            const key = String(ok) as keyof typeof LINE_COLORS;
            return (
              <div key={key} className={`mt-2 ${LINE_COLORS[key]}`}>
                <p>{LINE_LABELS[key]}</p>
                <ul className="list-disc pl-5">
                  {lines.map((line) => (
                    <li key={line.text}>{line.text}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
