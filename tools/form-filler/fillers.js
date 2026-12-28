// Заполнители форм, по одному на площадку. Новая площадка = новая запись здесь
// и ключ в FILLABLE (src/lib/crosspost.ts).
//
// ⚠️ fill() выполняется ВНУТРИ чужой страницы: chrome.scripting передаёт туда
// только текст функции, поэтому снаружи она ничего не видит.
// ⚠️ Кнопки Publish и Save не нажимать: отправляет только человек. Одно
// исключение — create() у BuiltByBit: их форма открывается только у готового
// черновика, его видит один владелец.
// ⚠️ На вопросы об ИИ и языках не отвечать: это заявления владельца.
// start — какой адрес разрешено открыть, ready() — форма загрузилась.
// Строка отчёта: ok true — вставлено, false — не вышло, null — сделать самому.

/** BuiltByBit и ChunkFactory: один движок (XenForo), отличаются только поля. */
const fillXenforo = async (data, html, pictures, icon) => {
  const log = [];
  const ok = (text) => log.push({ ok: true, text });
  const bad = (text) => log.push({ ok: false, text });
  const todo = (text) => log.push({ ok: null, text });
  const bbb = data.platform === "bbb";
  const editorField = document.querySelector('textarea[name="description_html"]');
  const form = editorField?.closest("form");
  if (!form) {
    return [{ ok: false, text: "The form isn't on this page yet. Go on until you see the description field." }];
  }
  const field = (name) => form.querySelector(`[name="${name}"]`);
  // У ChunkFactory движок новее: элемент без jQuery.
  const handler = (el, name) => {
    if (!el) return null;
    for (const target of [() => el, () => window.jQuery(el)]) {
      try {
        const found = window.XF.Element.getHandler(target(), name);
        if (found) return found;
      } catch {
        // Другая версия движка: пробуем второй вид элемента.
      }
    }
    return null;
  };
  const changed = (el) => {
    for (const type of ["input", "change", "blur"]) el.dispatchEvent(new Event(type, { bubbles: true }));
  };
  const put = (name, value, label) => {
    const el = field(name);
    if (!el) return bad(`${label}: field not found`);
    el.value = value;
    changed(el);
    ok(label);
  };
  /** Галочки и переключатели — по подписи, как их видит человек. */
  const tick = (name, wanted, label) => {
    if (!wanted.length) return todo(`${label}: pick it yourself`);
    const missed = wanted.filter((text) => {
      const box = [...form.querySelectorAll(`input[name="${name}"]`)].find(
        (el) => el.closest("label")?.textContent.trim() === text,
      );
      if (box && !box.checked) box.click();
      return !box?.checked;
    });
    if (missed.length) bad(`${label}: not on their list: ${missed.join(", ")}`);
    else ok(`${label}: ${wanted.join(", ")}`);
  };
  /** Список с выбором нескольких. */
  const select = (name, wanted, label) => {
    const el = field(name);
    const options = [...(el?.options ?? [])].filter((o) => wanted.includes(o.text.trim()));
    if (!options.length) return todo(`${label}: pick it yourself`);
    for (const option of el.options) option.selected = options.includes(option);
    changed(el);
    ok(`${label}: ${options.map((o) => o.text.trim()).join(", ")}`);
  };
  /** Картинки отдаём той же кнопке загрузки, что нажал бы человек. */
  const attach = (hashName, list, label) => {
    if (!list.length) return;
    const box = field(hashName)?.closest('[data-xf-init~="attachment-manager"]');
    const input = box?.querySelector('input[type="file"]');
    if (!input) return bad(`${label}: upload button not found`);
    // Уже загруженные не дублируем: кнопку могли нажать второй раз.
    if (box.querySelector(".js-attachmentFile")) return todo(`${label}: some are there already, none added`);
    input.files = toFiles(list);
    input.dispatchEvent(new Event("change", { bubbles: true }));
    ok(`${label}: ${list.length} sent. Wait for the upload`);
  };
  const toFiles = (list) => {
    const box = new DataTransfer();
    for (const p of list) {
      const bytes = Uint8Array.from(atob(p.base64), (c) => c.charCodeAt(0));
      box.items.add(new File([bytes], p.name, { type: "image/jpeg" }));
    }
    return box.files;
  };

  put("title", data.title, "Title");
  put("tag_line", data.summary, bbb ? "Summary" : "Tag line");

  const editor = handler(editorField, "editor");
  if (editor?.replaceContent && editor.ed) {
    editor.replaceContent(html, data.body);
    ok("Description");
  } else bad("Description: the editor didn't answer. Paste it by hand");

  // В поле меток BuiltByBit помещается 10 знаков.
  const tags = data.tags.filter((tag) => !bbb || tag.length <= 10);
  const tagSelect = form.querySelector("select.js-tokenSelect");
  const tagify = handler(field("tags"), "token-input")?.tagify;
  if (!tags.length) todo("Tags: add them yourself");
  else if (tagSelect && window.jQuery) {
    for (const tag of tags) {
      const known = [...tagSelect.options].find((o) => o.value === tag);
      if (known) known.selected = true;
      else tagSelect.add(new Option(tag, tag, true, true));
    }
    window.jQuery(tagSelect).trigger("change");
    ok(`Tags: ${tags.join(", ")}`);
  } else if (tagify) {
    tagify.addTags(tags);
    ok(`Tags: ${tags.join(", ")}`);
  } else bad(`Tags to add by hand: ${tags.join(", ")}`);

  const { answers } = data;
  if (bbb) {
    tick("custom_fields[build_type_new][]", answers.type, "Type");
    tick("custom_fields[mc_plugins_gamemode][]", answers.modes, "Game mode");
    tick("custom_fields[build_theme_resources][]", answers.themes, "Theme");
    tick("custom_fields[build_size]", answers.size, "Size");
    tick("custom_fields[build_file_format][]", answers.formats, "File formats");
    tick("custom_fields[compatible_mc_versions][]", answers.versions, "Versions");
    const paid = form.querySelector(`input[name="paid"][value="${answers.free ? 0 : 1}"]`);
    if (paid && !paid.checked) paid.click();
    if (!answers.free) put("price", answers.price ?? "3.99", "Price: $" + (answers.price ?? "3.99"));
    attach("cover_hash", pictures.slice(0, 1), "Cover");
    const gallery = pictures.slice(1, 6);
    const carousel = form.querySelector('input[type="checkbox"][name="carousel_enabled"]');
    if (gallery.length && carousel && !carousel.checked) {
      carousel.click();
      await new Promise((done) => setTimeout(done, 400));
    }
    attach("carousel_hash", gallery, "Carousel");
    todo("Both AI questions and the languages: answer them yourself");
  } else {
    todo(`Category: ${data.category}. Check it`);
    put("version_string", "1.0", "Version number");
    select("custom_fields[theme][]", answers.themes, "Theme");
    select("custom_fields[minecraftversion][]", answers.versions, "Minecraft version");
    ["size_x", "size_y", "size_z"].forEach((name, i) => {
      const label = ["Length", "Height", "Width"][i];
      if (answers.size[i]) put(`custom_fields[${name}]`, String(answers.size[i]), label);
      else todo(`${label}: type it, in blocks`);
    });
    put("min_price", answers.price, "Lowest price");
    put("max_price", answers.price, "Highest price. Check both");
    const iconField = form.querySelector('input[type="file"][name="upload"]');
    if (icon && iconField) {
      iconField.files = toFiles([icon]);
      changed(iconField);
      ok("Icon");
    } else bad("Icon: add it by hand");
    attach("slider_attachment_hash", pictures, "Slider images");
  }
  todo("Map file: upload it yourself");
  return log;
};

