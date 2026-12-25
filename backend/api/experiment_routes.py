"""REST API routes for experiment persistence, dashboard summary, and CSV export."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel, Field

from services.experiment_service import (
    delete_experiment,
    export_experiments_csv,
    get_dashboard_summary,
    get_experiment,
    list_experiments,
    save_experiment,
)

router = APIRouter(prefix="/api/experiments", tags=["Experiments"])


class SaveExperimentRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    experiment_type: str = Field(default="teleportation", pattern="^(teleportation|fidelity|reliability|state)$")
    theta: float | None = None
    phi: float | None = None
    shots: int = Field(default=1024, ge=1, le=16384)
    mode: str = Field(default="ideal", pattern="^(ideal|noisy)$")
    depolarizing_1q: float = Field(default=0.0, ge=0.0, le=0.75)
    depolarizing_2q: float = Field(default=0.0, ge=0.0, le=0.75)
    readout_error: float = Field(default=0.0, ge=0.0, le=0.5)
    fidelity: float | None = Field(default=None, ge=0.0, le=1.0)
    success: bool = False
    num_trials: int = Field(default=1, ge=1, le=1000)
    parameters: dict = Field(default_factory=dict)
    results: dict = Field(default_factory=dict)
    notes: str = Field(default="", max_length=1000)


@router.get("/summary")
def summary() -> dict:
    return get_dashboard_summary()


@router.get("/export/csv")
def export_csv(
    search: str | None = Query(default=None),
    experiment_type: str | None = Query(default=None),
    mode: str | None = Query(default=None),
) -> Response:
    csv_text = export_experiments_csv(
        search=search,
        experiment_type=experiment_type,
        mode=mode,
    )
    return Response(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="quantumlink_experiments.csv"'
        },
    )


@router.get("")
def get_all(
    search: str | None = Query(default=None),
    experiment_type: str | None = Query(default=None),
    mode: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=1000),
) -> dict:
    exps = list_experiments(
        search=search,
        experiment_type=experiment_type,
        mode=mode,
        limit=limit,
    )
    return {"experiments": exps, "total": len(exps)}


@router.get("/{experiment_id}")
def get_one(experiment_id: int) -> dict:
    exp = get_experiment(experiment_id)
    if exp is None:
        raise HTTPException(status_code=404, detail=f"Experiment {experiment_id} not found.")
    return exp


@router.post("", status_code=201)
def create(payload: SaveExperimentRequest) -> dict:
    return save_experiment(**payload.model_dump())


@router.delete("/{experiment_id}")
def remove(experiment_id: int) -> dict:
    deleted = delete_experiment(experiment_id)
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Experiment {experiment_id} not found.")
    return {"deleted": True, "id": experiment_id}
