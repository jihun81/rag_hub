from datetime import datetime


class NotionConnector:
    """
    Notion API 커넥터
    참고: .claude/skills/roadmap.md Step 1
    """

    def __init__(self, token: str):
        self.token = token
        self._client = None

    def _get_client(self):
        if self._client is None:
            try:
                from notion_client import Client
                self._client = Client(auth=self.token)
            except ImportError:
                raise RuntimeError("notion-client 패키지가 필요합니다: pip install notion-client")
        return self._client

    def test_connection(self) -> bool:
        try:
            self._get_client().users.me()
            return True
        except Exception:
            return False

    def list_databases(self) -> list[dict]:
        """연결 가능한 데이터베이스 및 페이지 목록"""
        client = self._get_client()
        results = []
        cursor = None
        
        for i in range(3):
            params = {}
            if cursor: params["start_cursor"] = cursor
            
            try:
                resp = client.search(**params)
                for item in resp.get("results", []):
                    obj_type = item.get("object")
                    if obj_type not in ("database", "page"):
                        continue
                        
                    title = self._get_title(item)
                    prefix = "[DB] " if obj_type == "database" else "[Page] "
                    full_title = f"{prefix}{title}"
                    
                    # 30자 이하로 제한 (말줄임표 포함)
                    if len(full_title) > 30:
                        full_title = full_title[:27] + "..."
                    
                    results.append({
                        "id": item["id"],
                        "title": full_title,
                        "url": item.get("url", ""),
                        "type": obj_type
                    })
                
                if not resp.get("has_more"): break
                cursor = resp.get("next_cursor")
            except Exception as e:
                print(f"[Notion Error] Search failed: {e}")
                break
                
        return results

    def sync_database(self, database_id: str) -> list[dict]:
        """데이터베이스 전체 페이지 수집"""
        client = self._get_client()
        pages, cursor = [], None
        while True:
            kwargs = {"database_id": database_id}
            if cursor:
                kwargs["start_cursor"] = cursor
            resp = client.databases.query(**kwargs)
            pages.extend(resp.get("results", []))
            if not resp.get("has_more"):
                break
            cursor = resp.get("next_cursor")

        return [self._page_to_document(p) for p in pages]

    def _page_to_document(self, page: dict) -> dict:
        content = self._fetch_blocks_as_text(page["id"])
        return {
            "source_id":   page["id"],
            "title":       self._get_title(page),
            "source_type": "notion",
            "content":     content,
            "created_at":  page.get("created_time", datetime.utcnow().isoformat())[:10],
            "author":      page.get("created_by", {}).get("name", ""),
            "url":         page.get("url", "")
        }

    def _fetch_blocks_as_text(self, block_id: str) -> str:
        client = self._get_client()
        try:
            blocks = client.blocks.children.list(block_id=block_id)
            return self._blocks_to_text(blocks.get("results", []))
        except Exception:
            return ""

    def _blocks_to_text(self, blocks: list[dict]) -> str:
        lines = []
        for block in blocks:
            block_type = block.get("type", "")
            content = block.get(block_type, {})
            if not isinstance(content, dict):
                continue
            rich_text = content.get("rich_text", [])
            text = "".join([rt.get("plain_text", "") for rt in rich_text])
            if text.strip():
                lines.append(text.strip())
        return "\n\n".join(lines)

    def list_pages(self, database_id: str) -> list[dict]:
        """데이터베이스 내 페이지 목록 또는 단일 페이지 반환"""
        client = self._get_client()
        
        # 1. 먼저 데이터베이스로 시도
        try:
            pages, cursor = [], None
            while True:
                kwargs = {"database_id": database_id}
                if cursor: kwargs["start_cursor"] = cursor
                resp = client.databases.query(**kwargs)
                for page in resp.get("results", []):
                    title = self._get_title(page)
                    if len(title) > 30:
                        title = title[:27] + "..."
                    pages.append({
                        "id": page["id"],
                        "title": title,
                        "url": page.get("url", ""),
                        "last_edited_time": page.get("last_edited_time", ""),
                    })
                if not resp.get("has_more"): break
                cursor = resp.get("next_cursor")
            return pages
        except Exception:
            # 2. 데이터베이스가 아니면 단일 페이지로 시도
            try:
                page = client.pages.retrieve(database_id)
                title = self._get_title(page)
                if len(title) > 30:
                    title = title[:27] + "..."
                return [{
                    "id": page["id"],
                    "title": title,
                    "url": page.get("url", ""),
                    "last_edited_time": page.get("last_edited_time", ""),
                }]
            except Exception:
                return []

    def get_page_content(self, page_id: str) -> str:
        """페이지 블록 내용을 텍스트로 반환 (미리보기용)"""
        return self._fetch_blocks_as_text(page_id)

    def get_page_as_document(self, page_id: str) -> dict:
        """페이지를 Document 형태로 변환"""
        client = self._get_client()
        page = client.pages.retrieve(page_id)
        content = self._fetch_blocks_as_text(page_id)
        return {
            "source_id": page_id,
            "title": self._get_title(page),
            "content": content,
            "created_at": page.get("created_time", datetime.utcnow().isoformat())[:10],
            "author": page.get("created_by", {}).get("name", ""),
        }

    def _get_title(self, obj: dict) -> str:
        try:
            # 1. 데이터베이스 객체 자체의 제목 (obj["title"] 리스트)
            if "title" in obj and isinstance(obj["title"], list):
                titles = obj["title"]
                if titles:
                    return titles[0].get("plain_text", "Untitled")

            # 2. 페이지 객체의 속성 내 제목
            props = obj.get("properties", {})
            # 일반적인 제목 속성 키들
            for key in ("Name", "Title", "제목", "name", "title"):
                if key in props:
                    prop_data = props[key]
                    # 'title' 타입인 경우
                    if isinstance(prop_data, dict) and prop_data.get("type") == "title":
                        titles = prop_data.get("title", [])
                        if titles:
                            return titles[0].get("plain_text", "Untitled")

            # 3. title 타입 속성 자동 탐색 (속성명이 위와 다를 때)
            for prop in props.values():
                if isinstance(prop, dict) and prop.get("type") == "title":
                    titles = prop.get("title", [])
                    if titles:
                        return titles[0].get("plain_text", "Untitled")
        except Exception:
            pass
        return "Untitled"
