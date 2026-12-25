"""Tests for single-qubit state generation and normalization."""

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

from main import app  # noqa: E402
from quantum.state_generator import (  # noqa: E402
    STATE_PRESETS,
    bloch_coordinates_from_statevector,
    build_state_payload,
    generate_random_angles,
    statevector_from_angles,
)


@pytest.mark.parametrize("label,angles", list(STATE_PRESETS.items()))
def test_canonical_presets_normalized(label: str, angles: tuple[float, float]) -> None:
    theta, phi = angles
    payload = build_state_payload(theta, phi)
    assert payload["is_normalized"] is True
    assert abs(payload["norm_squared"] - 1.0) < 1e-10
    assert abs(payload["probabilities"]["p0"] + payload["probabilities"]["p1"] - 1.0) < 1e-10
    assert abs(payload["bloch"]["radius"] - 1.0) < 1e-10
    assert payload["label"] == label


def test_bloch_coordinates_match_analytic() -> None:
    theta, phi = math.pi / 3.0, math.pi / 4.0
    vec = statevector_from_angles(theta, phi)
    b = bloch_coordinates_from_statevector(vec)
    assert abs(b["x"] - math.sin(theta) * math.cos(phi)) < 1e-10
    assert abs(b["y"] - math.sin(theta) * math.sin(phi)) < 1e-10
    assert abs(b["z"] - math.cos(theta)) < 1e-10


def test_random_states_normalized() -> None:
    rng = np.random.default_rng(42)
    for _ in range(25):
        theta, phi = generate_random_angles(rng)
        assert 0.0 <= theta <= math.pi
        assert 0.0 <= phi <= 2.0 * math.pi
        payload = build_state_payload(theta, phi)
        assert payload["is_normalized"] is True


def test_state_api_endpoints() -> None:
    client = TestClient(app)
    presets = client.get("/api/state/presets")
    assert presets.status_code == 200
    assert len(presets.json()["presets"]) == 6

    gen = client.post("/api/state/generate", json={"theta": math.pi / 2, "phi": math.pi})
    assert gen.status_code == 200
    data = gen.json()
    assert data["label"] == "|-⟩"
    assert abs(data["bloch"]["x"] - (-1.0)) < 1e-9

    rand = client.post("/api/state/random", json={"seed": 7})
    assert rand.status_code == 200
    assert rand.json()["is_normalized"] is True

    bad = client.post("/api/state/generate", json={"theta": 5.0, "phi": 0.0})
    assert bad.status_code == 422
