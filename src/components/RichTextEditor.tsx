"use client";

import { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent, mergeAttributes, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table/kit";
import { EditorToolbar, EDITOR_CONTENT_CLASS } from "@/components/MapFormParts";
import { ImageCropper } from "@/components/ImageCropper";

// Редактор описания карты — ОДИН на обе формы (загрузка и правка).
//
// Существует по двум причинам сразу.
//
// 1. Конфигурация была скопирована в UploadMapForm и EditMapForm слово в
//    слово (те же четыре расширения, те же настройки). Разъехавшись, они
//    дали бы тот самый баг, от которого бережёмся везде в этом проекте:
//    креатор описывает карту одним набором возможностей, а правит —
//    другим. Ровно та же болезнь, что была у градиента и у белого списка
//    санитайзера.
//
// 2. **Это точка ленивой загрузки.** Tiptap с ProseMirror весит около
//    668 КБ, и до 2026-08-09 он лежал в бандле обеих страниц целиком:
//    браузер обязан был скачать и выполнить его прежде, чем форма вообще
//    оживёт. Отсюда жалоба владельца, что «Add a map грузится миллион
//    лет». Теперь формы грузят этот файл отдельно (см. dynamic() в них),
//    и всё остальное — название, цена, категория, выбор файла —
//    работает, не дожидаясь редактора.
//
// Экземпляр редактора отдаётся наружу через onReady: форме он нужен, чтобы
// забрать HTML при отправке и вставить картинку в текст. Возвращать его
// колбэком, а не поднимать useEditor в форму, — единственный способ
// оставить импорты Tiptap внутри этого файла, иначе ленивая загрузка
// теряет смысл: тот, кто вызывает useEditor, тянет библиотеку к себе.
// Картинка со ссылкой (07.12, владелец: «ссылка на картинку не ставится»).
//
// Почему не обычный Link: в Tiptap ссылка — МЕТКА (mark), как жирный, а
// картинка — УЗЕЛ (node), и метка на этот узел не вешается. Поэтому
// адрес хранится атрибутом самой картинки, а в HTML выходит обёрткой:
// <a href="…"><img …></a>. Обратно, при открытии описания, атрибут
// читается из родительского <a>.
//
// Проверку ссылки здесь не повторяем: при сохранении шлюз
// (disallowedDescriptionLinks) разбирает КАЖДЫЙ <a href> в HTML, при
// показе — санитайзер. Ссылка с картинки для них ничем не отличается
// от ссылки в тексте, обхода правила 12.11 нет.
const LinkedImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      href: {
        default: null,
        // rendered: false — в атрибуты <img> не попадает; обёртку <a>
        // рисует renderHTML ниже.
        rendered: false,
        parseHTML: (element: HTMLElement) =>
          element.parentElement?.tagName === "A"
            ? element.parentElement.getAttribute("href")
            : null,
      },
    };
  },
  renderHTML({ node, HTMLAttributes }) {
    const img = ["img", mergeAttributes(this.options.HTMLAttributes, HTMLAttributes)] as const;
    const href = node.attrs.href as string | null;
    return href ? ["a", { href }, img] : img;
  },
});

// Обрезка картинки в описании (28.12) — окно из профиля, но с выбором формы.
const CROP_SHAPES = [
  { label: "Original shape", aspect: null },
  { label: "16:9", aspect: 16 / 9 },
  { label: "4:3", aspect: 4 / 3 },
  { label: "2:1", aspect: 2 },
  { label: "Square", aspect: 1 },
];
const CROP_OUTPUT_WIDTH = 1920;

