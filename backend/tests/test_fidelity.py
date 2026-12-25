"""Tests for fidelity verification and noise reliability benchmarking."""

from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from quantum.fidelity_verifier import (  # noqa: E402
    analyze_teleportation_fidelity,
    compute_density_matrix_fidelity,
    compute_pure_state_fidelity,
    compute_purity,
    compute_trace_distance,
)
from quantum.noise_benchmark import (  # noqa: E402
    CLASSICAL_AVERAGE_FIDELITY,
    run_reliability_benchmark,
)
from quantum.state_generator import statevector_from_angles  # noqa: E402


def test_plus_and_minus_are_orthogonal_despite_same_z_probs() -> None:
    plus = statevector_from_angles(math.pi / 2.0, 0.0)
    minus = statevector_from_angles(math.pi / 2.0, math.pi)
    assert abs(abs(plus[0]) ** 2 - abs(minus[0]) ** 2) < 1e-12
    assert abs(compute_pure_state_fidelity(plus, minus) - 0.0) < 1e-12


def test_maximally_mixed_density_matrix_metrics() -> None:
    target = statevector_from_angles(0.7, 1.2)
    rho_mixed = 0.5 * np.eye(2, dtype=np.complex128)
    assert abs(compute_density_matrix_fidelity(target, rho_mixed) - 0.5) < 1e-10
    assert abs(compute_purity(rho_mixed) - 0.5) < 1e-10
    rho_target = np.outer(target, np.conj(target))
    assert abs(compute_trace_distance(rho_target, rho_mixed) - 0.5) < 1e-10


def test_fidelity_analyzer_ideal_vs_noisy() -> None:
    ideal = analyze_teleportation_fidelity(
        theta=math.pi / 2.0,
        phi=math.pi,
        shots=256,
        mode="ideal",
        seed=21,
    )
    assert ideal["fidelity"] > 0.9999
    assert ideal["status"] == "Verified"
    assert ideal["overlap_check"]["abs_inner_product_sq"] is not None
    assert "cannot distinguish" in ideal["measurement_basis_warning"]

    noisy = analyze_teleportation_fidelity(
        theta=math.pi / 2.0,
        phi=math.pi,
        shots=256,
        mode="noisy",
        depolarizing_1q=0.05,
        depolarizing_2q=0.12,
        readout_error=0.05,
        seed=21,
    )
    assert noisy["fidelity"] < ideal["fidelity"]
    assert noisy["purity_output"] < 0.99


def test_reliability_benchmark_curve() -> None:
    result = run_reliability_benchmark(
        num_random_states=4,
        shots=128,
        depolarizing_1q=0.02,
        depolarizing_2q=0.05,
        readout_error=0.02,
        sweep_steps=4,
        max_sweep_noise=0.20,
        seed=99,
    )
    assert abs(result["classical_limit"] - CLASSICAL_AVERAGE_FIDELITY) < 1e-12
    assert result["ideal_summary"]["average_fidelity"] > 0.999
    assert len(result["sweep"]) == 4
    assert len(result["state_trials"]) == 4
    assert result["sweep"][0]["noisy_fidelity"] > result["sweep"][-1]["noisy_fidelity"]
