"""Tests for dynamic-circuit quantum teleportation, Bell branches, API, and SQLite DB."""

from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from database.db import init_db  # noqa: E402
from main import app  # noqa: E402
from quantum.state_generator import generate_random_angles  # noqa: E402
from quantum.teleport_circuit import (  # noqa: E402
    build_teleportation_circuit,
    run_all_four_bell_cases,
    run_teleportation,
)
from services.experiment_service import (  # noqa: E402
    delete_experiment,
    export_experiments_csv,
    get_dashboard_summary,
    get_experiment,
    list_experiments,
    save_experiment,
)


def test_circuit_uses_if_test() -> None:
    qc = build_teleportation_circuit(1.2, 0.8)
    op_names = [inst.operation.name for inst in qc.data]
    assert "if_else" in op_names
    assert op_names.count("if_else") == 2


@pytest.mark.parametrize(
    "theta,phi",
    [
        (0.0, 0.0),
        (math.pi, 0.0),
        (math.pi / 2.0, 0.0),
        (math.pi / 2.0, math.pi),
        (math.pi / 2.0, math.pi / 2.0),
        (1.13, 2.41),
        (2.35, 5.10),
    ],
)
def test_all_four_bell_correction_cases(theta: float, phi: float) -> None:
    cases = run_all_four_bell_cases(theta, phi)
    assert len(cases) == 4
    keys = {c["outcome_bits"] for c in cases}
    assert keys == {"00", "01", "10", "11"}
    for case in cases:
        assert case["verified"] is True
        assert abs(case["fidelity"] - 1.0) < 1e-9


def test_ideal_teleportation_repeated_random_states() -> None:
    rng = np.random.default_rng(123)
    for i in range(10):
        theta, phi = generate_random_angles(rng)
        res = run_teleportation(theta=theta, phi=phi, shots=256, mode="ideal", seed=100 + i)
        assert res["fidelity"] > 0.999999
        assert res["trace_distance"] < 1e-5
        assert res["verified"] is True
        assert sum(res["classical_counts"].values()) == 256


def test_noisy_teleportation_degrades_fidelity() -> None:
    ideal = run_teleportation(theta=1.2, phi=0.9, shots=256, mode="ideal", seed=11)
    noisy = run_teleportation(
        theta=1.2,
        phi=0.9,
        shots=256,
        mode="noisy",
        depolarizing_1q=0.04,
        depolarizing_2q=0.10,
        readout_error=0.05,
        seed=11,
    )
    assert noisy["fidelity"] < ideal["fidelity"]
    assert noisy["output_state"]["purity"] < 0.99


def test_database_crud_and_csv_export(tmp_path: Path) -> None:
    db_file = tmp_path / "test_ql.db"
    init_db(db_file)

    exp = save_experiment(
        name="Ideal Bell Test",
        experiment_type="teleportation",
        theta=1.0,
        phi=0.5,
        shots=512,
        mode="ideal",
        fidelity=0.99999,
        success=True,
        parameters={"theta": 1.0, "phi": 0.5},
        results={"fidelity": 0.99999},
        notes="pytest check",
        db_path=db_file,
    )
    assert exp["id"] > 0

    fetched = get_experiment(exp["id"], db_path=db_file)
    assert fetched is not None
    assert fetched["name"] == "Ideal Bell Test"

    all_rows = list_experiments(search="Bell", db_path=db_file)
    assert len(all_rows) == 1

    summary = get_dashboard_summary(db_path=db_file)
    assert summary["total_experiments"] == 1
    assert summary["successful_teleportations"] == 1

    csv_text = export_experiments_csv(db_path=db_file)
    assert "Ideal Bell Test" in csv_text
    assert "fidelity" in csv_text

    assert delete_experiment(exp["id"], db_path=db_file) is True
    assert get_experiment(exp["id"], db_path=db_file) is None


def test_teleport_and_health_api() -> None:
    client = TestClient(app)
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    res = client.post(
        "/api/teleport/run",
        json={
            "theta": math.pi / 2,
            "phi": math.pi / 2,
            "shots": 256,
            "mode": "ideal",
            "seed": 5,
            "save_experiment": False,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["fidelity"] > 0.9999
    assert data["verified"] is True
    assert len(data["bell_outcomes"]) == 4
