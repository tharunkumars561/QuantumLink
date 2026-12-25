"""Service layer for persisting, querying, summarizing, and exporting QuantumLink experiments."""

from __future__ import annotations

import io
import json
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd

from database.db import get_connection


def _row_to_dict(row: Any) -> dict[str, Any]:
    return {
        "id": int(row["id"]),
        "name": row["name"],
        "experiment_type": row["experiment_type"],
        "created_at": row["created_at"],
        "theta": row["theta"],
        "phi": row["phi"],
        "shots": int(row["shots"]),
        "mode": row["mode"],
        "depolarizing_1q": float(row["depolarizing_1q"]),
        "depolarizing_2q": float(row["depolarizing_2q"]),
        "readout_error": float(row["readout_error"]),
        "fidelity": row["fidelity"],
        "success": bool(row["success"]),
        "num_trials": int(row["num_trials"]),
        "parameters": json.loads(row["parameters_json"]) if row["parameters_json"] else {},
        "results": json.loads(row["results_json"]) if row["results_json"] else {},
        "notes": row["notes"] or "",
    }


def save_experiment(
    *,
    name: str,
    experiment_type: str = "teleportation",
    theta: float | None = None,
    phi: float | None = None,
    shots: int = 1024,
    mode: str = "ideal",
    depolarizing_1q: float = 0.0,
    depolarizing_2q: float = 0.0,
    readout_error: float = 0.0,
    fidelity: float | None = None,
    success: bool = False,
    num_trials: int = 1,
    parameters: dict[str, Any] | None = None,
    results: dict[str, Any] | None = None,
    notes: str = "",
    db_path: Path | None = None,
) -> dict[str, Any]:
    created_at = datetime.now(timezone.utc).isoformat()
    with get_connection(db_path) as conn:
        cur = conn.execute(
            """
            INSERT INTO experiments (
                name, experiment_type, created_at, theta, phi, shots, mode,
                depolarizing_1q, depolarizing_2q, readout_error, fidelity,
                success, num_trials, parameters_json, results_json, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                name.strip() or f"{experiment_type.title()} Experiment",
                experiment_type,
                created_at,
                theta,
                phi,
                int(shots),
                mode,
                float(depolarizing_1q),
                float(depolarizing_2q),
                float(readout_error),
                float(fidelity) if fidelity is not None else None,
                1 if success else 0,
                int(num_trials),
                json.dumps(parameters or {}),
                json.dumps(results or {}),
                notes or "",
            ),
        )
        new_id = cur.lastrowid
        row = conn.execute("SELECT * FROM experiments WHERE id = ?", (new_id,)).fetchone()
    return _row_to_dict(row)


def list_experiments(
    *,
    search: str | None = None,
    experiment_type: str | None = None,
    mode: str | None = None,
    limit: int = 200,
    db_path: Path | None = None,
) -> list[dict[str, Any]]:
    clauses: list[str] = []
    params: list[Any] = []

    if search and search.strip():
        like = f"%{search.strip()}%"
        clauses.append("(name LIKE ? OR notes LIKE ? OR experiment_type LIKE ?)")
        params.extend([like, like, like])

    if experiment_type and experiment_type != "all":
        clauses.append("experiment_type = ?")
        params.append(experiment_type)

    if mode and mode != "all":
        clauses.append("mode = ?")
        params.append(mode)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    sql = f"SELECT * FROM experiments {where_sql} ORDER BY created_at DESC, id DESC LIMIT ?"
    params.append(int(limit))

    with get_connection(db_path) as conn:
        rows = conn.execute(sql, params).fetchall()
    return [_row_to_dict(r) for r in rows]


def get_experiment(experiment_id: int, db_path: Path | None = None) -> dict[str, Any] | None:
    with get_connection(db_path) as conn:
        row = conn.execute("SELECT * FROM experiments WHERE id = ?", (experiment_id,)).fetchone()
    return _row_to_dict(row) if row is not None else None


def delete_experiment(experiment_id: int, db_path: Path | None = None) -> bool:
    with get_connection(db_path) as conn:
        cur = conn.execute("DELETE FROM experiments WHERE id = ?", (experiment_id,))
        return cur.rowcount > 0


def get_dashboard_summary(db_path: Path | None = None) -> dict[str, Any]:
    with get_connection(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM experiments ORDER BY created_at DESC, id DESC"
        ).fetchall()

    experiments = [_row_to_dict(r) for r in rows]
    total = len(experiments)
    fid_values = [e["fidelity"] for e in experiments if e["fidelity"] is not None]
    avg_fidelity = float(sum(fid_values) / len(fid_values)) if fid_values else None
    successful = sum(1 for e in experiments if e["success"])
    ideal_count = sum(1 for e in experiments if e["mode"] == "ideal")
    noisy_count = sum(1 for e in experiments if e["mode"] == "noisy")

    # Group by date for activity chart
    by_date: dict[str, dict[str, Any]] = defaultdict(lambda: {"count": 0, "fids": []})
    for exp in reversed(experiments):
        day = str(exp["created_at"])[:10]
        by_date[day]["count"] += 1
        if exp["fidelity"] is not None:
            by_date[day]["fids"].append(float(exp["fidelity"]))

    activity_series = [
        {
            "date": day,
            "count": info["count"],
            "avg_fidelity": float(sum(info["fids"]) / len(info["fids"])) if info["fids"] else None,
        }
        for day, info in sorted(by_date.items())
    ]

    return {
        "total_experiments": total,
        "average_fidelity": avg_fidelity,
        "successful_teleportations": successful,
        "ideal_experiments": ideal_count,
        "noisy_experiments": noisy_count,
        "recent_experiments": experiments[:6],
        "activity_series": activity_series,
    }


def export_experiments_csv(
    *,
    search: str | None = None,
    experiment_type: str | None = None,
    mode: str | None = None,
    db_path: Path | None = None,
) -> str:
    """Export filtered experiment records to CSV using pandas."""
    records = list_experiments(
        search=search,
        experiment_type=experiment_type,
        mode=mode,
        limit=5000,
        db_path=db_path,
    )
    rows = [
        {
            "id": r["id"],
            "name": r["name"],
            "experiment_type": r["experiment_type"],
            "created_at": r["created_at"],
            "mode": r["mode"],
            "theta_rad": r["theta"],
            "phi_rad": r["phi"],
            "shots": r["shots"],
            "num_trials": r["num_trials"],
            "depolarizing_1q": r["depolarizing_1q"],
            "depolarizing_2q": r["depolarizing_2q"],
            "readout_error": r["readout_error"],
            "fidelity": r["fidelity"],
            "success": r["success"],
            "notes": r["notes"],
        }
        for r in records
    ]
    df = pd.DataFrame(rows)
    if df.empty:
        df = pd.DataFrame(
            columns=[
                "id",
                "name",
                "experiment_type",
                "created_at",
                "mode",
                "theta_rad",
                "phi_rad",
                "shots",
                "num_trials",
                "depolarizing_1q",
                "depolarizing_2q",
                "readout_error",
                "fidelity",
                "success",
                "notes",
            ]
        )
    buf = io.StringIO()
    df.to_csv(buf, index=False)
    return buf.getvalue()
