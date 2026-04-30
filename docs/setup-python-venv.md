# Python 가상환경 설정 가이드 (preAi)

## 1. uv 설치 (Windows)

PowerShell에서 실행:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

설치 후 PATH 추가 (새 터미널마다 필요할 수 있음):

- **PowerShell**: `$env:Path = "C:\Users\Metanet\.local\bin;$env:Path"`
- **CMD**: `set Path=C:\Users\Metanet\.local\bin;%Path%`

---

## 2. Python 3.12 설치 (Windows)

```powershell
winget install Python.Python.3.12 --accept-package-agreements --accept-source-agreements
```

버전 확인: `py -3.12 --version`

---

## 3. 가상환경 활성화

**PowerShell:**

```powershell
cd c:\metanet\app\SI\preAi\backend
.\.venv\Scripts\activate
```

**CMD:**

```cmd
c:\metanet\app\SI\preAi\backend\.venv\Scripts\activate.bat
```

활성화되면 프롬프트 앞에 `(backend)` 또는 `(.venv)` 표시. 비활성화: `deactivate`

---

## 4. 가상환경을 Python 3.12로 다시 만들기

아래 명령을 **backend** 폴더에서 순서대로 실행.

### 단계별

```powershell
cd c:\metanet\app\SI\preAi\backend
Remove-Item -Recurse -Force .venv
$env:Path = "C:\Users\Metanet\.local\bin;$env:Path"
uv venv --python 3.12
.\.venv\Scripts\activate
uv pip install -r requirements.txt
```

### 한 줄 실행

```powershell
cd c:\metanet\app\SI\preAi\backend; Remove-Item -Recurse -Force .venv -ErrorAction SilentlyContinue; $env:Path = "C:\Users\Metanet\.local\bin;$env:Path"; uv venv --python 3.12; .\.venv\Scripts\activate; uv pip install -r requirements.txt
```

---

## 5. 가상환경 사용 여부 확인

```powershell
python -c "import sys; print(sys.prefix)"
```

출력이 `...\preAi\backend\.venv` 이면 해당 가상환경 사용 중.

---

## 6. 문제 해결

### `chroma-hnswlib` 빌드 실패 (Microsoft Visual C++ 14.0 or greater is required)

`uv pip install -r requirements.txt` 실행 시 `chroma-hnswlib` 빌드에서 아래 오류가 나면, **Microsoft C++ Build Tools**가 필요합니다.

- **증상**: `Failed to build chroma-hnswlib`, `Microsoft Visual C++ 14.0 or greater is required`
- **원인**: ChromaDB 의존성인 `chroma-hnswlib`가 C++ 확장을 컴파일하는데, Windows에서는 Visual C++ Build Tools가 없으면 빌드할 수 없음.

**해결: C++ Build Tools 설치**

1. **PowerShell을 관리자 권한으로 실행** (우클릭 → "관리자 권한으로 실행").
2. 아래 명령 실행 (설치에 수 분 소요될 수 있음):

```powershell
winget install Microsoft.VisualStudio.2022.BuildTools --override "--passive --wait --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended" --accept-package-agreements --accept-source-agreements
```

3. 설치가 끝나면 **터미널을 모두 닫았다가 다시 연 뒤**, backend 가상환경 활성화 후 다시 설치:

```powershell
cd c:\metanet\app\SI\preAi\backend
.\.venv\Scripts\activate
uv pip install -r requirements.txt
```

**수동 설치:**  
[Visual Studio C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) 페이지에서 설치 프로그램 다운로드 후 실행 → "C++를 사용한 데스크톱 개발" 워크로드 선택 후 설치.
