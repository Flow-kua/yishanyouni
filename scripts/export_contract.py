"""从实际 FastAPI 应用导出契约，避免手写接口文档与代码分离。"""
import json
import sys
from pathlib import Path

project_root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(project_root / "backend"))

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402

app = create_app(Settings(enable_server_demo=True))

output = project_root / "contracts" / "openapi.json"
output.write_text(json.dumps(app.openapi(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"已导出实际 API 契约：{output}")
