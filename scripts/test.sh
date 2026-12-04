#!/usr/bin/env bash
set -euo pipefail
task_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
task_python="${YISHAN_PYTHON:-/home/flow/miniconda3/envs/yishan-mvp/bin/python}"
cd "$task_root/backend"
"$task_python" -m pytest -q -p no:cacheprovider
cd "$task_root/frontend"
npm run build
