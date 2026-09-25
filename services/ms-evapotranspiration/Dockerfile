FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8011

CMD uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8011} --workers 1
