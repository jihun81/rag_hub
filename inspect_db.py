import os
import sys

# 프로젝트 루트를 경로에 추가
sys.path.append(os.getcwd())

from backend.db.chroma import get_collection

def inspect():
    try:
        collection = get_collection()
        count = collection.count()
        print(f"\n[📊 벡터 DB 요약]")
        print(f"전체 청크(Chunk) 수: {count}개")

        if count > 0:
            # 전체 데이터를 가져와서 분석
            data = collection.get(include=["metadatas", "documents"])
            
            print(f"\n[📑 등록된 문서 목록]")
            seen_docs = {}
            
            for i, meta in enumerate(data['metadatas']):
                doc_id = meta.get('document_id', 'Unknown')
                title = meta.get('title', 'Unknown')
                if doc_id not in seen_docs:
                    seen_docs[doc_id] = {"title": title, "chunks": 0, "first_text": data['documents'][i][:100]}
                seen_docs[doc_id]["chunks"] += 1

            for doc_id, info in seen_docs.items():
                print(f"- {info['title']}")
                print(f"  └ ID: {doc_id}")
                print(f"  └ 청크 수: {info['chunks']}개")
                print(f"  └ 내용 샘플: {info['first_text']}...")
                print("-" * 30)
        else:
            print("\n저장된 데이터가 없습니다. 문서를 업로드해 주세요.")
            
    except Exception as e:
        print(f"\n❌ DB 조회 중 오류 발생: {e}")

if __name__ == "__main__":
    inspect()
