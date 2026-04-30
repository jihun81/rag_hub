# Backend (RAG Knowledge Hub API)

FastAPI + Uvicorn 기반 백엔드입니다.

**권장 Python: 3.11 또는 3.12.**  
Python 3.14는 `tokenizers`/`maturin` 등 wheel이 없어 `pip install` 시 소스 빌드에서 실패할 수 있습니다.

## 가상환경 설정 (권장)

프로젝트 루트에 이미 `.venv`가 있으면 아래만 실행하면 됩니다.

**Windows (PowerShell):**
```powershell
cd c:\metanet\app\SI\preAi
.\.venv\Scripts\Activate.ps1
```

**Windows (CMD):**
```cmd
cd c:\metanet\app\SI\preAi
.venv\Scripts\activate.bat
```

활성화되면 프롬프트 앞에 `(.venv)`가 붙습니다.  
없다면 생성: `python -m venv .venv` 후 위처럼 활성화.

---

## 로컬 실행

**1. 프로젝트 루트로 이동** (backend가 패키지로 인식되려면 루트에서 실행)

```powershell
cd c:\metanet\app\SI\preAi
```

**2. 가상환경 활성화** (위 참고)

**3. 의존성 설치**

- **프로젝트 루트**(preAi)에서 실행할 때:
  ```bash
  pip install -r backend/requirements.txt
  ```
- **backend 폴더**에서 실행할 때:
  ```bash
  pip install -r requirements.txt
  ```

**4. 환경 변수** (선택)

- 루트에 `.env` 파일이 있으면 자동 로드됩니다.
- 없으면 `cp .env.example .env` 후 필요한 값만 수정하세요.

**5. 서버 실행**

```bash
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

> `uvicorn` 명령을 찾을 수 없으면 위처럼 `python -m uvicorn`으로 실행하세요.

- API: http://localhost:8000  
- 문서: http://localhost:8000/docs  

---

## Docker로 실행

프로젝트 루트에서:

```bash
docker-compose up backend
```

백엔드만 8000 포트로 올라갑니다.
