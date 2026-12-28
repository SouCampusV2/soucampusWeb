"use client";

import { useState } from "react";
import { Warning } from "@phosphor-icons/react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SelectField } from "@/components/SelectField";
import { RichTextEditor } from "@/components/RichTextEditor";
import { BUTTON_COLORS } from "@/components/Button";

// Живые куски лаборатории: окно Save, «Start from…», редактор с картинкой-
// ссылкой. Ничего не сохраняют — кнопки подтверждения только закрывают окно.

const DIALOGS = {
  admin: {
    title: "Save changes?",
    description: undefined,
    items: ["Title", "Description (with new images)", "Map file → hollow-wharf-v2.zip"],
    confirm: "Save",
  },
  creator: {
    title: "Save changes?",
    description:
      "This sends the map back to review: it leaves the marketplace until the new file or images are checked.",
    items: ["Images (new ones added)", "Description"],
    confirm: "Save",
  },
  resubmit: {
    title: "Resubmit for review?",
    description: "The map goes to review again. It's back on the marketplace once it's approved.",
    items: ["Images (new ones added)"],
    confirm: "Resubmit",
  },
} as const;

export function SaveDialogs() {
  const [open, setOpen] = useState<keyof typeof DIALOGS | null>(null);
  const d = open ? DIALOGS[open] : null;
  return (
    <div className="flex flex-wrap gap-3">
      <button type="button" data-lab="admin" onClick={() => setOpen("admin")} className={`px-4 py-2 text-sm font-semibold ${BUTTON_COLORS.primary}`}>
        Твоя карта (без очереди)
      </button>
      <button type="button" data-lab="creator" onClick={() => setOpen("creator")} className={`px-4 py-2 text-sm font-semibold ${BUTTON_COLORS.secondary}`}>
        Креатор: уйдёт в очередь
      </button>
      <button type="button" data-lab="resubmit" onClick={() => setOpen("resubmit")} className={`px-4 py-2 text-sm font-semibold ${BUTTON_COLORS.secondary}`}>
        Креатор: после отказа
      </button>
      <ConfirmDialog
        open={d !== null}
        title={d?.title ?? ""}
        description={d?.description}
        confirmLabel={d?.confirm ?? "Save"}
        cancelLabel="Back to editing"
        onConfirm={() => setOpen(null)}
        onCancel={() => setOpen(null)}
      >
        {d && (
          <ul className="mt-3 space-y-1 text-sm text-zinc-700 dark:text-zinc-300">
            {d.items.map((item) => (
              <li key={item} className="flex gap-2">
                <span aria-hidden>•</span>
                {item}
              </li>
            ))}
          </ul>
        )}
      </ConfirmDialog>
    </div>
  );
}

export function StartFrom({ titles }: { titles: string[] }) {
  const [value, setValue] = useState("");
  return (
    <SelectField
      id="startFromLab"
      label="Start from one of your maps"
      hint="· copies the description with its images, nothing else"
      value={value}
      onChange={setValue}
      options={[
        { value: "", label: "Blank description" },
        ...titles.map((t, i) => ({ value: String(i), label: t })),
      ]}
    />
  );
}

export function LinkedImageEditor({ image, discord }: { image: string; discord: string }) {
  return (
    <RichTextEditor
      content={`<p>Кликни по картинке и нажми Link (иконка цепочки) — увидишь текущую ссылку. Пустое поле снимает её. Здесь ничего не сохраняется.</p><a href="${discord}"><img src="${image}" width="360"></a>`}
      onReady={() => {}}
      onPickImage={() => {}} uploadImageFile={async () => null}
    />
  );
}

export function EditBanners() {
  return (
    <div className="space-y-3">
      <p className="rounded-2xl bg-lime-50 px-4 py-3 text-sm text-lime-800 dark:bg-lime-950/40 dark:text-lime-200">
        Your own map: changes go live right away, without review. A new
        map file reaches buyers as soon as you save.
      </p>
      <p className="flex gap-2.5 rounded-2xl bg-orange-50 px-4 py-3 text-sm text-orange-800 dark:bg-orange-950/40 dark:text-orange-200">
        <Warning size={18} weight="fill" className="mt-0.5 shrink-0" />
        <span>
          This map is live. Title, text and price update right away, but
          <strong> a new map file or new images </strong> (in the gallery or the
          description) take it off the marketplace until we review them by
          hand. The file can be replaced once a week, images up to 5 times
          an hour.
        </span>
      </p>
    </div>
  );
}
