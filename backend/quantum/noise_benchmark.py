"""Noise sensitivity and communication reliability benchmarking for QuantumLink."""

from __future__ import annotations

import time
from typing import Any

import numpy as np

from .state_generator import _detect_basis_label, generate_random_angles
from .teleport_circuit import run_teleportation

CLASSICAL_AVERAGE_FIDELITY = 2.0 / 3.0
CLASSICAL_LIMIT_ASSUMPTION = (
    "For an unknown pure single-qubit state sampled uniformly (Haar-random) from the Bloch sphere, "
    "the optimal classical measure-and-prepare strategy (without shared entanglement) achieves an "
    "average fidelity of F_classical = 2/3 ≈ 0.6667 (Massar & Popescu, 1995). Any quantum teleportation "
    "channel maintaining average fidelity strictly above 2/3 demonstrates genuine quantum advantage."
)


def run_reliability_benchmark(
    num_random_states: int = 8,
    shots: int = 256,
    depolarizing_1q: float = 0.02,
    depolarizing_2q: float = 0.05,
    readout_error: float = 0.02,
    sweep_steps: int = 6,
    max_sweep_noise: float = 0.25,
    seed: int | None = None,
) -> dict[str, Any]:
    """Benchmark ideal vs noisy teleportation across Haar-random states and a noise sweep."""
    t0 = time.perf_counter()

    num_states = int(np.clip(num_random_states, 2, 30))
    sim_shots = int(np.clip(shots, 32, 4096))
    steps = int(np.clip(sweep_steps, 3, 12))
    max_noise = float(np.clip(max_sweep_noise, 0.05, 0.5))

    rng = np.random.default_rng(seed)
    random_states: list[tuple[float, float]] = [
        generate_random_angles(rng) for _ in range(num_states)
    ]

    # 1. Per-state ideal vs configured noisy comparison
    state_trials: list[dict[str, Any]] = []
    ideal_fids: list[float] = []
    noisy_fids: list[float] = []

    for idx, (theta, phi) in enumerate(random_states):
        trial_seed = int(rng.integers(0, 1_000_000))
        ideal_res = run_teleportation(
            theta=theta,
            phi=phi,
            shots=min(sim_shots, 128),
            mode="ideal",
            seed=trial_seed,
        )
        noisy_res = run_teleportation(
            theta=theta,
            phi=phi,
            shots=min(sim_shots, 192),
            mode="noisy",
            depolarizing_1q=depolarizing_1q,
            depolarizing_2q=depolarizing_2q,
            readout_error=readout_error,
            seed=trial_seed + 17,
        )
        i_f = ideal_res["fidelity"]
        n_f = noisy_res["fidelity"]
        ideal_fids.append(i_f)
        noisy_fids.append(n_f)

        state_trials.append(
            {
                "index": idx + 1,
                "theta": float(theta),
                "phi": float(phi),
                "state_label": _detect_basis_label(theta, phi),
                "ideal_fidelity": float(i_f),
                "noisy_fidelity": float(n_f),
                "delta": float(n_f - i_f),
                "above_classical": bool(n_f > CLASSICAL_AVERAGE_FIDELITY),
            }
        )

    # 2. Noise sweep curve (fidelity vs noise level)
    noise_levels = np.linspace(0.0, max_noise, steps)
    # Use a fixed subset of states for fast, consistent sweep curves
    sweep_subset = random_states[: min(4, len(random_states))]
    sweep_points: list[dict[str, Any]] = []

    # Preserve relative ratios of the user's configured errors when scaling along sweep
    base_max = max(depolarizing_1q, depolarizing_2q, readout_error, 1e-6)
    ratio_1q = depolarizing_1q / base_max if (depolarizing_1q + depolarizing_2q + readout_error) > 0 else 0.4
    ratio_2q = depolarizing_2q / base_max if (depolarizing_1q + depolarizing_2q + readout_error) > 0 else 1.0
    ratio_ro = readout_error / base_max if (depolarizing_1q + depolarizing_2q + readout_error) > 0 else 0.4

    for lvl in noise_levels:
        p1 = float(np.clip(lvl * ratio_1q, 0.0, 0.75))
        p2 = float(np.clip(lvl * ratio_2q, 0.0, 0.75))
        pr = float(np.clip(lvl * ratio_ro, 0.0, 0.5))

        point_trials: list[dict[str, Any]] = []
        p_noisy_vals: list[float] = []
        p_ideal_vals: list[float] = []

        for t_idx, (theta, phi) in enumerate(sweep_subset):
            t_seed = int(rng.integers(0, 1_000_000))
            if lvl == 0.0:
                res = run_teleportation(
                    theta=theta,
                    phi=phi,
                    shots=min(sim_shots, 128),
                    mode="ideal",
                    seed=t_seed,
                )
                n_f = res["fidelity"]
                i_f = res["fidelity"]
            else:
                res_n = run_teleportation(
                    theta=theta,
                    phi=phi,
                    shots=min(sim_shots, 160),
                    mode="noisy",
                    depolarizing_1q=p1,
                    depolarizing_2q=p2,
                    readout_error=pr,
                    seed=t_seed,
                )
                n_f = res_n["fidelity"]
                i_f = 1.0

            p_noisy_vals.append(n_f)
            p_ideal_vals.append(i_f)
            point_trials.append(
                {
                    "trial": t_idx + 1,
                    "theta": float(theta),
                    "phi": float(phi),
                    "ideal_fidelity": float(i_f),
                    "noisy_fidelity": float(n_f),
                }
            )

        avg_n = float(np.mean(p_noisy_vals))
        sweep_points.append(
            {
                "noise_level": float(lvl),
                "depolarizing_1q": p1,
                "depolarizing_2q": p2,
                "readout_error": pr,
                "ideal_fidelity": float(np.mean(p_ideal_vals)),
                "noisy_fidelity": avg_n,
                "min_fidelity": float(np.min(p_noisy_vals)),
                "max_fidelity": float(np.max(p_noisy_vals)),
                "std_fidelity": float(np.std(p_noisy_vals)),
                "classical_limit": CLASSICAL_AVERAGE_FIDELITY,
                "above_classical": bool(avg_n > CLASSICAL_AVERAGE_FIDELITY),
                "trials": point_trials,
            }
        )

    avg_ideal = float(np.mean(ideal_fids))
    avg_noisy = float(np.mean(noisy_fids))
    elapsed_ms = (time.perf_counter() - t0) * 1000.0

    return {
        "shots": sim_shots,
        "num_random_states": num_states,
        "classical_limit": CLASSICAL_AVERAGE_FIDELITY,
        "classical_limit_assumption": CLASSICAL_LIMIT_ASSUMPTION,
        "ideal_summary": {
            "average_fidelity": avg_ideal,
            "min_fidelity": float(np.min(ideal_fids)),
            "max_fidelity": float(np.max(ideal_fids)),
            "success_rate": float(sum(1 for f in ideal_fids if f >= 0.99) / len(ideal_fids)),
        },
        "noisy_summary": {
            "average_fidelity": avg_noisy,
            "min_fidelity": float(np.min(noisy_fids)),
            "max_fidelity": float(np.max(noisy_fids)),
            "success_rate": float(sum(1 for f in noisy_fids if f > CLASSICAL_AVERAGE_FIDELITY) / len(noisy_fids)),
            "above_classical_limit": bool(avg_noisy > CLASSICAL_AVERAGE_FIDELITY),
            "configured_noise": {
                "depolarizing_1q": float(depolarizing_1q),
                "depolarizing_2q": float(depolarizing_2q),
                "readout_error": float(readout_error),
            },
        },
        "sweep": sweep_points,
        "state_trials": state_trials,
        "execution_time_ms": round(elapsed_ms, 2),
    }
