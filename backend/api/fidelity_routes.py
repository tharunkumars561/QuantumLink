"""REST API routes for quantum state fidelity verification."""

from __future__ import annotations

import math

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from api.teleportation_routes import NoiseConfigModel
from quantum.fidelity_verifier import analyze_teleportation_fidelity
from services.experiment_service import save_experiment

router = APIRouter(prefix="/api/fidelity", tags=["Fidelity Analyzer"])


class FidelityVerifyRequest(BaseModel):
    theta: float = Field(..., ge=0.0, le=math.pi + 1e-6)
    phi: float = Field(..., ge=0.0, le=2.0 * math.pi + 1e-6)
    shots: int = Field(default=1024, ge=1, le=16384)
    mode: str = Field(default="ideal", pattern="^(ideal|noisy)$")
    noise: NoiseConfigModel | None = None
    seed: int | None = Field(default=None, ge=0)
    save_experiment: bool = False
    experiment_name: str | None = Field(default=None, max_length=120)


@router.post("/verify")
def verify_fidelity(payload: FidelityVerifyRequest) -> dict:
    noise = payload.noise or NoiseConfigModel()
    try:
        result = analyze_teleportation_fidelity(
            theta=payload.theta,
            phi=payload.phi,
            shots=payload.shots,
            mode=payload.mode,
            depolarizing_1q=noise.depolarizing_1q,
            depolarizing_2q=noise.depolarizing_2q,
            readout_error=noise.readout_error,
            seed=payload.seed,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if payload.save_experiment:
        name = (
            payload.experiment_name.strip()
            if payload.experiment_name and payload.experiment_name.strip()
            else f"Fidelity Check ({payload.mode.title()}) — F={result['fidelity']:.4f}"
        )
        saved = save_experiment(
            name=name,
            experiment_type="fidelity",
            theta=payload.theta,
            phi=payload.phi,
            shots=payload.shots,
            mode=payload.mode,
            depolarizing_1q=0.0 if payload.mode == "ideal" else noise.depolarizing_1q,
            depolarizing_2q=0.0 if payload.mode == "ideal" else noise.depolarizing_2q,
            readout_error=0.0 if payload.mode == "ideal" else noise.readout_error,
            fidelity=result["fidelity"],
            success=result["verified"],
            num_trials=1,
            parameters={
                "theta": payload.theta,
                "phi": payload.phi,
                "shots": payload.shots,
                "mode": payload.mode,
                "noise": noise.model_dump(),
            },
            results={
                "fidelity": result["fidelity"],
                "trace_distance": result["trace_distance"],
                "bloch_distance": result["bloch_distance"],
                "purity_output": result["purity_output"],
                "status": result["status"],
                "method": result["method"],
            },
        )
        result["experiment_id"] = saved["id"]

    return result
