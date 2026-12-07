# 贝贝学习中心 · 单容器 = 静态站点 + 多设备同步接口
# 零第三方依赖，仅用 Python 标准库，镜像体积约 50 MB。
FROM python:3.13-alpine

# ca-certificates: 代理 Azure 语音 REST（HTTPS）需要 CA 根证书，Alpine 默认不带。
# su-exec:        入口脚本先以 root 修好挂载卷属主，再降权到 UID 1000 运行服务。
RUN apk add --no-cache ca-certificates su-exec

ENV PYTHONUNBUFFERED=1 \
    PORT=8787 \
    BB_DATA_DIR=/app/data \
    BB_SITE_ROOT=/app/site

WORKDIR /app
COPY . /app/site

RUN test -f /app/site/assets/js/data/pinyin-data.js && \
    python /app/site/tools/make_icons.py /app/site/assets && \
    mkdir -p /app/data && \
    adduser -D -u 1000 beibei && \
    chown -R 1000:1000 /app/data /app/site && \
    printf '%s\n' \
      '#!/bin/sh' \
      '# 面板 / compose 自动创建的 ./data 常为 root:root 755，而服务以 UID 1000' \
      '# 运行会无法写入（保存进度 / Azure 配置报 Permission denied）。' \
      '# 这里先以 root 修正挂载卷属主，再降权执行 CMD。' \
      'chown -R 1000:1000 /app/data 2>/dev/null || true' \
      'exec su-exec beibei "$@"' \
      > /app/entrypoint.sh && \
    chmod +x /app/entrypoint.sh

# 入口以 root 运行，服务本体由 su-exec 降到 UID 1000（见上）。
USER root
VOLUME ["/app/data"]
EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD python -c "import os,urllib.request;urllib.request.urlopen('http://127.0.0.1:'+os.environ.get('PORT','8787')+'/api/health',timeout=2)" || exit 1

ENTRYPOINT ["/app/entrypoint.sh"]
CMD ["python", "/app/site/tools/sync_server.py"]
