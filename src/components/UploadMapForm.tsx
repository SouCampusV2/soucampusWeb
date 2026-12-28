"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
// Только тип — на рантайм и на размер бандла не влияет (импорт стирается
// при компиляции). Сама библиотека приезжает отдельным файлом, см. ниже.
import type { Editor } from "@tiptap/react";
import { RichTextEditorSkeleton } from "@/components/RichTextEditor";

// Tiptap с ProseMirror — около 668 КБ, и до 2026-08-09 он лежал в бандле
// страницы: браузер обязан был скачать и выполнить его прежде, чем форма
// вообще оживёт. Отсюда «Add a map грузится миллион лет». Теперь он
// отдельным файлом: название, цена, категория и выбор файла работают
// сразу, редактор подъезжает следом на место заглушки.
//
// ssr: false — редактор всё равно не рендерится на сервере
// (immediatelyRender: false), а без этого флага Next попытался бы.
const RichTextEditor = dynamic(
  () => import("@/components/RichTextEditor").then((m) => m.RichTextEditor),
  { ssr: false, loading: () => <RichTextEditorSkeleton /> }
);
import { FileArrowUp } from "@phosphor-icons/react";
import { Button } from "@/components/Button";
import { SelectField } from "@/components/SelectField";
import {
  EMPTY_SPECS,
  SHOP_CATEGORIES,
  type EditableSpecs,
  type ProductCategory,
} from "@/lib/products";
import { uploadImage, uploadMapFile } from "@/lib/upload-client";
import { createMap } from "@/lib/map-client";
import { TextField, PriceField, RequiredMark, RequiredLegend } from "@/components/MapFormParts";
import {
  checkImageFile,
  checkMapFile,
  MAP_FILE_ACCEPT,
  MAP_FILE_TYPES_LABEL,
} from "@/lib/upload-limits";
import { GalleryPicker, useImagePicker } from "@/components/GalleryPicker";
import { SpecFields } from "@/components/SpecFields";
import { ReactionPicker } from "@/components/ReactionPicker";
import type { ReactionOption } from "@/lib/reactions";


// Категории формы = все, кроме "free" — бесплатность определяется ценой
// 0, а не отдельным тегом (см. filterByCategory в products.ts).
const FORM_CATEGORIES = SHOP_CATEGORIES.filter((c) => c.slug !== "free");

/**
 * Форма «Add a map» — единая страница с секциями (тот же приём, что
 * ProfileEditForm), а не мастер из шагов: полей немного, шаг за шагом
 * добавил бы кликов без выгоды.
 *
 * Отправка последовательная: файл карты → картинки → сама карта. С
 * 21.09 все три шага идут через свои обработчики: форма не называет ни
 * одного пути в Storage и ни одного состояния карты — см.
 * ARCHITECTURE.md § 5.3–5.4.
 *
 * Промежуточная неудача не оставляет «полу-опубликованный» товар
 * видимым: до последнего шага строки products вообще не существует, а
 * после него карта всё равно скрыта (state = pending), пока владелец не
 * одобрит вручную. Поэтому отдельный откат при частичном сбое не нужен —
 * показываем ошибку и даём попробовать ещё раз.
 */
