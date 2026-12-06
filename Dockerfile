# 衣衫有你 —— 单容器多阶段构建：前端 Vite 构建 + 后端 FastAPI 同源托管
# 构建（国内网络默认走国内镜像，可用 --build-arg 覆盖）：
#   docker build -t yishanyouni .
# 运行（把密钥放进 .env，数据目录挂到宿主机）：
#   docker run -d --name yishanyouni -p 8000:8000 --env-file .env -v "$PWD/data:/app/data" yishanyouni

# ---------- 阶段 1：前端构建 ----------
# 基础镜像走国内镜像源；海外构建可改回官方名（node:22-alpine / python:3.12-slim）
FROM docker.m.daocloud.io/library/node:22-alpine AS frontend
ARG NPM_REGISTRY=https://registry.npmmirror.com
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --registry="$NPM_REGISTRY" --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---------- 阶段 2：后端运行 ----------
FROM docker.m.daocloud.io/library/python:3.12-slim
ARG PIP_INDEX_URL=https://mirrors.aliyun.com/pypi/simple/
ENV PIP_INDEX_URL=$PIP_INDEX_URL \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    YISHAN_DATA_DIR=/app/data

WORKDIR /app
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend/ ./backend/
COPY --from=frontend /build/dist ./frontend/dist

# 数据目录（SQLite + 上传图片）持久化挂载点
VOLUME ["/app/data"]

WORKDIR /app/backend
EXPOSE 8000

# 健康检查走 /api/health，无需额外工具
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request;urllib.request.urlopen('http://127.0.0.1:8000/api/health',timeout=3)" || exit 1

CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
