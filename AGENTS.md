<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Два агента: Claude и Codex

Codex читает этот файл сам, Claude приходит сюда из `CLAUDE.md`. Решение владельца 30.12.

**Перед работой прочитать:** `CLAUDE.md` (статус и очередь), `docs/RULES.md`,
`docs/INVARIANTS.md`. Они обязательны для обоих, здесь не повторяются.

## Права — равные

- Любую задачу может делать любой: код, прод, миграции, оплата. Кому отдать,
  решают свободные лимиты и удобство владельца.
- Claude по умолчанию раздаёт задачи и отчитывается владельцу: у него накоплен
  контекст. Владелец может вызвать Codex и напрямую.
- Условия тоже одни: миграция раньше кода, деньги и права — по `INVARIANTS.md`,
  значения ключей не печатать в чат, логи и коммиты.

## Чтобы не мешать друг другу

- **Одна задача — один исполнитель — одна рабочая копия.** Claude работает в основной
  папке (`dev`), Codex — в `~/codex/soucampusWeb`, ветка `codex/work`.
  В чужой копии ничего не править.
- В `dev` и `master` пушит один за раз; перед пушем `git fetch` и проверка, что
  ветка не ушла вперёд.
- Автор не принимает свою работу сам: деньги, права, миграции и загрузки перед
  мёржем смотрит второй агент. Находку проверяют по коду, а не на веру.
- Не договорились за один круг — решает владелец, оба довода коротко.

## Как сдавать задачу

Что сделано и почему; какие файлы; какие проверки запущены и их результат; что
не проверено. «Готово» без запущенной проверки не считается.

Запуск Codex из Claude: `tools/codex.sh` (режимы и примеры — в начале файла).
