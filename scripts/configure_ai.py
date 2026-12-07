"""Edit local AI settings without sending credentials over the network."""

from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
import tkinter as tk
from tkinter import messagebox, ttk

from dotenv import dotenv_values, set_key


CONFIG_PATH = Path(__file__).resolve().parents[1] / ".env"
LABELS = {"mock": "模拟", "glm": "智谱 GLM", "qwen": "通义千问", "aidge": "阿里 Aidge"}
SERVICES = (
    ("衣物识别", "RECOGNITION", "glm", (
        ("智谱 GLM API Key", "RECOGNITION_API_KEY", True, True),
    )),
    ("穿搭建议", "STYLIST", "glm", (
        ("智谱 GLM API Key", "STYLIST_API_KEY", True, True),
        ("知乎 Access Secret（可选）", "ZHIHU_ACCESS_SECRET", True, False),
    )),
    ("故事生成", "STORY", "glm", (
        ("智谱 GLM API Key", "STORY_API_KEY", True, True),
    )),
    ("虚拟试衣", "TRYON", "aidge", (
        ("阿里 Aidge API Key", "TRYON_API_KEY", True, True),
        ("OSS Endpoint（仅域名）", "OSS_ENDPOINT", False, True),
        ("OSS Bucket 名称", "OSS_BUCKET", False, True),
        ("阿里 AccessKey ID", "ALI_AK_ID", True, True),
        ("阿里 AccessKey Secret", "ALI_AK_SECRET", True, True),
    )),
)


def save_config(path, updates):
    with TemporaryDirectory(prefix=".env.", dir=path.parent) as directory:
        draft = Path(directory) / ".env"
        draft.touch(mode=0o600)
        if path.exists():
            copyfile(path, draft)
        for name, value in updates.items():
            escaped = value.replace("\\", "\\\\").replace("'", "\\'")
            set_key(draft, name, f"'{escaped}'", quote_mode="never")
        draft.chmod(0o600)
        draft.replace(path)


def config_window(window, path):
    saved = dotenv_values(path, interpolate=False)
    window.title("衣衫有你 · AI 服务设置")
    window.columnconfigure(0, weight=1)
    frame = ttk.Frame(window, padding=18)
    frame.grid(sticky="ew")
    frame.columnconfigure(0, weight=1)
    ttk.Label(frame, text="为每项功能选择服务。通义千问的三项功能共用下方密钥。").grid(sticky="w", pady=(0, 8))
    fields = {}
    modes = {}

    qwen_group = ttk.LabelFrame(frame, text="通义千问 · 百炼", padding=(10, 5))
    qwen_group.grid(sticky="ew", pady=4)
    qwen_group.columnconfigure(1, weight=1)
    for row, (label, key, secret) in enumerate((
        ("百炼 API Key", "YISHAN_QWEN_API_KEY", True),
        ("OpenAI 兼容地址", "YISHAN_QWEN_BASE_URL", False),
    )):
        fields[key] = tk.StringVar(value=saved.get(key) or "")
        ttk.Label(qwen_group, text=label, width=28).grid(row=row, column=0, sticky="w", pady=2)
        ttk.Entry(qwen_group, textvariable=fields[key], show="•" if secret else "", width=36).grid(
            row=row, column=1, sticky="ew", pady=2,
        )

    for title, service, provider, items in SERVICES:
        group = ttk.LabelFrame(frame, text=title, padding=(10, 5))
        group.grid(sticky="ew", pady=4)
        group.columnconfigure(1, weight=1)
        provider_key = f"YISHAN_{service}_PROVIDER"
        choices = ("mock", "glm", "qwen") if provider == "glm" else ("mock", "aidge")
        current = saved.get(provider_key) or "mock"
        modes[service] = tk.StringVar(value=LABELS[current] if current in choices else LABELS["mock"])
        ttk.Label(group, text="服务").grid(row=0, column=0, sticky="w")
        ttk.Combobox(group, textvariable=modes[service], state="readonly",
                     values=[LABELS[choice] for choice in choices]).grid(row=0, column=1, sticky="ew")
        for row, (label, name, secret, _) in enumerate(items, start=1):
            key = f"YISHAN_{name}"
            fields[key] = tk.StringVar(value=saved.get(key) or "")
            ttk.Label(group, text=label, width=28).grid(row=row, column=0, sticky="w", pady=2)
            ttk.Entry(group, textvariable=fields[key], show="•" if secret else "", width=36).grid(
                row=row, column=1, sticky="ew", pady=2,
            )

    status = tk.StringVar(value="保存到项目根目录的 .env。重启开发服务后生效。")

    def save():
        values = {key: variable.get().strip() for key, variable in fields.items()}
        missing = []
        providers = {label: value for value, label in LABELS.items()}
        for title, service, provider, items in SERVICES:
            selected = providers[modes[service].get()]
            values[f"YISHAN_{service}_PROVIDER"] = selected
            if selected == provider:
                missing.extend(f"{title} · {label}" for label, name, _, required in items
                               if required and not values[f"YISHAN_{name}"])
        if LABELS["qwen"] in (mode.get() for mode in modes.values()) and not values["YISHAN_QWEN_API_KEY"]:
            missing.append("通义千问 · 百炼 API Key")
        if missing:
            messagebox.showerror("请填写必填项", "\n".join(missing), parent=window)
            return
        if modes["TRYON"].get() == LABELS["aidge"] and "/" in values["YISHAN_OSS_ENDPOINT"]:
            messagebox.showerror("请检查 OSS Endpoint", "只填写域名，例如 oss-cn-hangzhou.aliyuncs.com。", parent=window)
            return

        updates = {key: value for key, value in values.items() if (saved.get(key) or "") != value}
        if updates:
            try:
                save_config(path, updates)
            except OSError:
                messagebox.showerror("保存失败", "请确认有权限写入项目根目录的 .env。", parent=window)
                return
            saved.update(updates)
        status.set("已保存，重启开发服务后生效。" if updates else "配置没有变化。")

    footer = ttk.Frame(frame)
    footer.grid(sticky="ew", pady=(10, 0))
    ttk.Label(footer, textvariable=status).pack(side="left", padx=(0, 12))
    ttk.Button(footer, text="保存配置", command=save).pack(side="right")


if __name__ == "__main__":
    root = tk.Tk()
    config_window(root, CONFIG_PATH)
    root.mainloop()
