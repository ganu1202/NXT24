import time
import uuid
from pathlib import Path

import jwt

from app.config import settings

_private_key_cache: str | None = None


def _private_key() -> str:
    global _private_key_cache
    if _private_key_cache is None:
        _private_key_cache = Path(settings.jaas_private_key_path).read_text()
    return _private_key_cache


def generate_jaas_token(room_name: str, display_name: str) -> str:
    now = int(time.time())
    payload = {
        "aud": "jitsi",
        "iss": "chat",
        "sub": settings.jaas_app_id,
        "room": room_name,
        "exp": now + 2 * 60 * 60,
        "nbf": now - 10,
        "context": {
            "user": {
                "id": str(uuid.uuid4()),
                "name": display_name,
                "moderator": "true",
            },
            "features": {
                "livestreaming": "false",
                "recording": "false",
                "transcription": "false",
                "outbound-call": "false",
            },
        },
    }
    headers = {"kid": settings.jaas_api_key_id, "typ": "JWT", "alg": "RS256"}
    return jwt.encode(payload, _private_key(), algorithm="RS256", headers=headers)