export function UploadMapForm({
  reactionOptions,
  submittedHref,
  cancelHref,
  freeOnly = false,
  templates = [],
}: {
  /** Список реакций из базы — читает его страница, форма клиентская. */
  reactionOptions: ReactionOption[];
  /** Куда после отправки: у админки и у автора свой экран «отправлено». */
  submittedHref: string;
  /** Куда ведёт Cancel — туда, откуда пришли (см. комментарий у кнопки). */
  cancelHref: string;
  /** Платная цена закрыта (paid-maps.ts): цена всегда 0. */
  freeOnly?: boolean;
  /**
   * Свои карты для «Start from…» (07.12): только id и название. Само
   * описание форма берёт у /api/creator/map/template — там и проверка,
   * что карта своя.
   */
  templates?: { id: string; title: string }[];
}) {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [priceInput, setPriceInput] = useState("");
  const [category, setCategory] = useState<ProductCategory>(FORM_CATEGORIES[0].slug);

  // ⚠️ Ошибка объявлена ДО галереи: useImagePicker получает setError
  // аргументом, то есть вычисляет его в момент вызова. Объявишь ниже —
  // ReferenceError на первом рендере, const не всплывает.
  const [error, setError] = useState<string | null>(null);

  // Галерея — общий хук и общий компонент на обе формы карты. У загрузки
  // сохранённых картинок не бывает, поэтому начальный список пуст.
  const gallery = useImagePicker([], setError);
  const { images, coverIndex } = gallery;

  const [mapFile, setMapFile] = useState<File | null>(null);
  // Характеристики карты (миграция 20260821130000). Пустые по умолчанию:
  // ни одна из них не обязательна, и заставлять отмечать двенадцать тем
  // ради публикации — верный способ получить отмеченные наугад.
  const [specs, setSpecs] = useState<EditableSpecs>(EMPTY_SPECS);
  // Реакция карты. Необязательна — карта без реакции просто не показывает
  // кнопку рядом с «Add to cart».
  const [reactionOptionId, setReactionOptionId] = useState<string | null>(null);
  const [buyUrl, setBuyUrl] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const [pending, setPending] = useState(false);
  // Какой шаг отправки идёт сейчас. Нужен только ради подписи на кнопке:
  // файл карты может грузиться минутами, и без этого непонятно, работает
  // процесс или завис. Настоящего процента здесь нет намеренно —
  // supabase-js на обычной загрузке прогресс не отдаёт, а гнаться за ним
  // (XHR/tus) ради подписи не стоит.
  const [stage, setStage] = useState<"file" | "images" | "saving">("file");

  const STAGE_LABEL: Record<typeof stage, string> = {
    // «and checking»: с 24.11 файл на этом шаге проверяет антивирус на
    // VPS — человеку честнее знать, на что уходят эти секунды.
    file: "Uploading and checking the map file…",
    images: "Uploading and checking images…",
    saving: "Saving…",
  };

  // Редактор приезжает из RichTextEditor и кладёт себя сюда, когда
  // догрузится. До этого момента он null — форма уже работает, просто
  // описание ещё нельзя набирать (см. проверку в submit).
  const [editor, setEditor] = useState<Editor | null>(null);

  // Картинка внутрь описания. В отличие от галереи, грузится СРАЗУ (а не
  // при отправке формы): редактор должен показать её на месте немедленно,
  // а хранить её как object URL до сабмита значило бы потом искать все
  // такие ссылки в готовом HTML и подменять. Побочный эффект: если
  // креатор передумает и не отправит форму, файл останется в бакете
  // сиротой — приемлемо, это несколько килобайт в своей же папке.
  const descImageInput = useRef<HTMLInputElement>(null);

  // Картинка описания грузится — сканер занимает секунды (см. EditMapForm).
  const [descUploading, setDescUploading] = useState(false);

  // Один путь для кнопки на панели, Ctrl+V и перетаскивания (04.12).
  async function uploadDescriptionImage(file: File): Promise<string | null> {
    const problem = await checkImageFile(file);
    if (problem) {
      setError(problem);
      return null;
    }
    setError(null);
    setDescUploading(true);

    // Через шлюз (/api/creator/image): путь строит сервер, он же
    // проверяет права, вес и первые байты уже загруженного объекта.
    try {
      return await uploadImage(file, "product");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't upload the image.");
      return null;
    } finally {
      setDescUploading(false);
    }
  }

  async function addDescriptionImage(file: File) {
    if (!editor) return;
    const url = await uploadDescriptionImage(file);
    if (url) editor.chain().focus().setImage({ src: url }).run();
  }

  // «Start from…» (07.12): описание своей прошлой карты в редактор —
  // вместе с картинками, теми же адресами. Остальные поля не трогаем.
  const [templateId, setTemplateId] = useState("");
  const [templateLoading, setTemplateLoading] = useState(false);
  async function startFrom(id: string) {
    // «Blank description» описание не стирает: может, его уже правили.
    if (!id) {
      setTemplateId("");
      return;
    }
    if (!editor) return;
    if (!editor.isEmpty && !window.confirm("Replace the current description with this one?")) {
      return;
    }
    setTemplateId(id);
    setTemplateLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/creator/map/template?id=${encodeURIComponent(id)}`);
      const body = (await res.json().catch(() => ({}))) as { description?: string };
      if (!res.ok || typeof body.description !== "string") {
        throw new Error("Couldn't load that description. Try again.");
      }
      editor.commands.setContent(body.description);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load that description.");
      setTemplateId("");
    } finally {
      setTemplateLoading(false);
    }
  }

  function insertDescriptionImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void addDescriptionImage(file);
  }

  async function pickMapFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    // Размер И сигнатура: переименованный .exe с расширением .zip
    // отсекается здесь, до того как попадёт в бакет и к покупателю.
    const problem = await checkMapFile(file);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setMapFile(file);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (images.length === 0) {
      setError("Add at least one image.");
      return;
    }
    if (!mapFile) {
      setError("Attach the map file.");
      return;
    }
    const priceEuros = freeOnly ? 0 : Number(priceInput.replace(",", "."));
    if (!Number.isFinite(priceEuros) || priceEuros < 0) {
      setError("Enter a valid price (0 for a free map).");
      return;
    }
    const description = editor?.getHTML() ?? "";
    if (!editor || editor.isEmpty) {
      setError("Write a description.");
      return;
    }

    setPending(true);
    setStage("file");
    try {
      // 1) Файл карты — через шлюз (/api/creator/upload).
      //
      // Путь здесь больше НЕ строится: его называет сервер, и это не
      // мелочь стиля. Пока ключ объекта собирал браузер, всё, что стояло
      // между чужой папкой и записью, — политика бакета; размер,
      // расширение и сигнатуру не проверял никто, кроме формы, то есть
      // никто. Разбор — в шапке src/app/api/creator/upload/route.ts.
      // Все ли файлы прошли антивирус — для «✓ Every file was checked» на
      // экране «отправлено». Один пропуск (сканер не подключён) — и
      // пометки не будет: обещать за всех можно, только если за каждого.
      let everyFileScanned = true;
      const onChecked = (scanned: boolean) => {
        if (!scanned) everyFileScanned = false;
      };
      const filePath = await uploadMapFile(mapFile, onChecked);

      // 2) Картинки — тоже через шлюз (/api/creator/image). ПАРАЛЛЕЛЬНО
      // (Promise.all), а не
      // по очереди: загрузки друг от друга не зависят, и очередь просто
      // складывала их время. Порядок результатов Promise.all совпадает с
      // порядком входного массива, поэтому coverIndex остаётся валиден.
      setStage("images");
      const imageUrls = await Promise.all(
        images.map(async (image) => {
          // Уже сохранённой картинки здесь не бывает: форма начинается с
          // пустой галереи, и взять такую неоткуда. Ветка нужна ТИПУ —
          // он общий с формой правки, где сохранённые как раз обычное
          // дело. Врать компилятору через `as` ради одной строки не
          // стоит: тип общий именно потому, что формы одинаковы.
          if (image.kind === "existing") return image.url;
          return uploadImage(image.file, "product", onChecked);
        })
      );
      const coverUrl = imageUrls[coverIndex];
      const galleryUrls = imageUrls.filter((_, i) => i !== coverIndex);

      // 3) Строка товара + галерея — ОДНИМ вызовом шлюза
      // (/api/creator/map), а не двумя запросами из браузера.
      //
      // ⚠️ Что здесь перестало быть нашим делом: состояние карты, её
      // slug, вес файла и проверка паузы после отказа. Всё это теперь
      // называет сервер — форма говорит только, ЧТО за карта. Разбор —
      // в шапке src/app/api/creator/map/route.ts.
      setStage("saving");
      await createMap({
        title: title.trim(),
        summary: summary.trim(),
        description,
        coverUrl,
        galleryUrls,
        priceCents: Math.round(priceEuros * 100),
        category,
        filePath,
        specs,
        reactionOptionId,
        buyUrl: buyUrl.trim() || null,
      });

      router.push(everyFileScanned ? `${submittedHref}?checked=1` : submittedHref);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-8 rounded-3xl border border-zinc-200 bg-[#fbfbff] p-6 dark:border-zinc-800 dark:bg-zinc-950 sm:p-8"
    >
      <RequiredLegend />

      {/* Две колонки с lg — как в форме правки (24.11): картинки справа
          липкой колонкой, остальное слева; на телефоне картинки первыми. */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="order-first lg:order-last">
          <div className="lg:sticky lg:top-24">
            <GalleryPicker picker={gallery} compact />
          </div>
        </div>

        <div className="min-w-0 space-y-8">

          {/* Title / summary */}
          <div className="space-y-4">
            <TextField id="title" label="Title" value={title} onChange={setTitle} required />
            <TextField id="summary" label="Short summary" value={summary} onChange={setSummary} required maxLength={140} />
          </div>

          {/* Category + price */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              id="category"
              label="Category"
              value={category}
              onChange={(v) => setCategory(v as ProductCategory)}
              options={FORM_CATEGORIES.map((c) => ({ value: c.slug, label: c.label }))}
            />

            <PriceField value={priceInput} onChange={setPriceInput} freeOnly={freeOnly} />
          </div>

          {/* Характеристики. Стоят ДО описания намеренно: пока автор их
              отмечает, он вспоминает про карту то, что потом опишет
              словами. Обратный порядок заставлял бы возвращаться наверх. */}
          <SpecFields value={specs} onChange={setSpecs} />

          {/* Ссылка «Buy on BuiltByBit» (24.11): есть — вместо покупки на
              сайте на странице карты кнопка, уводящая туда. */}
          <TextField
            id="buyUrl"
            label="BuiltByBit page"
            hint="· optional. With a link, the map page shows Buy on BuiltByBit instead of buying here"
            value={buyUrl}
            onChange={setBuyUrl}
            maxLength={300}
          />

          <ReactionPicker
            options={reactionOptions}
            value={reactionOptionId}
            onChange={setReactionOptionId}
          />

          {/* Description — Tiptap WYSIWYG */}
          {templates.length > 0 && (
            <SelectField
              id="startFrom"
              label="Start from one of your maps"
              hint="· copies the description with its images, nothing else"
              value={templateId}
              onChange={(v) => void startFrom(v)}
              options={[
                { value: "", label: templateLoading ? "Loading…" : "Blank description" },
                ...templates.map((t) => ({ value: t.id, label: t.title })),
              ]}
            />
          )}
          <div>
            <span className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Description
              <RequiredMark />
            </span>
            <RichTextEditor
              onReady={setEditor}
              onPickImage={() => descImageInput.current?.click()}
              onImageFile={(file) => void addDescriptionImage(file)}
              uploadImageFile={uploadDescriptionImage}
            />
            <input
              ref={descImageInput}
              type="file"
              accept="image/*"
              onChange={insertDescriptionImage}
              className="hidden"
            />
            <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              {descUploading
                ? "Uploading the image…"
                : "Add screenshots and tables anywhere in the description: paste or drop an image right into the text, drag its corners to resize. This is the full page buyers read."}
            </p>
          </div>

          {/* Map file */}
          <div>
            <span className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Map file
              <RequiredMark />{" "}
              <span className="font-normal text-zinc-500 dark:text-zinc-400">· {MAP_FILE_TYPES_LABEL}, up to 15 MB</span>
            </span>
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-zinc-950/[0.15] px-4 py-3.5 text-left text-sm text-zinc-500 transition-colors hover:border-orange-500 hover:text-orange-600 dark:border-zinc-50/[0.15] dark:text-zinc-400 dark:hover:border-orange-400 dark:hover:text-orange-400"
            >
              <FileArrowUp size={20} />
              {mapFile ? (
                <span className="truncate text-zinc-950 dark:text-zinc-50">{mapFile.name}</span>
              ) : (
                "Click to choose a file"
              )}
            </button>
            <input
              ref={fileInput}
              type="file"
              accept={MAP_FILE_ACCEPT}
              onChange={pickMapFile}
              className="hidden"
            />
          </div>
        </div>
      </div>

      {error && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-400">
          {error}
        </p>
      )}

      {/* Своя ширина, справа — как в форме правки (04.12). */}
      <div className="flex flex-col gap-3 sm:flex-row-reverse sm:justify-start">
        <Button type="submit" variant="primary" loading={pending} disabled={pending} className="w-full sm:w-56">
          {pending ? STAGE_LABEL[stage] : "Submit for review"}
        </Button>
        {/* Отмена обязана возвращать туда, откуда пришли. 28.08 форма
            переехала в админку, а Cancel остался указывать в кабинет
            автора и уводил не туда. С тех пор у формы две двери, поэтому
            адрес приходит от страницы. */}
        <Button href={cancelHref} variant="secondary" className="w-full sm:w-40">
          Cancel
        </Button>
      </div>
    </form>
  );
}
