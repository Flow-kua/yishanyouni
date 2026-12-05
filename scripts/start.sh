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
if [[ ! -d "$task_root/frontend/node_modules" ]]; then
  printf '请先在 frontend/ 执行 npm ci，安装项目依赖。\n' >&2
  exit 1
fi
cd "$task_root/frontend"
npm run build
cd "$task_root/backend"
printf '\n衣衫有你：http://127.0.0.1:%s\n接口文档：http://127.0.0.1:%s/docs\n按 Ctrl+C 停止服务。\n\n' "${YISHAN_PORT:-8000}" "${YISHAN_PORT:-8000}"
exec "${task_python[@]}" -m uvicorn app.main:app --host 127.0.0.1 --port "${YISHAN_PORT:-8000}"
