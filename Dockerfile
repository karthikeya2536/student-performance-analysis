FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE 1
ENV PYTHONUNBUFFERED 1

WORKDIR /app

# system deps
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# copy and install requirements
COPY requirements.txt /app/
RUN pip install --no-cache-dir -r requirements.txt

# copy project
COPY . /app/

RUN adduser --disabled-password --gecos '' appuser || true
RUN chown -R appuser:appuser /app

USER appuser

ENV PORT 8080

EXPOSE 8080

CMD ["/bin/sh", "./entrypoint.sh"]
