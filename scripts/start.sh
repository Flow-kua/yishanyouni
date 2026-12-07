#!/usr/bin/env bash
set -euo pipefail
task_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
task_python="${YISHAN_PYTHON:-/home/flow/miniconda3/envs/yishan-mvp/bin/python}"
if [[ ! -x "$task_python" ]]; then
  printf '找不到项目 Python 环境：%s\n请按 README 准备环境，或用 YISHAN_PYTHON 指定解释器。\n' "$task_python" >&2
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
YISHAN_DEV_ENV_FILE="$task_root/.env" exec "$task_python" -m uvicorn app.main:app --host 127.0.0.1 --port "${YISHAN_PORT:-8000}"
