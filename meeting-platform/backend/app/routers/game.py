import asyncio
import random
import time
import uuid
from dataclasses import dataclass, field

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app import models
from app.database import SessionLocal

router = APIRouter()

WORDS = [
    "guitar", "elephant", "pizza", "rainbow", "castle", "bicycle", "volcano",
    "sandwich", "robot", "dinosaur", "umbrella", "spaceship", "penguin",
    "waterfall", "dragon", "camera", "jellyfish", "mountain", "butterfly",
    "lighthouse", "cactus", "balloon", "tornado", "pirate", "snowman",
]

ROUND_SECONDS = 70
ROUNDS_PER_PLAYER = 2


@dataclass
class Player:
    id: str
    name: str
    websocket: WebSocket
    score: int = 0


@dataclass
class GameRoom:
    players: dict[str, Player] = field(default_factory=dict)
    order: list[str] = field(default_factory=list)
    drawer_index: int = -1
    current_word: str | None = None
    round_active: bool = False
    round_token: int = 0
    guessed: set[str] = field(default_factory=set)
    rounds_played: int = 0
    timer_task: asyncio.Task | None = None
    round_started_at: float = 0.0


rooms: dict[str, GameRoom] = {}


def _sync_game_session(code: str, player_count: int, status: str) -> None:
    db = SessionLocal()
    try:
        session = db.query(models.GameSession).filter(models.GameSession.meeting_code == code).first()
        if player_count <= 0:
            if session:
                session.status = "ended"
                session.player_count = 0
                db.commit()
            return
        if session is None:
            meeting = db.query(models.Meeting).filter(models.Meeting.code == code).first()
            session = models.GameSession(
                meeting_code=code,
                meeting_title=meeting.title if meeting else code,
                player_count=player_count,
                status=status,
            )
            db.add(session)
        else:
            session.player_count = player_count
            session.status = status
        db.commit()
    finally:
        db.close()


def _get_room(code: str) -> GameRoom:
    if code not in rooms:
        rooms[code] = GameRoom()
    return rooms[code]


async def _broadcast(room: GameRoom, message: dict, exclude: str | None = None):
    for player_id, player in list(room.players.items()):
        if player_id == exclude:
            continue
        try:
            await player.websocket.send_json(message)
        except Exception:
            pass


def _player_list(room: GameRoom) -> list[dict]:
    drawer_id = room.order[room.drawer_index] if room.round_active and room.order else None
    return [
        {"id": p.id, "name": p.name, "score": p.score, "is_drawer": p.id == drawer_id}
        for p in room.players.values()
    ]


async def _send_player_list(room: GameRoom):
    await _broadcast(room, {"type": "players", "players": _player_list(room)})


async def _end_round(room: GameRoom, code: str, token: int, revealed: bool):
    if token != room.round_token or not room.round_active:
        return
    room.round_active = False
    word = room.current_word
    room.current_word = None
    await _broadcast(room, {"type": "round_end", "word": word, "revealed": revealed})
    await asyncio.sleep(3)
    await _start_round(room, code)


async def _round_timer(room: GameRoom, code: str, token: int):
    await asyncio.sleep(ROUND_SECONDS)
    await _end_round(room, code, token, revealed=False)


async def _end_game(room: GameRoom, code: str, ended_by: str):
    room.round_active = False
    room.current_word = None
    room.rounds_played = 0
    room.drawer_index = -1
    room.guessed = set()
    if room.timer_task:
        room.timer_task.cancel()
        room.timer_task = None
    _sync_game_session(code, len(room.players), "waiting")
    await _broadcast(room, {"type": "game_ended", "by": ended_by})
    await _send_player_list(room)


async def _start_round(room: GameRoom, code: str):
    if len(room.order) < 1:
        room.round_active = False
        await _broadcast(room, {"type": "waiting", "reason": "need_more_players"})
        return

    if room.rounds_played >= ROUNDS_PER_PLAYER * len(room.order):
        scores = sorted(
            ({"name": p.name, "score": p.score} for p in room.players.values()),
            key=lambda s: -s["score"],
        )
        await _broadcast(room, {"type": "game_over", "scores": scores})
        room.rounds_played = 0
        room.drawer_index = -1
        return

    room.drawer_index = (room.drawer_index + 1) % len(room.order)
    drawer_id = room.order[room.drawer_index]
    if drawer_id not in room.players:
        # drawer left meanwhile; try the next one
        room.order.remove(drawer_id)
        return await _start_round(room, code)

    room.current_word = random.choice(WORDS)
    room.round_active = True
    room.round_token += 1
    room.round_started_at = time.time()
    room.guessed = set()
    room.rounds_played += 1
    _sync_game_session(code, len(room.players), "playing")

    drawer = room.players[drawer_id]
    await drawer.websocket.send_json(
        {"type": "round_start", "is_drawer": True, "word": room.current_word, "duration": ROUND_SECONDS}
    )
    await _broadcast(
        room,
        {
            "type": "round_start",
            "is_drawer": False,
            "drawer_name": drawer.name,
            "word_length": len(room.current_word),
            "duration": ROUND_SECONDS,
        },
        exclude=drawer_id,
    )
    await _send_player_list(room)

    if room.timer_task:
        room.timer_task.cancel()
    room.timer_task = asyncio.create_task(_round_timer(room, code, room.round_token))


