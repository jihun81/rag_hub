import re
from datetime import datetime


class TextCleaner:
    """
    텍스트 정제 + 구조화
    참고: .claude/skills/data-preprocessing.md 1~2단계
    """

    def clean(self, elements: list[dict]) -> str:
        """파싱된 엘리먼트 목록을 정제하여 단일 텍스트로 합침"""
        texts = []
        for el in elements:
            text = el.get("text", "")
            if not text.strip():
                continue

            el_type = el.get("type", "NarrativeText")

            # Table 타입은 마크다운 그대로 유지
            if el_type == "Table":
                texts.append(text)
                continue

            # 일반 텍스트 정제
            text = self._clean_text(text)

            # 최소 길이 필터 (10자 미만 제거)
            if len(text) >= 10:
                texts.append(text)

        return "\n\n".join(texts)

    def _clean_text(self, text: str) -> str:
        # 연속 공백 정리
        text = re.sub(r'[ \t]+', ' ', text)
        # 3줄 이상 연속 개행 → 2줄로
        text = re.sub(r'\n{3,}', '\n\n', text)
        # 메일 서명 구분선 이후 제거 (-- 단독 줄)
        text = re.split(r'\n--\s*\n', text)[0]
        # HTML 태그 제거
        text = re.sub(r'<[^>]+>', '', text)
        # URL 단독 줄 제거 (본문 URL은 유지, 단독 http 링크만 제거)
        text = re.sub(r'^https?://\S+$', '', text, flags=re.MULTILINE)
        # 앞뒤 공백 제거
        return text.strip()

    def extract_metadata(self, source_info: dict) -> dict:
        """소스 정보 기반 메타데이터 구성"""
        tags = source_info.get("tags", [])
        if isinstance(tags, str):
            tags = [t.strip() for t in tags.split(",") if t.strip()]

        return {
            "title":         source_info.get("title", "Untitled"),
            "created_at":    source_info.get("created_at", datetime.utcnow().isoformat()[:10]),
            "source_type":   source_info.get("source_type", "file"),
            "author":        source_info.get("author", ""),
            "author_id":     source_info.get("author_id", ""),
            "author_name":   source_info.get("author_name", ""),
            "company_code":  source_info.get("company_code", ""),
            "department":    source_info.get("department", ""),
            "connection_id": source_info.get("connection_id", ""),
            "tags":          ",".join(tags),
            "file_type":     source_info.get("file_type", ""),
            "document_id":   source_info.get("document_id", ""),
        }
