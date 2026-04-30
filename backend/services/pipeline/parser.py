import re
import json
from pathlib import Path
from email import message_from_string
from email.header import decode_header


class DocumentParser:
    """
    파일 파싱 엔진
    참고: .claude/skills/roadmap.md Step 2
    지원: PDF, DOCX, PPTX, XLSX, CSV, TXT, Notion JSON, Gmail MIME
    """

    async def parse(self, file_path: str, source_type: str) -> list[dict]:
        if source_type == "file":
            return self._parse_file(file_path)
        elif source_type == "notion":
            return self._parse_notion_json(file_path)
        elif source_type == "gmail":
            return self._parse_email_content(file_path)
        else:
            return self._parse_text_file(file_path)

    def _parse_file(self, file_path: str) -> list[dict]:
        ext = Path(file_path).suffix.lower()
        if ext == ".pdf":
            return self._parse_unstructured(file_path)
        elif ext in (".docx", ".doc"):
            return self._parse_unstructured(file_path)
        elif ext in (".pptx", ".ppt"):
            return self._parse_unstructured(file_path)
        elif ext in (".xlsx", ".xls"):
            return self._parse_excel(file_path)
        elif ext == ".csv":
            return self._parse_csv(file_path)
        else:
            return self._parse_text_file(file_path)

    def _parse_unstructured(self, file_path: str) -> list[dict]:
        """Unstructured.io로 PDF/DOCX/PPTX 파싱"""
        try:
            from unstructured.partition.auto import partition
            from unstructured.staging.base import convert_to_dict

            elements = partition(filename=file_path, languages=["kor", "eng"])
            raw = convert_to_dict(elements)
            return [
                {
                    "type": el.get("type", "NarrativeText"),
                    "text": el.get("text", "").strip()
                }
                for el in raw
                if el.get("text", "").strip()
            ]
        except ImportError:
            # unstructured 미설치 시 텍스트 파일로 폴백
            return self._parse_text_file(file_path)
        except Exception as e:
            return [{"type": "Error", "text": f"파싱 오류: {str(e)}"}]

    def _parse_excel(self, file_path: str) -> list[dict]:
        """Excel/CSV → 마크다운 테이블 변환"""
        try:
            import pandas as pd
            df = pd.read_excel(file_path)
            result = []
            # 시트별로 마크다운 변환
            markdown = df.to_markdown(index=False)
            if markdown:
                result.append({"type": "Table", "text": markdown})
            return result
        except Exception as e:
            return [{"type": "Error", "text": f"Excel 파싱 오류: {str(e)}"}]

    def _parse_csv(self, file_path: str) -> list[dict]:
        try:
            import pandas as pd
            df = pd.read_csv(file_path)
            markdown = df.to_markdown(index=False)
            return [{"type": "Table", "text": markdown}] if markdown else []
        except Exception as e:
            return [{"type": "Error", "text": f"CSV 파싱 오류: {str(e)}"}]

    def _parse_text_file(self, file_path: str) -> list[dict]:
        try:
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                content = f.read()
            paragraphs = [p.strip() for p in content.split("\n\n") if p.strip()]
            return [{"type": "NarrativeText", "text": p} for p in paragraphs]
        except Exception as e:
            return [{"type": "Error", "text": f"텍스트 파싱 오류: {str(e)}"}]

    def _parse_notion_json(self, json_path: str) -> list[dict]:
        """Notion 블록 JSON → 텍스트 변환"""
        try:
            with open(json_path, "r", encoding="utf-8") as f:
                blocks = json.load(f)
            return self._blocks_to_elements(blocks)
        except Exception as e:
            return [{"type": "Error", "text": f"Notion 파싱 오류: {str(e)}"}]

    def _blocks_to_elements(self, blocks: list[dict]) -> list[dict]:
        elements = []
        for block in blocks:
            block_type = block.get("type", "")
            rich_text = []
            content = block.get(block_type, {})
            if isinstance(content, dict):
                rich_text = content.get("rich_text", [])
            text = "".join([rt.get("plain_text", "") for rt in rich_text])
            if text.strip():
                elements.append({"type": "NarrativeText", "text": text.strip()})
            # 자식 블록 재귀 처리
            if block.get("has_children") and block.get("children"):
                elements.extend(self._blocks_to_elements(block["children"]))
        return elements

    def _parse_email_content(self, content: str) -> list[dict]:
        """Gmail 이메일 텍스트 파싱"""
        try:
            msg = message_from_string(content)
            body = ""
            if msg.is_multipart():
                for part in msg.walk():
                    if part.get_content_type() == "text/plain":
                        payload = part.get_payload(decode=True)
                        if payload:
                            body += payload.decode("utf-8", errors="ignore")
            else:
                payload = msg.get_payload(decode=True)
                if payload:
                    body = payload.decode("utf-8", errors="ignore")

            paragraphs = [p.strip() for p in body.split("\n\n") if p.strip()]
            return [{"type": "NarrativeText", "text": p} for p in paragraphs]
        except Exception as e:
            return [{"type": "Error", "text": f"이메일 파싱 오류: {str(e)}"}]
