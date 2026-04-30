import json
from typing import AsyncGenerator
from backend.core.config import settings
from backend.core.prompts import RAG_ANSWER_PROMPT
from backend.db.chroma import get_collection
from backend.models.schemas import QueryResponse, SourceItem
from backend.models.document import User


class RAGEngine:
    """
    LlamaIndex + ChromaDB 기반 RAG 엔진
    참고: .claude/skills/roadmap.md Step 5, design.md 섹션 6
    """

    def __init__(self):
        self._llm = None

    def _get_llm(self):
        if self._llm is None and settings.openai_api_key:
            try:
                import openai
                self._llm = openai.AsyncOpenAI(api_key=settings.openai_api_key)
            except ImportError:
                pass
        return self._llm

    async def query(self, question: str, top_k: int = 5, filters: dict = None, search_mode: str = "vector", user: User = None) -> QueryResponse:
        """RAG 일반 질의"""
        if search_mode == "hybrid":
            sources = self._hybrid_search(question, top_k, filters, user)
        else:
            sources = self._vector_search(question, top_k, filters, user)
            
        context = self._build_context(sources)
        answer = await self._generate_answer(question, context)
        return QueryResponse(answer=answer, sources=sources)

    async def stream(self, question: str, top_k: int = 5, filters: dict = None, search_mode: str = "vector", user: User = None) -> AsyncGenerator[str, None]:
        """RAG SSE 스트리밍 질의"""
        if search_mode == "hybrid":
            sources = self._hybrid_search(question, top_k, filters, user)
        else:
            sources = self._vector_search(question, top_k, filters, user)
            
        context = self._build_context(sources)
        llm = self._get_llm()

        if not llm:
            yield f"data: {json.dumps({'delta': 'OpenAI API 키가 설정되지 않았습니다.'})}\n\n"
            yield f"data: {json.dumps({'sources': [s.dict() for s in sources], 'done': True})}\n\n"
            return

        # 시스템 지침과 질문 분리
        system_instr = RAG_ANSWER_PROMPT.split("[컨텍스트]")[0].strip()
        user_content = f"[컨텍스트]\n{context}\n\n질문: {question}"
        
        response = await llm.chat.completions.create(
            model=settings.openai_model,
            messages=[
                {"role": "system", "content": system_instr},
                {"role": "user", "content": user_content}
            ],
            stream=True
        )

        async for chunk in response:
            if chunk.choices[0].delta.content:
                text = chunk.choices[0].delta.content
                yield f"data: {json.dumps({'delta': text})}\n\n"

        yield f"data: {json.dumps({'sources': [s.dict() for s in sources], 'done': True})}\n\n"

    def _vector_search(self, question: str, top_k: int, filters: dict = None, user: User = None) -> list[SourceItem]:
        collection = get_collection()
        where = self._build_filter(filters, user)

        kwargs = {
            "query_texts": [question],
            "n_results": top_k,
            "include": ["documents", "metadatas", "distances"]
        }
        if where:
            kwargs["where"] = where

        try:
            results = collection.query(**kwargs)
        except Exception:
            return []

        return self._results_to_sources(results)

    def _hybrid_search(self, question: str, top_k: int, filters: dict = None, user: User = None) -> list[SourceItem]:
        """
        벡터 검색 + 키워드 검색을 결합 (RRF 방식)
        """
        # 1. 벡터 검색 (넉넉하게 2배수 가져옴)
        vector_results = self._vector_search(question, top_k * 2, filters, user)
        
        # 2. 키워드 검색 (단어 단위 일치 확인)
        keyword_results = self._keyword_search(question, top_k * 2, filters, user)
        
        # 3. RRF (Reciprocal Rank Fusion) 결합
        # rrf_score = sum(1 / (k + rank))
        rrf_map = {}
        for rank, item in enumerate(vector_results, 1):
            key = (item.document_id, item.chunk_index)
            rrf_map[key] = {"score": 1 / (60 + rank), "item": item}
            
        for rank, item in enumerate(keyword_results, 1):
            key = (item.document_id, item.chunk_index)
            if key in rrf_map:
                rrf_map[key]["score"] += 1 / (60 + rank)
            else:
                rrf_map[key] = {"score": 1 / (60 + rank), "item": item}
                
        # 점수 순으로 정렬하여 top_k 추출
        sorted_rrf = sorted(rrf_map.values(), key=lambda x: x["score"], reverse=True)
        final_sources = []
        for entry in sorted_rrf[:top_k]:
            item = entry["item"]
            item.score = round(entry["score"], 4)
            final_sources.append(item)
            
        return final_sources

    def _keyword_search(self, question: str, top_k: int, filters: dict = None, user: User = None) -> list[SourceItem]:
        """단어 기반 키워드 검색 (ChromaDB where_document 활용)"""
        collection = get_collection()
        where = self._build_filter(filters, user)
        
        # 질문에서 주요 키워드 추출 (단순 공백 분리)
        keywords = [k for k in question.split() if len(k) > 1]
        if not keywords:
            return []
            
        # ChromaDB의 where_document $contains 활용 (OR 조건처럼 작동)
        # 여러 키워드 중 하나라도 포함된 문서 탐색
        results_list = []
        for kw in keywords[:3]: # 너무 많으면 느려지므로 상위 3개 키워드만
            kwargs = {
                "where_document": {"$contains": kw},
                "n_results": top_k,
                "include": ["documents", "metadatas", "distances"]
            }
            if where:
                kwargs["where"] = where
            
            try:
                res = collection.query(query_texts=[kw], **kwargs) # query_texts 필수라 키워드 자체를 넣음
                results_list.append(res)
            except Exception:
                continue
        
        # 결과 합치기 및 중복 제거
        combined_items = []
        seen = set()
        for res in results_list:
            sources = self._results_to_sources(res)
            for s in sources:
                key = (s.document_id, s.chunk_index)
                if key not in seen:
                    combined_items.append(s)
                    seen.add(key)
        
        return combined_items[:top_k]

    def _results_to_sources(self, results: dict) -> list[SourceItem]:
        sources = []
        ids = results.get("ids", [[]])[0]
        docs = results.get("documents", [[]])[0]
        metas = results.get("metadatas", [[]])[0]
        dists = results.get("distances", [[]])[0]

        for i, (doc_text, meta, dist) in enumerate(zip(docs, metas, dists)):
            sources.append(SourceItem(
                document_id=meta.get("document_id", ""),
                title=meta.get("title", "Unknown"),
                chunk_index=meta.get("chunk_index", 0),
                content=doc_text,
                score=round(1 - dist, 4) if isinstance(dist, float) else 0.0
            ))
        return sources

    def _build_context(self, sources: list[SourceItem]) -> str:
        parts = []
        for i, src in enumerate(sources, 1):
            parts.append(f"[컨텍스트 {i}] 출처: {src.title}\n{src.content}")
        return "\n\n---\n\n".join(parts)

    async def _generate_answer(self, question: str, context: str) -> str:
        llm = self._get_llm()
        if not llm:
            return f"OpenAI 설정되지 않았습니다. 관련 청크 {len(context.split('---'))}개를 찾았습니다."

        prompt = RAG_ANSWER_PROMPT.format(question=question, context=context)
        response = await llm.chat.completions.create(
            model=settings.openai_model,
            messages=[{"role": "user", "content": prompt}]
        )
        return response.choices[0].message.content

    def _build_filter(self, filters: dict, user: User = None) -> dict | None:
        conditions = []
        
        if user and user.role != "admin":
            conditions.append({"owner_id": {"$eq": user.id}})

        if filters:
            if "source_type" in filters:
                conditions.append({"source_type": {"$eq": filters["source_type"]}})
            if "file_type" in filters:
                conditions.append({"file_type": {"$eq": filters["file_type"]}})
            if "document_ids" in filters and filters["document_ids"]:
                # 여러 개의 문서 ID 필터링 지원
                doc_ids = filters["document_ids"]
                if isinstance(doc_ids, list):
                    conditions.append({"document_id": {"$in": doc_ids}})
                else:
                    conditions.append({"document_id": {"$eq": doc_ids}})
                
        if not conditions:
            return None
        return {"$and": conditions} if len(conditions) > 1 else conditions[0]

    def get_stats(self, user: User = None) -> dict:
        collection = get_collection()
        
        where = None
        if user and user.role != "admin":
            where = {"owner_id": {"$eq": user.id}}
            
        try:
            if where:
                results = collection.get(where=where, include=["metadatas"])
            else:
                results = collection.get(include=["metadatas"])
            
            all_metas = results.get("metadatas", [])
            total_chunks = len(all_metas)
            doc_ids = {m.get("document_id") for m in all_metas if m.get("document_id")}
            total_docs = len(doc_ids)
        except Exception:
            total_chunks = 0
            total_docs = 0
            
        return {"total_chunks": total_chunks, "total_docs": total_docs}


rag_engine = RAGEngine()
