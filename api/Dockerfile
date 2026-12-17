# BuildView API: FastAPI with IfcOpenShell.
# Build from the api/ folder:  docker build -t buildview-api .
# Run:                         docker run -p 8000:8000 buildview-api

FROM python:3.12-slim AS build
WORKDIR /app
ENV PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1
RUN python -m venv /venv
ENV PATH="/venv/bin:$PATH"
# Install dependencies first, so this layer is reused when only code changes.
COPY pyproject.toml README.md ./
# The empty package is only there so pip can install the dependencies. Remove it
# and its build folder, or setuptools may reuse the empty files below.
RUN mkdir buildview_api && touch buildview_api/__init__.py \
    && pip install . \
    && pip uninstall -y buildview-api \
    && rm -rf build buildview_api *.egg-info
COPY buildview_api ./buildview_api
RUN pip install --no-deps .

FROM python:3.12-slim
ENV PATH="/venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8000
# Run as a normal user, not root.
RUN useradd --create-home --uid 10001 buildview
COPY --from=build /venv /venv
WORKDIR /home/buildview
# Migrations, so a deploy can run `alembic upgrade head` in this image.
COPY alembic.ini ./
COPY migrations ./migrations
USER buildview
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ[\"PORT\"]}/health', timeout=4)"
# Render sets PORT. Uploaded models are kept in /tmp only while they are read.
# With a database, bring its tables up to date first: Render's free plan has no
# pre-deploy step, and Alembic does nothing when they already are. If it fails,
# the container stops and Render keeps the previous version running.
CMD ["sh", "-c", "if [ -n \"$DATABASE_URL\" ]; then alembic upgrade head || exit 1; fi; exec uvicorn buildview_api.main:app --host 0.0.0.0 --port ${PORT} --proxy-headers"]
