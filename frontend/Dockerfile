FROM node:18-alpine

WORKDIR /app

# 의존성 파일 복사
COPY package.json package-lock.json* ./

# 의존성 설치
RUN npm install

# 소스 코드 복사
COPY . .

# 포트 개방
EXPOSE 3000

# Next.js 텔레메트리 비활성화 (선택 사항)
ENV NEXT_TELEMETRY_DISABLED=1

# 개발 모드로 실행
CMD ["npm", "run", "dev"]
