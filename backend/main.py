from __future__ import annotations

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.database import init_sqlite_db
from backend.routes.api import router as api_router


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_sqlite_db()
    yield


app = FastAPI(
    title="ExpenseIQ API",
    description="Personal Expense Tracker & Budget Dashboard API (Oracle Production / SQLite Dev Adapter)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