/** Редактор XenForo ожил: до этого описание вставлять некуда. */
const readyXenforo = () => {
  const el = document.querySelector('textarea[name="description_html"]');
  if (!el) return false;
  for (const target of [() => el, () => window.jQuery(el)]) {
    try {
      if (window.XF.Element.getHandler(target(), "editor")?.ed) return true;
    } catch {
      // Другая версия движка.
    }
  }
  return false;
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- берёт run.js
const FILLERS = {
  pmc: {
    label: "Planet Minecraft",
    open: /^https:\/\/www\.planetminecraft\.com\/account\/manage\/projects\//,
    start: /^https:\/\/www\.planetminecraft\.com\/account\/manage\/projects\//,
    ready: () => {
      const editor = window.tinymce?.get("description");
      return Boolean(document.querySelector("#data_form") && editor?.getBody() && editor.initialized !== false);
    },
    maxImages: 20,
    maxBytes: 8 * 1024 * 1024,

    fill: async (data, html, pictures) => {
      const log = [];
      const ok = (text) => log.push({ ok: true, text });
      const bad = (text) => log.push({ ok: false, text });
      const todo = (text) => log.push({ ok: null, text });
      // ⚠️ «Новый проект» у них — всегда один и тот же незаконченный черновик:
      // от прошлой карты там остаются картинки, метки и ссылка. Их убираем.
      // Уже опубликованное (другой адрес) не чистим.
      const draft = /\/item\/new\/?$/.test(location.pathname);
      const wait = (ms) => new Promise((done) => setTimeout(done, ms));
      const form = document.querySelector("#data_form");
      if (!form) return [{ ok: false, text: "The form isn't on this page. Open New map first." }];
      const changed = (el) => {
        for (const type of ["input", "change", "blur"]) el.dispatchEvent(new Event(type, { bubbles: true }));
      };
      const put = (name, value, label) => {
        const el = form.querySelector(`[name="${name}"]`);
        if (!el) return bad(`${label}: field not found`);
        el.value = value;
        changed(el);
        ok(label);
      };

      put("title", data.title, "Title");

      const category = form.querySelector('[name="folder_id[]"]');
      const option = category && [...category.options].find((o) => o.text.trim() === data.category);
      if (option) {
        category.value = option.value;
        changed(category);
        ok(`Category: ${data.category}. Check it`);
      } else bad("Category: pick it by hand");

      const editor = window.tinymce?.get("description");
      if (editor) {
        // Их редактор понимает BBCode. Если тег остался буквами, отдаём готовый HTML.
        editor.setContent(data.body);
        if (/\[\/?(?:b|list|url)\b/.test(editor.getBody().textContent)) editor.setContent(html);
        editor.setDirty?.(true);
        editor.fire?.("change");
        ok("Description");
      } else bad("Description: the editor didn't answer. Paste it by hand");

      if (data.link) {
        put("wurl1", data.link.url, "Download link");
        put("wtitle1", data.link.title, "Download title");
      } else if (draft && form.querySelector('[name="wurl1"]')?.value) {
        put("wurl1", "", "Old download link removed");
        put("wtitle1", "", "Old download title removed");
      }

      const wanted = data.tags.map((tag) => tag.toLowerCase());
      const oldTags = [...form.querySelectorAll("#item_tags > .tag")].filter(
        (el) => !wanted.includes((el.dataset.tag ?? el.textContent).trim().toLowerCase()),
      );
      if (draft && oldTags.length) {
        for (const el of oldTags) el.querySelector(".tag_remove")?.click();
        for (let i = 0; i < 20 && oldTags.some((el) => el.isConnected); i++) await wait(150);
        const left = oldTags.filter((el) => el.isConnected).length;
        if (left) bad(`Old tags: ${left} left, remove them by hand`);
        else ok(`Old tags removed: ${oldTags.length}`);
      }
      if (!data.tags.length) todo("Tags: add them yourself");

      const tagInput = form.querySelector("#item_tag");
      const tagButton = form.querySelector("#addToTags_btn");
      if (tagInput && tagButton && data.tags.length) {
        const box = form.querySelector("#item_tags");
        const has = (tag) => box?.textContent.toLowerCase().includes(tag.toLowerCase());
        const missed = [];
        for (const tag of data.tags) {
          if (has(tag)) continue;
          tagInput.value = tag;
          changed(tagInput);
          tagButton.click();
          for (let i = 0; i < 10 && !has(tag); i++) await wait(150);
          if (!has(tag)) missed.push(tag);
        }
        tagInput.value = "";
        if (missed.length) bad(`Tags to add by hand: ${missed.join(", ")}`);
        else ok("Tags");
      }

      const files = form.querySelector("#upload_file_input");
      const thumbs = () => [...form.querySelectorAll("#image_uploader .thumbnail:not(.add_new)")];
      const trash = form.querySelector("#image_uploader .options_container .trash");
      const old = thumbs().length;
      if (pictures.length) {
        if (draft && trash) {
          // Как руками: выбрать картинку, нажать корзину, дождаться.
          for (let n = 0; n < old; n++) {
            const thumb = thumbs()[0];
            thumb?.click();
            trash.click();
            for (let i = 0; i < 100 && (thumb?.isConnected || "animating" in trash.dataset); i++) await wait(100);
            if (thumb?.isConnected) break;
          }
        }
        const left = thumbs().length;
        if (!left && old) ok(`Old pictures removed: ${old}`);
        if (left) bad(`Pictures: ${left} old ones are still there, none added. Remove them and fill again`);
        else if (!files) bad("Pictures: field not found");
        else {
          const box = new DataTransfer();
          for (const p of pictures) {
            const bytes = Uint8Array.from(atob(p.base64), (c) => c.charCodeAt(0));
            box.items.add(new File([bytes], p.name, { type: "image/jpeg" }));
          }
          files.files = box.files;
          files.dispatchEvent(new Event("change", { bubbles: true }));
          ok(`Pictures sent: ${pictures.length}. Check the Image Gallery tab`);
        }
      }

      if (form.querySelector(".embedded_media_tool .my_list")?.children.length) {
        todo("Map file: one is attached already. Make sure it belongs to this build");
      }
      const leftovers = { youtube: "video", wurl0: "second link", seed: "seed", credit: "credit" };
      const kept = Object.keys(leftovers).filter((name) => form.querySelector(`[name="${name}"]`)?.value);
      if (kept.length) todo(`Already typed there, check: ${kept.map((name) => leftovers[name]).join(", ")}`);
      return log;
    },
  },

  bbb: {
    label: "BuiltByBit",
    open: /^https:\/\/builtbybit\.com\/resources\/.+\/(?:edit|add)/,
    start: /^https:\/\/builtbybit\.com\/resources\/(?:add$|.+\/edit)/,
    ready: readyXenforo,
    /** Первый шаг, /resources/add: название, категория и кнопка Create. */
    createAt: /^https:\/\/builtbybit\.com\/resources\/add/,
    createReady: () => Boolean(window.XF && document.querySelector('form[action$="/resources/add"] [name="title"]')),
    create: async (data) => {
      const form = document.querySelector('form[action$="/resources/add"]');
      form.querySelector('[name="title"]').value = data.title;
      form.querySelector('[name="tag_line"]').value = data.summary;
      for (const text of ["Minecraft", "Minecraft builds"]) {
        const box = [...form.querySelectorAll('input[type="radio"]')].find(
          (el) => el.closest("label")?.textContent.trim() === text,
        );
        // Вторая ступень открывается после выбора первой.
        for (let i = 0; i < 20 && box?.disabled; i++) await new Promise((done) => setTimeout(done, 100));
        box?.click();
        if (!box?.checked) return [{ ok: false, text: `Category “${text}” wasn't found. Pick it and press Create` }];
      }
      form.querySelector('button[type="submit"]').click();
      return [{ ok: true, text: "Draft created in Minecraft builds" }];
    },
    /** Второй шаг, /resources/review-fees: текст о комиссиях и ссылка Continue на черновик. */
    passAt: /^https:\/\/builtbybit\.com\/resources\/review-fees\//,
    passLink: () => document.querySelector('.p-body-pageContent .formSubmitRow a[href$="/edit"]')?.href ?? null,
    // Обложка и до пяти картинок в карусели, каждая до 2 МБ.
    maxImages: 6,
    maxBytes: 2_000_000,
    fill: fillXenforo,
  },
  chunkfactory: {
    label: "ChunkFactory",
    open: /^https:\/\/chunkfactory\.com\/.+\/(?:edit|add)/,
    start: /^https:\/\/chunkfactory\.com\/categories\/[\w.-]+\/add$/,
    ready: readyXenforo,
    maxImages: 10,
    // Их предел не известен, 2 МБ проходит почти везде.
    maxBytes: 2_000_000,
    icon: true,
    fill: fillXenforo,
  },
};
