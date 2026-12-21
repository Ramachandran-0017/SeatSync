FROM node:24-bookworm-slim AS frontend
WORKDIR /src
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM python:3.11-slim-bookworm
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /srv
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt && useradd -m -u 10001 app
COPY app app
COPY web/src/films.json web/src/films.json
COPY alembic.ini ./
COPY migrations migrations
COPY --from=frontend /src/dist web/dist
USER app
EXPOSE 8090
CMD ["python","-m","uvicorn","app.main:app","--host","0.0.0.0","--port","8090","--no-access-log"]
