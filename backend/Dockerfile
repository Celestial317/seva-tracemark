FROM python:3.12-slim
# opencv (pulled in by RapidOCR) needs these shared libraries
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
# Models are baked in, so the running server needs no internet
COPY app/__init__.py app/config.py app/
COPY scripts/setup_models.py scripts/
# The saved weights are readable by root only, and the server does not run as root
RUN --mount=type=cache,target=/root/.cache/huggingface python scripts/setup_models.py && chmod -R a+rX models
COPY . .
RUN useradd --uid 10001 tracemark && mkdir /storage && chown tracemark /storage
USER tracemark
ENV TRACEMARK_STORAGE=/storage HF_HUB_OFFLINE=1
EXPOSE 8000
# One worker only: submitted keys are held in this process's memory
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
