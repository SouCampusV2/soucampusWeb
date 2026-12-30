#!/usr/bin/env bash
# Дать задачу Codex в его собственной копии проекта (правила — AGENTS.md).
#
#   tools/codex.sh review "что проверить"   — только читает
#   tools/codex.sh work   "что сделать"     — правит файлы своей копии, есть сеть
#
# Последний ответ печатается на экран, полный ход — в ~/codex/logs/.
# Коммитит тот, кто поставил задачу: .git копии лежит вне песочницы Codex.
set -euo pipefail

mode="${1:-}"; task="${2:-}"
copy="${CODEX_COPY:-$HOME/codex/soucampusWeb}"
[ -n "$task" ] || { sed -n '2,8p' "$0"; exit 2; }

case "$mode" in
  review) access=(-s read-only) ;;
  work)   access=(-s workspace-write -c sandbox_workspace_write.network_access=true) ;;
  *)      echo "Режим: review или work" >&2; exit 2 ;;
esac

# Codex стоит внутри расширения VS Code: номер версии в пути меняется при обновлении.
codex="$(command -v codex || ls -t "$HOME"/.vscode/extensions/openai.chatgpt-*/bin/windows-x86_64/codex.exe 2>/dev/null | head -1)"
[ -n "$codex" ] || { echo "Codex не найден" >&2; exit 1; }

logs="$HOME/codex/logs"; mkdir -p "$logs"
run="$logs/$(date +%F-%H%M%S)-$mode-$$"

if ! "$codex" exec "${access[@]}" -C "$copy" -o "$run.md" "$task" </dev/null >"$run.log" 2>&1; then
  echo "Codex завершился с ошибкой, конец журнала $run.log:" >&2
  tail -20 "$run.log" >&2
  exit 1
fi
cat "$run.md"
