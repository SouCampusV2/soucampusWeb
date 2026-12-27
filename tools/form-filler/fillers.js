// Заполнители форм, по одному на площадку. Новая площадка = новая запись здесь
// и ключ в FILLABLE (src/lib/crosspost.ts).
//
// ⚠️ fill() выполняется ВНУТРИ чужой страницы: chrome.scripting передаёт туда
// только текст функции, поэтому снаружи она ничего не видит.
// ⚠️ Кнопки Publish и Save не нажимать: отправляет только человек.
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- берёт popup.js
const FILLERS = {
  pmc: {
    label: "Planet Minecraft",
    open: /^https:\/\/www\.planetminecraft\.com\/account\/manage\/projects\//,
    maxImages: 20,
    maxBytes: 8 * 1024 * 1024,

    fill: async (data, html, pictures) => {
      const log = [];
      const ok = (text) => log.push({ ok: true, text });
      const bad = (text) => log.push({ ok: false, text });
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
      }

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
      const counter = form.querySelector("#tab_media .num_media");
      if (pictures.length) {
        // Уже загруженные не дублируем: кнопку могли нажать второй раз.
        if (Number(counter?.textContent) > 0) bad("Pictures: some are there already, none added");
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
      return log;
    },
  },
};
