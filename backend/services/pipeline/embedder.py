from backend.core.config import settings
from backend.db.chroma import get_collection


class VectorEmbedder:
    """
    임베딩 + ChromaDB 저장
    참고: .claude/skills/roadmap.md Step 4
    ChromaDB는 내부적으로 OpenAI 임베딩 적용
    """

    def embed_and_store(
        self,
        document_id: str,
        chunks: list[dict],
        metadata: dict,
        db_session
    ) -> int:
        """
        청크를 ChromaDB에 저장하고 SQLite에 청크 레코드 생성
        Returns: 저장된 청크 수
        """
        from backend.models.document import Chunk

        collection = get_collection()

        # ChromaDB 저장 (배치)
        batch_size = settings.batch_embed_size
        all_ids, all_texts, all_metas = [], [], []

        for chunk in chunks:
            chroma_id = f"{document_id}_chunk_{chunk['chunk_index']}"
            # 1. 맥락화된 텍스트(Contextualized)가 있으면 최우선 사용
            # 2. 없으면 재작성본(HyDE/Cleaned), 그마저도 없으면 원본 사용
            embed_text = chunk.get("contextualized_content") or chunk.get("rewritten") or chunk["content"]

            all_ids.append(chroma_id)
            all_texts.append(embed_text)
            all_metas.append({**metadata, "chunk_index": chunk["chunk_index"]})

        for i in range(0, len(all_ids), batch_size):
            collection.upsert(
                ids=all_ids[i:i + batch_size],
                documents=all_texts[i:i + batch_size],
                metadatas=all_metas[i:i + batch_size]
            )

        # SQLite 청크 저장
        for chunk in chunks:
            chroma_id = f"{document_id}_chunk_{chunk['chunk_index']}"
            db_chunk = Chunk(
                document_id=document_id,
                chunk_index=chunk["chunk_index"],
                content=chunk["content"],
                rewritten=chunk.get("rewritten"),
                token_count=chunk.get("token_count"),
                chroma_id=chroma_id
            )
            db_session.add(db_chunk)

        db_session.commit()
        return len(chunks)

    def delete_document_chunks(self, document_id: str):
        """문서의 모든 청크를 ChromaDB에서 삭제"""
        collection = get_collection()
        results = collection.get(where={"document_id": {"$eq": document_id}})
        if results["ids"]:
            collection.delete(ids=results["ids"])
