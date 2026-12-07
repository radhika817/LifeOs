# Stage 1: Build virtual environment
FROM python:3.12-slim AS builder
WORKDIR /app
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Stage 2: Minimal non-root runtime
FROM python:3.12-slim AS runner
WORKDIR /app
ENV PATH="/opt/venv/bin:$PATH"

RUN groupadd -r lifeos && useradd -r -g lifeos lifeos
COPY --from=builder /opt/venv /opt/venv
COPY app ./app

RUN chown -R lifeos:lifeos /app
USER lifeos

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