async def _drop_player(room: GameRoom, player_id: str) -> None:
    room.players.pop(player_id, None)
    if player_id in room.order:
        idx = room.order.index(player_id)
        room.order.remove(player_id)
        if idx <= room.drawer_index and room.drawer_index > 0:
            room.drawer_index -= 1


@router.websocket("/ws/game/{code}")
async def game_socket(websocket: WebSocket, code: str, name: str = "Guest"):
    await websocket.accept()
    room = _get_room(code)
    player_id = str(uuid.uuid4())
    clean_name = name or "Guest"

    # A page reload/reconnect opens a new socket before the old one is
    # reaped; drop any stale connection already using this display name
    # so the lobby doesn't show the same person listed multiple times.
    for existing_id, existing in list(room.players.items()):
        if existing.name == clean_name:
            try:
                await existing.websocket.close()
            except Exception:
                pass
            await _drop_player(room, existing_id)

    player = Player(id=player_id, name=clean_name, websocket=websocket)
    room.players[player_id] = player
    room.order.append(player_id)
    _sync_game_session(code, len(room.players), "playing" if room.round_active else "waiting")

    await websocket.send_json({"type": "players", "players": _player_list(room)})

    # Joining mid-round: bring the newcomer up to speed on the round already
    # in progress instead of leaving their UI stuck on the lobby screen.
    if room.round_active and room.current_word and room.order:
        drawer_id = room.order[room.drawer_index]
        drawer = room.players.get(drawer_id)
        if drawer:
            remaining = max(1, int(ROUND_SECONDS - (time.time() - room.round_started_at)))
            await websocket.send_json(
                {
                    "type": "round_start",
                    "is_drawer": False,
                    "drawer_name": drawer.name,
                    "word_length": len(room.current_word),
                    "duration": remaining,
                }
            )
    await _send_player_list(room)

    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")

            if msg_type == "start_game" and not room.round_active:
                await _start_round(room, code)

            elif msg_type == "end_game":
                await _end_game(room, code, player.name)

            elif msg_type == "draw":
                drawer_id = room.order[room.drawer_index] if room.round_active and room.order else None
                if room.round_active and player_id == drawer_id:
                    await _broadcast(room, {"type": "draw", "data": data.get("data")}, exclude=player_id)

            elif msg_type == "guess":
                drawer_id = room.order[room.drawer_index] if room.round_active and room.order else None
                text = (data.get("text") or "").strip()
                if not text:
                    continue
                if not room.round_active or player_id == drawer_id or player_id in room.guessed:
                    await _broadcast(room, {"type": "chat", "name": player.name, "text": text})
                    continue

                if text.lower() == (room.current_word or "").lower():
                    room.guessed.add(player_id)
                    time_bonus = 10
                    player.score += time_bonus
                    if drawer_id and drawer_id in room.players:
                        room.players[drawer_id].score += 5
                    await _broadcast(room, {"type": "correct", "name": player.name})
                    await _send_player_list(room)

                    non_drawer_count = len(room.order) - 1
                    if len(room.guessed) >= non_drawer_count:
                        await _end_round(room, code, room.round_token, revealed=True)
                else:
                    await _broadcast(room, {"type": "chat", "name": player.name, "text": text})

    except WebSocketDisconnect:
        pass
    finally:
        room.players.pop(player_id, None)
        if player_id in room.order:
            was_drawer = room.round_active and room.order and room.order[room.drawer_index] == player_id
            idx = room.order.index(player_id)
            room.order.remove(player_id)
            if idx <= room.drawer_index and room.drawer_index > 0:
                room.drawer_index -= 1
            await _broadcast(room, {"type": "player_left", "name": player.name})
            if was_drawer and room.timer_task:
                room.timer_task.cancel()
                await _end_round(room, code, room.round_token, revealed=True)
            elif len(room.order) < 2 and room.round_active:
                room.timer_task and room.timer_task.cancel()
                await _end_round(room, code, room.round_token, revealed=True)
        _sync_game_session(code, len(room.players), "playing" if room.round_active else "waiting")
        await _send_player_list(room)
