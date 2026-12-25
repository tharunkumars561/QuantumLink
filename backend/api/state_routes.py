"""REST API routes for arbitrary single-qubit state generation."""

from __future__ import annotations

import math

import numpy as np
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from quantum.state_generator import (
    STATE_PRESETS,
    build_state_payload,
    generate_random_angles,
)

router = APIRouter(prefix="/api/state", tags=["State Generator"])


class StateGenerateRequest(BaseModel):
    theta: float = Field(..., ge=0.0, le=math.pi + 1e-6, description="Polar angle in [0, pi]")
    phi: float = Field(..., ge=0.0, le=2.0 * math.pi + 1e-6, description="Azimuthal angle in [0, 2*pi]")
    label: str | None = Field(default=None, max_length=64)


class RandomStateRequest(BaseModel):
    seed: int | None = Field(default=None, ge=0)


@router.get("/presets")
def get_presets() -> dict:
    return {
        "presets": [
            {"label": label, "theta": theta, "phi": phi}
            for label, (theta, phi) in STATE_PRESETS.items()
        ]
    }


@router.post("/generate")
def generate_state(payload: StateGenerateRequest) -> dict:
    try:
        return build_state_payload(payload.theta, payload.phi, label=payload.label)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/random")
def random_state(payload: RandomStateRequest | None = None) -> dict:
    rng = np.random.default_rng(payload.seed if payload and payload.seed is not None else None)
    theta, phi = generate_random_angles(rng)
    return build_state_payload(theta, phi)
