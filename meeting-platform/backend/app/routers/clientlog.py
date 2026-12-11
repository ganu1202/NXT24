import logging
from typing import Any

from fastapi import APIRouter

router = APIRouter(prefix="/api/client-log", tags=["client-log"])

logger = logging.getLogger("client")
_handler = logging.FileHandler("/tmp/client-events.log")
_handler.setFormatter(logging.Formatter("%(asctime)s %(message)s"))
logger.addHandler(_handler)
logger.setLevel(logging.INFO)


@router.post("")
def log_event(payload: dict[str, Any]):
    logger.info(
        "code=%s source=%s event=%s data=%s",
        payload.get("code"),
        payload.get("source"),
        payload.get("event"),
        payload.get("data"),
    )
    return {"ok": True}
