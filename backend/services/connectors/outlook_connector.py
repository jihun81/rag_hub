import json
import requests
from datetime import datetime
from urllib.parse import urlencode


GRAPH_API_BASE = "https://graph.microsoft.com/v1.0"
AUTH_BASE = "https://login.microsoftonline.com/common/oauth2/v2.0"
SCOPES = "Mail.Read offline_access User.Read"


class OutlookConnector:
    """
    Microsoft Outlook 커넥터 (Microsoft Graph API + OAuth2)
    Azure AD 앱 등록 필요: Client ID, Client Secret, Redirect URI
    """

    def __init__(self, credentials_json: str):
        self.creds = json.loads(credentials_json) if isinstance(credentials_json, str) else credentials_json

    # ─── OAuth2 ───────────────────────────────────────────────────────────────

    def get_auth_url(self) -> str:
        """Microsoft 로그인 동의 URL 생성"""
        params = {
            "client_id": self.creds.get("client_id"),
            "response_type": "code",
            "redirect_uri": self.creds.get("redirect_uri"),
            "scope": SCOPES,
            "response_mode": "query",
            "prompt": "select_account",
        }
        return f"{AUTH_BASE}/authorize?{urlencode(params)}"

    def exchange_code(self, code: str) -> dict:
        """임시 코드를 Access/Refresh 토큰으로 교환"""
        data = {
            "client_id": self.creds.get("client_id"),
            "client_secret": self.creds.get("client_secret"),
            "code": code,
            "redirect_uri": self.creds.get("redirect_uri"),
            "grant_type": "authorization_code",
        }
        resp = requests.post(f"{AUTH_BASE}/token", data=data, timeout=15)
        resp.raise_for_status()
        tokens = resp.json()
        return {
            "access_token": tokens.get("access_token"),
            "refresh_token": tokens.get("refresh_token"),
        }

    def _refresh_access_token(self) -> str:
        """Refresh 토큰으로 새 Access 토큰 발급"""
        data = {
            "client_id": self.creds.get("client_id"),
            "client_secret": self.creds.get("client_secret"),
            "refresh_token": self.creds.get("refresh_token"),
            "grant_type": "refresh_token",
        }
        resp = requests.post(f"{AUTH_BASE}/token", data=data, timeout=15)
        resp.raise_for_status()
        return resp.json().get("access_token", "")

    def _headers(self) -> dict:
        token = self.creds.get("access_token", "")
        return {"Authorization": f"Bearer {token}", "Accept": "application/json"}

    def _get(self, url: str, params: dict | None = None) -> dict:
        resp = requests.get(url, headers=self._headers(), params=params, timeout=15)
        if resp.status_code == 401:
            # 토큰 만료 → 갱신 재시도
            new_token = self._refresh_access_token()
            self.creds["access_token"] = new_token
            resp = requests.get(url, headers=self._headers(), params=params, timeout=15)
        resp.raise_for_status()
        return resp.json()

    # ─── 연결 확인 ─────────────────────────────────────────────────────────────

    def test_connection(self) -> bool:
        try:
            self._get(f"{GRAPH_API_BASE}/me")
            return True
        except Exception:
            return False

    # ─── 메일 목록 ─────────────────────────────────────────────────────────────

    def list_messages(self, search: str = "", max_results: int = 20) -> list[dict]:
        """메일 목록 조회 (메타데이터만)"""
        params: dict = {
            "$top": max_results,
            "$select": "id,subject,from,receivedDateTime,bodyPreview",
            "$orderby": "receivedDateTime desc",
        }
        if search:
            params["$search"] = f'"{search}"'

        data = self._get(f"{GRAPH_API_BASE}/me/messages", params=params)
        items = []
        for msg in data.get("value", []):
            from_addr = msg.get("from", {}).get("emailAddress", {})
            items.append({
                "id": msg["id"],
                "subject": msg.get("subject") or "제목 없음",
                "from": f"{from_addr.get('name', '')} <{from_addr.get('address', '')}>".strip(" <>"),
                "date": msg.get("receivedDateTime", ""),
                "snippet": msg.get("bodyPreview", ""),
            })
        return items

    def get_message_detail(self, msg_id: str) -> dict:
        """메일 상세 (본문 포함)"""
        msg = self._get(
            f"{GRAPH_API_BASE}/me/messages/{msg_id}",
            params={"$select": "id,subject,from,receivedDateTime,body,bodyPreview"}
        )
        from_addr = msg.get("from", {}).get("emailAddress", {})
        body_obj = msg.get("body", {})
        # HTML 본문인 경우 plain text로 간이 변환
        content = body_obj.get("content", "")
        if body_obj.get("contentType", "").lower() == "html":
            content = _strip_html(content)

        return {
            "id": msg["id"],
            "subject": msg.get("subject") or "제목 없음",
            "from": f"{from_addr.get('name', '')} <{from_addr.get('address', '')}>".strip(" <>"),
            "date": msg.get("receivedDateTime", ""),
            "snippet": msg.get("bodyPreview", ""),
            "content": content,
        }

    def get_message_as_document(self, msg_id: str) -> dict:
        """RAG 파이프라인용 문서 형태로 반환"""
        detail = self.get_message_detail(msg_id)
        return {
            "source_id": detail["id"],
            "title": detail["subject"],
            "source_type": "outlook",
            "content": f"제목: {detail['subject']}\n보낸 사람: {detail['from']}\n날짜: {detail['date']}\n\n{detail['content']}",
            "created_at": detail["date"][:10] if detail["date"] else "",
            "author": detail["from"],
        }


def _strip_html(html: str) -> str:
    """간단한 HTML 태그 제거"""
    import re
    text = re.sub(r"<[^>]+>", " ", html)
    text = re.sub(r"&nbsp;", " ", text)
    text = re.sub(r"&[a-z]+;", "", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()