export function RichTextEditor({
  content,
  onReady,
  onPickImage,
  onImageFile,
  uploadImageFile,
}: {
  /** Готовый HTML — только у формы правки; при загрузке новой карты пусто. */
  content?: string;
  /** Обычно setState-сеттер формы: его identity стабильна между рендерами. */
  onReady: (editor: Editor | null) => void;
  onPickImage: () => void;
  /**
   * Картинка, которую вставили из буфера (Ctrl+V) или перетащили в поле
   * (04.12, просьба владельца). Форма грузит её тем же путём, что и
   * кнопку на панели: шлюз, сканер, пересборка. Сам редактор файл в текст
   * не кладёт — иначе в описании оказался бы data:-адрес мимо всех
   * проверок (S-18).
   */
  onImageFile?: (file: File) => void;
  /**
   * Загрузить файл и вернуть адрес; null — не вышло, ошибку показала форма.
   * Обрезанная картинка — новый файл и идёт через тот же шлюз.
   */
  uploadImageFile: (file: File) => Promise<string | null>;
}) {
  const [crop, setCrop] = useState<{ src: string; pos: number } | null>(null);
  const [cropNote, setCropNote] = useState<string | null>(null);

  // useEditor читает настройки один раз — свежий колбэк держим в ref,
  // иначе вставка звала бы форму в состоянии первого рендера.
  const onImageFileRef = useRef(onImageFile);
  useEffect(() => {
    onImageFileRef.current = onImageFile;
  }, [onImageFile]);

  // Первая картинка из буфера или из перетаскивания; null — не картинка,
  // пусть редактор вставит текст как обычно.
  function imageFrom(files: FileList | null | undefined): File | null {
    if (!files) return null;
    return Array.from(files).find((f) => f.type.startsWith("image/")) ?? null;
  }

  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({ openOnClick: false }),
      // Картинки прямо в тексте описания — как на BuiltByBit, где
      // описание это полноценная страница со скринами между блоками,
      // а не только галерея сверху.
      //
      // Размер тянется за уголки (04.12): ширина сохраняется атрибутом
      // width, высота следует пропорции. Санитайзер пропускает только
      // число (sanitize.ts), на витрине картинка всё равно не шире текста.
      LinkedImage.configure({
        HTMLAttributes: { class: "rounded-xl" },
        resize: {
          enabled: true,
          directions: ["top-left", "top-right", "bottom-left", "bottom-right"],
          minWidth: 80,
          minHeight: 40,
          alwaysPreserveAspectRatio: true,
        },
      }),
      // Таблицы — ими креаторы описывают версии/форматы файлов.
      TableKit.configure({ table: { resizable: false } }),
    ],
    content,
    immediatelyRender: false,
    editorProps: {
      attributes: { class: EDITOR_CONTENT_CLASS },
      // true — «обработали сами», редактор дальше не идёт. Картинку из
      // буфера (скриншот, «копировать изображение») забираем как файл;
      // при копировании со страницы браузер кладёт рядом ещё и HTML с
      // чужим адресом — его намеренно пропускаем.
      handlePaste: (_view, event) => {
        const file = imageFrom(event.clipboardData?.files);
        if (!file || !onImageFileRef.current) return false;
        event.preventDefault();
        onImageFileRef.current(file);
        return true;
      },
      handleDrop: (_view, event) => {
        const file = imageFrom((event as DragEvent).dataTransfer?.files);
        if (!file || !onImageFileRef.current) return false;
        event.preventDefault();
        onImageFileRef.current(file);
        return true;
      },
    },
  });

  useEffect(() => {
    onReady(editor);
    // Забрать ссылку при размонтировании: иначе форма продолжит держать
    // уничтоженный редактор и упадёт на getHTML().
    return () => onReady(null);
  }, [editor, onReady]);

  function startCrop() {
    if (!editor) return;
    // Панель не перерисовывается на каждый клик в тексте (Tiptap 3), поэтому
    // кнопка не гаснет, а объясняет, чего не хватает.
    if (!editor.isActive("image")) {
      setCropNote("Click an image in the text first, then press Crop.");
      return;
    }
    const src = editor.getAttributes("image").src as string;
    if (/\.gif(?:$|\?)/i.test(src)) {
      setCropNote("GIFs can't be cropped here: only the first frame would be left.");
      return;
    }
    setCropNote(null);
    setCrop({ src, pos: editor.state.selection.from });
  }

  async function applyCrop(file: File) {
    if (!crop) return;
    const { src, pos } = crop;
    setCrop(null);
    const url = await uploadImageFile(file);
    if (!url || !editor || editor.isDestroyed) return;

    // Пока файл грузился, текст могли править: место ищем по адресу картинки.
    const isIt = (at: number) => {
      const node = at <= editor.state.doc.content.size ? editor.state.doc.nodeAt(at) : null;
      return node?.type.name === "image" && node.attrs.src === src;
    };
    let target = isIt(pos) ? pos : -1;
    if (target === -1) {
      editor.state.doc.descendants((_node, at) => {
        if (target === -1 && isIt(at)) target = at;
      });
    }
    // Картинку успели удалить — вставлять некуда.
    if (target === -1) return;
    const node = editor.state.doc.nodeAt(target)!;
    // height сбрасываем: он от старой пропорции и сплющил бы новую.
    editor.view.dispatch(
      editor.state.tr.setNodeMarkup(target, undefined, { ...node.attrs, src: url, height: null }),
    );
    // То же у элемента на экране: растягивание за уголок пишет высоту в style.
    const dom = editor.view.nodeDOM(target);
    const img = dom instanceof HTMLImageElement ? dom : dom instanceof HTMLElement ? dom.querySelector("img") : null;
    img?.style.removeProperty("height");
  }

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-zinc-950/[0.08] focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/25 dark:border-zinc-50/[0.08]">
        <EditorToolbar editor={editor} onPickImage={onPickImage} onCropImage={startCrop} />
        <EditorContent editor={editor} />
      </div>
      {cropNote && (
        <p role="status" className="mt-1.5 text-xs text-zinc-700 dark:text-zinc-300">
          {cropNote}
        </p>
      )}
      {crop && (
        <ImageCropper
          src={crop.src}
          aspect={16 / 9}
          shapes={CROP_SHAPES}
          outputWidth={CROP_OUTPUT_WIDTH}
          title="Crop image"
          onCancel={() => setCrop(null)}
          onApply={(file) => void applyCrop(file)}
        />
      )}
    </>
  );
}

// Заглушка на время загрузки редактора. Ровно той же высоты и формы, что
// сам редактор (панель + поле), — иначе форма дёргалась бы, подставляя
// его на место, и человек промахивался бы мимо полей под ним.
export function RichTextEditorSkeleton() {
  return (
    <div
      aria-hidden
      className="overflow-hidden rounded-2xl border border-zinc-950/[0.08] dark:border-zinc-50/[0.08]"
    >
      {/* Высота повторяет настоящую панель: 16px иконка + p-1.5 + py-1.5.
          На тач-экране кнопки крупнее (p-2.5 в EditorToolbar), поэтому и
          заглушка выше — иначе она обещала бы не ту высоту именно там,
          где прыжок вёрстки заметнее всего. */}
      <div className="h-[42px] border-b border-zinc-950/[0.08] bg-zinc-950/[0.02] pointer-coarse:h-[50px] dark:border-zinc-50/[0.08] dark:bg-zinc-50/[0.02]" />
      <div className="min-h-[10rem] px-4 py-3">
        <div className="h-3 w-2/3 animate-pulse rounded-full bg-zinc-950/[0.06] dark:bg-zinc-50/[0.08]" />
      </div>
    </div>
  );
}
