from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import clientlog, game, games, meetings, summary

app = FastAPI(title="AI Meeting Platform API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(meetings.router)
app.include_router(summary.router)
app.include_router(game.router)
app.include_router(games.router)
app.include_router(clientlog.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
