import re
from backend.core.config import settings


class SemanticChunker:
    """
    시맨틱 청킹
    참고: .claude/skills/data-preprocessing.md 3단계
    LlamaIndex SemanticSplitterNodeParser 사용 (OpenAI 임베딩 필요)
    폴백: 단락 기반 청킹
    """

    def __init__(self):
        self._splitter = None

    def _get_splitter(self):
        if self._splitter is not None:
            return self._splitter
        try:
            from llama_index.core.node_parser import SemanticSplitterNodeParser
            from llama_index.embeddings.openai import OpenAIEmbedding
            from backend.core.config import settings

            self._splitter = SemanticSplitterNodeParser(
                buffer_size=1,
                breakpoint_percentile_threshold=95,
                embed_model=OpenAIEmbedding(
                    model=settings.openai_embedding_model,
                    api_key=settings.openai_api_key
                )
            )
        except Exception:
            self._splitter = None
        return self._splitter

    async def split(self, text: str) -> list[dict]:
        """텍스트를 청크로 분할"""
        splitter = self._get_splitter()

        if splitter and settings.openai_api_key:
            return await self._semantic_split(text, splitter)
        else:
            # 폴백: 단락 기반 청킹
            return self._paragraph_split(text)

    async def _semantic_split(self, text: str, splitter) -> list[dict]:
        try:
            from llama_index.core import Document as LlamaDoc
            doc = LlamaDoc(text=text)
            nodes = splitter.get_nodes_from_documents([doc])
            return [
                {
                    "chunk_index": i,
                    "content": node.get_content().strip(),
                    "token_count": len(node.get_content().split())
                }
                for i, node in enumerate(nodes)
                if node.get_content().strip()
            ]
        except Exception:
            return self._paragraph_split(text)

    def _paragraph_split(self, text: str) -> list[dict]:
        """단락 기반 청킹 (폴백)"""
        max_tokens = settings.max_chunk_size_tokens
        overlap = settings.chunk_overlap_tokens

        paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
        chunks = []
        current_chunk = []
        current_len = 0
        chunk_index = 0

        for para in paragraphs:
            para_len = len(para.split())
            if current_len + para_len > max_tokens and current_chunk:
                content = "\n\n".join(current_chunk)
                chunks.append({
                    "chunk_index": chunk_index,
                    "content": content,
                    "token_count": len(content.split())
                })
                chunk_index += 1
                # 오버랩: 마지막 단락 유지
                if overlap > 0 and current_chunk:
                    last = current_chunk[-1]
                    current_chunk = [last]
                    current_len = len(last.split())
                else:
                    current_chunk = []
                    current_len = 0

            current_chunk.append(para)
            current_len += para_len

        # 남은 청크 처리
        if current_chunk:
            content = "\n\n".join(current_chunk)
            chunks.append({
                "chunk_index": chunk_index,
                "content": content,
                "token_count": len(content.split())
            })

        return chunks if chunks else [{"chunk_index": 0, "content": text, "token_count": len(text.split())}]
