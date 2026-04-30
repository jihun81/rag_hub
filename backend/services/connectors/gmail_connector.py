import base64
import json
from datetime import datetime
from email import message_from_bytes


class GmailConnector:
    """
    Gmail API 커넥터 (OAuth2)
    참고: .claude/skills/roadmap.md Step 1
    """

    def __init__(self, credentials_json: str):
        self.credentials_json = credentials_json
        self._service = None

    def _get_client_config(self):
        try:
            creds_data = json.loads(self.credentials_json)
            # credentials 키 내부에 있거나 최상위에 있는 경우 모두 대응
            config = creds_data.get("credentials", creds_data)
            return {
                "web": {
                    "client_id": config.get("client_id"),
                    "client_secret": config.get("client_secret"),
                    "auth_uri": "https://accounts.google.com/o/oauth2/auth",
                    "token_uri": "https://oauth2.googleapis.com/token",
                    "redirect_uris": [config.get("redirect_uri", "http://localhost:3000/api/auth/google/callback")]
                }
            }
        except Exception:
            return {}

    def get_auth_url(self) -> str:
        """사용자 승인을 위한 Google Auth URL 생성"""
        from google_auth_oauthlib.flow import Flow
        config = self._get_client_config()
        flow = Flow.from_client_config(
            config,
            scopes=["https://www.googleapis.com/auth/gmail.readonly"]
        )
        flow.redirect_uri = config["web"]["redirect_uris"][0]
        auth_url, _ = flow.authorization_url(prompt='consent', access_type='offline')
        return auth_url

    def exchange_code(self, code: str) -> dict:
        """임시 코드를 Access/Refresh 토큰으로 교환"""
        from google_auth_oauthlib.flow import Flow
        config = self._get_client_config()
        flow = Flow.from_client_config(config, scopes=["https://www.googleapis.com/auth/gmail.readonly"])
        flow.redirect_uri = config["web"]["redirect_uris"][0]
        flow.fetch_token(code=code)
        
        creds = flow.credentials
        return {
            "access_token": creds.token,
            "refresh_token": creds.refresh_token,
            "token_uri": creds.token_uri,
            "client_id": creds.client_id,
            "client_secret": creds.client_secret
        }

    def _get_service(self):
        if self._service is None:
            try:
                from google.oauth2.credentials import Credentials
                from googleapiclient.discovery import build

                creds_data = json.loads(self.credentials_json)
                # tokens are stored alongside client info in the same JSON after exchange
                creds = Credentials(
                    token=creds_data.get("access_token"),
                    refresh_token=creds_data.get("refresh_token"),
                    token_uri=creds_data.get("token_uri", "https://oauth2.googleapis.com/token"),
                    client_id=creds_data.get("client_id"),
                    client_secret=creds_data.get("client_secret")
                )
                self._service = build("gmail", "v1", credentials=creds)
            except ImportError:
                raise RuntimeError("google-api-python-client, google-auth-oauthlib 패키지가 필요합니다.")
        return self._service

    def test_connection(self) -> bool:
        try:
            self._get_service().users().getProfile(userId="me").execute()
            return True
        except Exception:
            return False

    def sync_emails(self, query: str = "", max_results: int = 50) -> list[dict]:
        """이메일 목록 수집 + 파싱"""
        service = self._get_service()
        resp = service.users().messages().list(
            userId="me",
            q=query,
            maxResults=max_results
        ).execute()

        messages = resp.get("messages", [])
        documents = []
        for msg_ref in messages:
            try:
                detail = service.users().messages().get(
                    userId="me", id=msg_ref["id"], format="full"
                ).execute()
                doc = self._email_to_document(detail)
                if doc:
                    documents.append(doc)
            except Exception:
                continue
        return documents

    def _email_to_document(self, msg: dict) -> dict | None:
        headers = {h["name"]: h["value"] for h in msg.get("payload", {}).get("headers", [])}
        subject = headers.get("Subject", "제목 없음")
        from_addr = headers.get("From", "")
        date_ms = int(msg.get("internalDate", 0))
        date_str = datetime.fromtimestamp(date_ms / 1000).strftime("%Y-%m-%d") if date_ms else ""

        body = self._extract_body(msg.get("payload", {}))
        if not body.strip():
            return None

        return {
            "source_id":   msg["id"],
            "title":       subject,
            "source_type": "gmail",
            "content":     body,
            "created_at":  date_str,
            "author":      from_addr,
        }

    def list_messages(self, query: str = "", max_results: int = 20) -> list[dict]:
        """메시지 목록 (메타데이터만, 빠른 조회)"""
        service = self._get_service()
        resp = service.users().messages().list(
            userId="me", q=query, maxResults=max_results
        ).execute()
        items = []
        for msg_ref in resp.get("messages", []):
            try:
                detail = service.users().messages().get(
                    userId="me",
                    id=msg_ref["id"],
                    format="metadata",
                    metadataHeaders=["Subject", "From", "Date"],
                ).execute()
                headers = {
                    h["name"]: h["value"]
                    for h in detail.get("payload", {}).get("headers", [])
                }
                items.append({
                    "id": msg_ref["id"],
                    "subject": headers.get("Subject", "제목 없음"),
                    "from": headers.get("From", ""),
                    "date": headers.get("Date", ""),
                    "snippet": detail.get("snippet", ""),
                })
            except Exception:
                continue
        return items

    def get_message_detail(self, msg_id: str) -> dict:
        """메시지 전체 내용"""
        service = self._get_service()
        detail = service.users().messages().get(
            userId="me", id=msg_id, format="full"
        ).execute()
        headers = {
            h["name"]: h["value"]
            for h in detail.get("payload", {}).get("headers", [])
        }
        body = self._extract_body(detail.get("payload", {}))
        date_ms = int(detail.get("internalDate", 0))
        date_str = (
            datetime.fromtimestamp(date_ms / 1000).strftime("%Y-%m-%d")
            if date_ms else ""
        )
        return {
            "id": msg_id,
            "subject": headers.get("Subject", "제목 없음"),
            "from": headers.get("From", ""),
            "date": date_str,
            "snippet": detail.get("snippet", ""),
            "content": body,
        }

    def _extract_body(self, payload: dict) -> str:
        mime_type = payload.get("mimeType", "")

        if mime_type == "text/plain":
            data = payload.get("body", {}).get("data", "")
            if data:
                return base64.urlsafe_b64decode(data + "==").decode("utf-8", errors="ignore")

        parts = payload.get("parts", [])
        for part in parts:
            text = self._extract_body(part)
            if text:
                return text
        return ""
