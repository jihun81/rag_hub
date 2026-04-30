# 2. 데이터 전처리 및 정리 전략 (RAG 최적화)

단순히 텍스트를 넣는 것이 아니라, **AI가 검색하기 좋게 만드는 것**이 핵심입니다.

---

## 전처리 4단계 파이프라인

```
원본 데이터
    ↓
[1단계] Cleaning    → 노이즈 제거
    ↓
[2단계] Structuring → 구조화 및 메타데이터 추출
    ↓
[3단계] Chunking    → 의미 단위 분할
    ↓
[4단계] Rewriting   → 검색용 재작성 (선택)
    ↓
벡터 DB 저장
```

---

## 1단계: Cleaning (정제)

| 항목 | 처리 내용 |
|------|----------|
| 공백/특수문자 | 불필요한 공백, 특수문자 제거 |
| 메일 헤더 | 수신/발신/참조 등 반복되는 헤더 제거 |
| 중복 내용 | 동일 문단 중복 제거 |
| 광고성 문구 | 메일 서명, 마케팅 문구 제거 |

```python
import re

def clean_text(text: str) -> str:
    # 연속 공백 정리
    text = re.sub(r'\s+', ' ', text)
    # 불필요한 특수문자 제거
    text = re.sub(r'[^\w\s\.\,\!\?\:\;\-\(\)\[\]\{\}\"\'\/]', '', text)
    # 메일 서명 구분선 이후 제거
    text = re.split(r'--\s*\n', text)[0]
    return text.strip()
```

---

## 2단계: Structuring (구조화)

### 표(Table) 변환
PDF/Word 내의 표를 **마크다운 테이블**로 변환합니다.
AI가 표 구조를 훨씬 잘 이해합니다.

```
[원본 표]
제품명 | 가격 | 수량
상품A  | 1000 | 50

[변환 후 마크다운]
| 제품명 | 가격 | 수량 |
|--------|------|------|
| 상품A  | 1000 | 50   |
```

### 메타데이터 추출
검색 시 필터링에 활용할 수 있는 메타데이터를 저장합니다.

```python
metadata = {
    "title": "문서 제목",
    "created_at": "2024-01-15",
    "source": "notion | gmail | pdf | excel",
    "author": "작성자명",
    "tags": ["재무", "Q1", "보고서"],
    "file_type": "pdf"
}
```

---

## 3단계: Semantic Chunking (의미적 분할)

단순 글자 수 분할이 아닌 **문맥이 끊기지 않도록** 분할합니다.

| 방식 | 설명 | 권장 설정 |
|------|------|----------|
| Fixed Size | 글자 수 기준 분할 | chunk_size=512, overlap=50 |
| Paragraph | 문단 단위 분할 | 권장 방식 |
| Semantic | 의미 유사도 기반 분할 | LlamaIndex SemanticSplitter 사용 |

```python
from llama_index.core.node_parser import SemanticSplitterNodeParser
from llama_index.embeddings.openai import OpenAIEmbedding

splitter = SemanticSplitterNodeParser(
    buffer_size=1,
    breakpoint_percentile_threshold=95,
    embed_model=OpenAIEmbedding()
)
nodes = splitter.get_nodes_from_documents(documents)
```

---

## 4단계: Rewriting (재작성, 선택)

수집된 원문이 난해할 경우, LLM을 이용해 **'검색용 요약문'**을 생성하여
벡터 DB에 함께 저장합니다.

```
[원문]      법인세법 시행령 제43조 제1항에 의거하여...
[재작성]    법인세 관련 규정: 세금 계산 방법과 신고 기한에 대한 내용
```

이 방식을 **HyDE (Hypothetical Document Embeddings)** 전략이라고 합니다.

---

## 파일 유형별 처리 도구

| 파일 유형 | 처리 도구 | 비고 |
|----------|----------|------|
| PDF | Unstructured.io | 표, 이미지 캡션 포함 추출 |
| Word (.docx) | Unstructured.io | 스타일 정보 보존 |
| PPT (.pptx) | Unstructured.io | 슬라이드별 분리 |
| Excel (.xlsx) | Pandas | 시트별 처리, 헤더 자동 감지 |
| CSV | Pandas | 대용량 스트리밍 처리 |
| 이메일 | Gmail API + 정제 | 첨부파일 별도 처리 |
| Notion | Notion API | 블록 구조 보존 |
