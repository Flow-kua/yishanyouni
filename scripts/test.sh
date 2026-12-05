#!/usr/bin/env bash
set -euo pipefail
task_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ -n "${YISHAN_PYTHON:-}" ]]; then
  task_python=("$YISHAN_PYTHON")
elif command -v conda >/dev/null 2>&1; then
  task_python=(conda run -n yishan-mvp python)
elif command -v python >/dev/null 2>&1; then
  task_python=(python)
else
  printf '找不到项目 Python 解释器。\n请按 README 准备环境，或用 YISHAN_PYTHON 指定解释器。\n' >&2
  exit 1
fi
cd "$task_root/backend"
"${task_python[@]}" -m pytest -q -p no:cacheprovider
cd "$task_root/frontend"
npm run build
