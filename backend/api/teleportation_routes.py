"""REST API routes for dynamic-circuit quantum teleportation."""

from __future__ import annotations

import math

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from quantum.teleport_circuit import run_all_four_bell_cases, run_teleportation
from services.experiment_service import save_experiment

router = APIRouter(prefix="/api/teleport", tags=["Teleportation Lab"])


class NoiseConfigModel(BaseModel):
    depolarizing_1q: float = Field(default=0.0, ge=0.0, le=0.75)
    depolarizing_2q: float = Field(default=0.0, ge=0.0, le=0.75)
    readout_error: float = Field(default=0.0, ge=0.0, le=0.5)


class TeleportRunRequest(BaseModel):
    theta: float = Field(..., ge=0.0, le=math.pi + 1e-6)
    phi: float = Field(..., ge=0.0, le=2.0 * math.pi + 1e-6)
    shots: int = Field(default=1024, ge=1, le=16384)
    mode: str = Field(default="ideal", pattern="^(ideal|noisy)$")
    noise: NoiseConfigModel | None = None
    seed: int | None = Field(default=None, ge=0)
    save_experiment: bool = False
    experiment_name: str | None = Field(default=None, max_length=120)
    notes: str = Field(default="", max_length=1000)


@router.post("/run")
def execute_teleportation(payload: TeleportRunRequest) -> dict:
    noise = payload.noise or NoiseConfigModel()
    try:
        result = run_teleportation(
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

    experiment_id: int | None = None
    if payload.save_experiment:
        name = (
            payload.experiment_name.strip()
            if payload.experiment_name and payload.experiment_name.strip()
            else f"Teleportation ({payload.mode.title()}) — θ={payload.theta:.2f}, φ={payload.phi:.2f}"
        )
        saved = save_experiment(
            name=name,
            experiment_type="teleportation",
            theta=payload.theta,
            phi=payload.phi,
            shots=payload.shots,
            mode=payload.mode,
            depolarizing_1q=result["noise_config"]["depolarizing_1q"],
            depolarizing_2q=result["noise_config"]["depolarizing_2q"],
            readout_error=result["noise_config"]["readout_error"],
            fidelity=result["fidelity"],
            success=result["verified"],
            num_trials=1,
            parameters={
                "theta": payload.theta,
                "phi": payload.phi,
                "shots": payload.shots,
                "mode": payload.mode,
                "noise": result["noise_config"],
            },
            results={
                "fidelity": result["fidelity"],
                "trace_distance": result["trace_distance"],
                "bloch_distance": result["bloch_distance"],
                "purity": result["output_state"]["purity"],
                "verification_status": result["verification_status"],
                "classical_counts": result["classical_counts"],
                "input_bloch": result["input_state"]["bloch"],
                "output_bloch": result["output_state"]["bloch"],
            },
            notes=payload.notes,
        )
        experiment_id = saved["id"]

    result["experiment_id"] = experiment_id
    return result


@router.get("/bell-cases")
def verify_bell_cases(theta: float = 1.0472, phi: float = 0.7854) -> dict:
    if not (0.0 <= theta <= math.pi + 1e-6) or not (0.0 <= phi <= 2.0 * math.pi + 1e-6):
        raise HTTPException(status_code=400, detail="Angles out of valid Bloch sphere range.")
    return {
        "theta": theta,
        "phi": phi,
        "cases": run_all_four_bell_cases(theta, phi),
    }
