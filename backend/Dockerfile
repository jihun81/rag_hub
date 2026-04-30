FROM python:3.11-slim

# 시스템 의존성 설치 (chromadb, unstructured, sqlalchemy 등에 필요)
RUN apt-get update && apt-get install -y \
    build-essential \
    libmagic-dev \
    poppler-utils \
    tesseract-ocr \
    libtesseract-dev \
    && rm -rf /var/lib/apt/lists/*

# uv 설치 (빠른 패키지 설치를 위함)
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

# 작업 디렉토리 설정
WORKDIR /app

# PYTHONPATH 설정 (backend 패키지를 찾을 수 있게 함)
ENV PYTHONPATH=/app

# 의존성 설치
# 가상환경 없이 시스템 파이썬에 설치하기 위해 --system 옵션 사용
COPY requirements.txt .
RUN uv pip install --system -r requirements.txt

# 소스 코드는 docker-compose의 volume으로 마운트되지만, 
# 이미지 빌드 자체로도 작동하게 하기 위해 복사
COPY . ./backend

# 포트 개방
EXPOSE 8000

# 실행 명령어
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
