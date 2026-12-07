# 贝贝学习中心 · 单容器 = 静态站点 + 多设备同步接口
# 零第三方依赖，仅用 Python 标准库，镜像体积约 50 MB。
FROM python:3.13-alpine

# 代理请求 Azure 语音 REST（HTTPS）需要 CA 根证书；Alpine 基础镜像默认不带。
RUN apk add --no-cache ca-certificates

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
    chown -R beibei:beibei /app/data /app/site

USER beibei
VOLUME ["/app/data"]
EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD python -c "import os,urllib.request;urllib.request.urlopen('http://127.0.0.1:'+os.environ.get('PORT','8787')+'/api/health',timeout=2)" || exit 1

CMD ["python", "/app/site/tools/sync_server.py"]
