"""FastAPI entry point for QuantumLink backend."""

from __future__ import annotations

from contextlib import asynccontextmanager

import qiskit
import qiskit_aer
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.experiment_routes import router as experiment_router
from api.fidelity_routes import router as fidelity_router
from api.noise_routes import router as noise_router
from api.state_routes import router as state_router
from api.teleportation_routes import router as teleportation_router
from database.db import init_db


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="QuantumLink API",
    description="Interactive Quantum Teleportation and Communication Reliability Analysis Platform Using Dynamic Circuits",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(state_router)
app.include_router(teleportation_router)
app.include_router(fidelity_router)
app.include_router(noise_router)
app.include_router(experiment_router)


@app.get("/api/health", tags=["Health"])
def health_check() -> dict:
    return {
        "status": "ok",
        "service": "QuantumLink API",
        "qiskit_version": qiskit.__version__,
        "aer_version": qiskit_aer.__version__,
    }
