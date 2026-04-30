from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from backend.models.schemas import QueryRequest, QueryResponse, RAGStats
from backend.models.document import User
from backend.core.security import get_current_user
from backend.services.rag_engine import rag_engine

router = APIRouter(prefix="/rag", tags=["rag"])


@router.post("/query", response_model=QueryResponse)
async def query(request: QueryRequest, current_user: User = Depends(get_current_user)):
    """RAG 질의 (일반 응답)"""
    return await rag_engine.query(
        question=request.question,
        top_k=request.top_k,
        filters=request.filters,
        search_mode=request.search_mode,
        user=current_user
    )


@router.post("/stream")
async def stream_query(request: QueryRequest, current_user: User = Depends(get_current_user)):
    """RAG 질의 (SSE 스트리밍)"""
    return StreamingResponse(
        rag_engine.stream(
            question=request.question,
            top_k=request.top_k,
            filters=request.filters,
            search_mode=request.search_mode,
            user=current_user
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no"
        }
    )


@router.get("/stats", response_model=RAGStats)
def get_stats(current_user: User = Depends(get_current_user)):
    """벡터 DB 통계"""
    stats = rag_engine.get_stats(user=current_user)
    return RAGStats(**stats)
