import asyncio
import json
from backend.core.config import settings
from backend.core.prompts import (
    DOCUMENT_SUMMARY_PROMPT, 
    CONTEXTUAL_RETRIEVAL_PROMPT,
    CLEANING_SYSTEM_PROMPT
)


class HyDERefiner:
    """
    HyDE 및 Contextual Retrieval (Anthropic 방식) 적용
    참고: .claude/skills/data-preprocessing.md 4단계, prompts.md
    """

    def __init__(self):
        self._client = None

    def _get_client(self):
        if self._client is None and settings.openai_api_key:
            try:
                import openai
                self._client = openai.AsyncOpenAI(api_key=settings.openai_api_key)
            except ImportError:
                pass
        return self._client

    async def generate_doc_summary(self, full_text: str) -> str:
        """문서 전체의 핵심 맥락 요약 생성"""
        client = self._get_client()
        if not client:
            return ""
        
        try:
            # 너무 긴 경우 앞부분 3000자만 사용
            sample_text = full_text[:3000]
            response = await client.chat.completions.create(
                model=settings.openai_model,
                messages=[{"role": "user", "content": DOCUMENT_SUMMARY_PROMPT.format(text=sample_text)}]
            )
            return response.choices[0].message.content.strip()
        except Exception:
            return ""

    async def contextualize_chunks(self, chunks: list[dict], doc_title: str, doc_summary: str) -> list[dict]:
        """각 조각(Chunk) 앞에 문서 전체의 맥락을 설명하는 짧은 문구 추가"""
        client = self._get_client()
        if not client or not doc_summary:
            return chunks

        semaphore = asyncio.Semaphore(10)
        tasks = [self._contextualize_single(chunk, doc_title, doc_summary, semaphore) for chunk in chunks]
        return await asyncio.gather(*tasks)

    async def _contextualize_single(self, chunk: dict, title: str, summary: str, semaphore: asyncio.Semaphore) -> dict:
        async with semaphore:
            client = self._get_client()
            try:
                prompt = CONTEXTUAL_RETRIEVAL_PROMPT.format(
                    title=title,
                    doc_summary=summary,
                    chunk_text=chunk["content"]
                )
                response = await client.chat.completions.create(
                    model=settings.openai_model,
                    messages=[{"role": "user", "content": prompt}],
                    max_tokens=100
                )
                context_prefix = response.choices[0].message.content.strip()
                # 원본 내용 앞에 맥락 추가
                chunk["contextualized_content"] = f"[맥락: {context_prefix}]\n{chunk['content']}"
            except Exception:
                chunk["contextualized_content"] = chunk["content"]
            return chunk

    async def rewrite(self, chunks: list[dict]) -> list[dict]:
        """청크 목록에 HyDE 재작성 적용 (OpenAI 버전)"""
        client = self._get_client()
        if not client or len(chunks) > settings.hyde_max_chunks:
            return chunks

        semaphore = asyncio.Semaphore(10)
        tasks = [self._rewrite_with_semaphore(chunk, semaphore) for chunk in chunks]
        return await asyncio.gather(*tasks)

    async def _rewrite_with_semaphore(self, chunk: dict, semaphore: asyncio.Semaphore) -> dict:
        async with semaphore:
            client = self._get_client()
            try:
                response = await client.chat.completions.create(
                    model=settings.openai_model,
                    messages=[{
                        "role": "user",
                        "content": CLEANING_SYSTEM_PROMPT.format(text=chunk["content"])
                    }],
                    max_tokens=500
                )
                chunk["rewritten"] = response.choices[0].message.content.strip()
            except Exception:
                pass
        return chunk
