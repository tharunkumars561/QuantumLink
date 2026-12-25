"""REST API routes for quantum noise simulation and reliability benchmarking."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from quantum.noise_benchmark import run_reliability_benchmark
from services.experiment_service import save_experiment

router = APIRouter(prefix="/api/noise", tags=["Reliability Analyzer"])


class NoiseAnalysisRequest(BaseModel):
    num_random_states: int = Field(default=8, ge=2, le=30)
    shots: int = Field(default=256, ge=32, le=4096)
    depolarizing_1q: float = Field(default=0.02, ge=0.0, le=0.75)
    depolarizing_2q: float = Field(default=0.05, ge=0.0, le=0.75)
    readout_error: float = Field(default=0.02, ge=0.0, le=0.5)
    sweep_steps: int = Field(default=6, ge=3, le=12)
    max_sweep_noise: float = Field(default=0.25, ge=0.05, le=0.5)
    seed: int | None = Field(default=None, ge=0)
    save_experiment: bool = False
    experiment_name: str | None = Field(default=None, max_length=120)


@router.post("/analyze")
def analyze_reliability(payload: NoiseAnalysisRequest) -> dict:
    try:
        result = run_reliability_benchmark(
            num_random_states=payload.num_random_states,
            shots=payload.shots,
            depolarizing_1q=payload.depolarizing_1q,
            depolarizing_2q=payload.depolarizing_2q,
            readout_error=payload.readout_error,
            sweep_steps=payload.sweep_steps,
            max_sweep_noise=payload.max_sweep_noise,
            seed=payload.seed,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    experiment_id: int | None = None
    if payload.save_experiment:
        noisy_avg = result["noisy_summary"]["average_fidelity"]
        name = (
            payload.experiment_name.strip()
            if payload.experiment_name and payload.experiment_name.strip()
            else f"Reliability Benchmark ({payload.num_random_states} states, F̄={noisy_avg:.3f})"
        )
        saved = save_experiment(
            name=name,
            experiment_type="reliability",
            theta=None,
            phi=None,
            shots=payload.shots,
            mode="noisy",
            depolarizing_1q=payload.depolarizing_1q,
            depolarizing_2q=payload.depolarizing_2q,
            readout_error=payload.readout_error,
            fidelity=noisy_avg,
            success=result["noisy_summary"]["above_classical_limit"],
            num_trials=payload.num_random_states,
            parameters=payload.model_dump(exclude={"save_experiment", "experiment_name"}),
            results={
                "ideal_summary": result["ideal_summary"],
                "noisy_summary": result["noisy_summary"],
                "classical_limit": result["classical_limit"],
                "sweep": result["sweep"],
            },
        )
        experiment_id = saved["id"]

    result["experiment_id"] = experiment_id
    return result
