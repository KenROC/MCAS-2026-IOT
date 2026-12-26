from pathlib import Path
from secrets import choice, token_hex
from typing import Literal
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import os
from contextlib import asynccontextmanager
from fastapi import BackgroundTasks
import buzzer


@asynccontextmanager
async def lifespan(app):
    if os.getenv("BUZZER") == "1":
        buzzer.setup()
    try:
        yield
    finally:
        buzzer.close()


app = FastAPI(lifespan=lifespan)
beats = {"rock": "scissors", "paper": "rock", "scissors": "paper"}
score = [0, 0]
pending = None


class Move(BaseModel):
    round_id: str
    gesture: Literal["rock", "paper", "scissors"]


def result(player, cpu):
    if player == cpu:
        return "draw"
    return "win" if beats[player] == cpu else "loss"


@app.get("/api/health")
async def health():
    return {"hardware": "BOARD 8" if buzzer.gpio else "simulation", "score": score}


@app.post("/api/game/start")
async def start():
    global pending
    if max(score) >= 2:
        raise HTTPException(409, "Match finished")
    pending = (token_hex(12), choice(list(beats)))
    return {"round_id": pending[0]}


@app.post("/api/game/play")
async def play(move: Move, tasks: BackgroundTasks):
    global pending
    if not pending or move.round_id != pending[0]:
        raise HTTPException(409, "Round expired")
    cpu = pending[1]
    pending = None
    outcome = result(move.gesture, cpu)
    if outcome != "draw":
        score[0 if outcome == "win" else 1] += 1
    tasks.add_task(buzzer.play, outcome)
    return {"cpu": cpu, "result": outcome, "score": score}


@app.post("/api/game/reset")
async def reset():
    global pending
    pending = None
    score[:] = [0, 0]
    return {"score": score}


app.mount("/", StaticFiles(directory=Path(__file__).parent / "frontend", html=True))

if __name__ == "__main__":
    import sys
    import threading
    import webbrowser
    import uvicorn
    if "--open" in sys.argv:
        threading.Timer(1.5, webbrowser.open, args=["http://127.0.0.1:8000"]).start()
    uvicorn.run(app, host="127.0.0.1", port=8000)
