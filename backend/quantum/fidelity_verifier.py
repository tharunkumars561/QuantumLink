"""Quantum state fidelity verification for pure states and noisy density matrices."""

from __future__ import annotations

import math
from typing import Any

import numpy as np
from qiskit.quantum_info import DensityMatrix, Statevector, state_fidelity

from .state_generator import (
    bloch_coordinates_from_density_matrix,
    build_state_payload,
    serialize_matrix,
    statevector_from_angles,
)

MEASUREMENT_BASIS_WARNING = (
    "Computational-basis (Z-basis) measurement alone only reveals |α|² and |β|² and cannot distinguish "
    "states that differ in relative phase φ (for example, |+⟩ and |-⟩ both yield 50% |0⟩ and 50% |1⟩). "
    "QuantumLink therefore verifies Bob's state using full density-matrix / statevector fidelity F = ⟨ψ|ρ_B|ψ⟩."
)


def compute_pure_state_fidelity(state_a: np.ndarray, state_b: np.ndarray) -> float:
    """Compute exact pure-state fidelity F(|ψ⟩, |φ⟩) = |⟨ψ|φ⟩|²."""
    sv_a = Statevector(state_a)
    sv_b = Statevector(state_b)
    return float(np.clip(state_fidelity(sv_a, sv_b), 0.0, 1.0))


def compute_density_matrix_fidelity(
    target_state: np.ndarray,
    output_rho: np.ndarray,
) -> float:
    """Compute quantum state fidelity F(|ψ⟩, ρ) = ⟨ψ|ρ|ψ⟩ (or Uhlmann fidelity if target is 2x2)."""
    dm_out = DensityMatrix(output_rho)
    if target_state.ndim == 1:
        sv_target = Statevector(target_state)
        return float(np.clip(state_fidelity(sv_target, dm_out, validate=False), 0.0, 1.0))
    dm_target = DensityMatrix(target_state)
    return float(np.clip(state_fidelity(dm_target, dm_out, validate=False), 0.0, 1.0))


def compute_trace_distance(rho_a: np.ndarray, rho_b: np.ndarray) -> float:
    """Compute trace distance D(ρ, σ) = (1/2) Tr|ρ - σ| for 2x2 density matrices."""
    diff = rho_a - rho_b
    eigvals = np.linalg.eigvalsh(diff)
    return float(np.clip(0.5 * np.sum(np.abs(eigvals)), 0.0, 1.0))


def compute_purity(rho: np.ndarray) -> float:
    """Compute purity Tr(ρ²) in [0.5, 1.0] for a single-qubit state."""
    return float(np.clip(np.real(np.trace(rho @ rho)), 0.0, 1.0))


def verification_status_from_fidelity(fidelity: float) -> str:
    if fidelity >= 0.95:
        return "Verified"
    if fidelity >= 2.0 / 3.0:
        return "Degraded"
    return "Failed"


def analyze_teleportation_fidelity(
    theta: float,
    phi: float,
    shots: int = 1024,
    mode: str = "ideal",
    depolarizing_1q: float = 0.0,
    depolarizing_2q: float = 0.0,
    readout_error: float = 0.0,
    seed: int | None = None,
) -> dict[str, Any]:
    """Run teleportation and perform comprehensive pure-state & density-matrix fidelity analysis."""
    # Local import to avoid circular import at module load time
    from .teleport_circuit import run_teleportation

    tp = run_teleportation(
        theta=theta,
        phi=phi,
        shots=shots,
        mode=mode,
        depolarizing_1q=depolarizing_1q,
        depolarizing_2q=depolarizing_2q,
        readout_error=readout_error,
        seed=seed,
    )

    input_payload = tp["input_state"]
    target_vec = statevector_from_angles(theta, phi)
    dm_entries = tp["output_state"]["density_matrix"]
    out_rho = np.array(
        [[complex(c["real"], c["imag"]) for c in row] for row in dm_entries],
        dtype=np.complex128,
    )

    dm_fid = compute_density_matrix_fidelity(target_vec, out_rho)
    purity_out = compute_purity(out_rho)

    # Pure-state inner product |<psi|phi_B>|^2 only applies when output state is pure
    abs_inner_sq: float | None = None
    if purity_out >= 0.999:
        eigvals, eigvecs = np.linalg.eigh(out_rho)
        dominant_vec = eigvecs[:, int(np.argmax(eigvals))]
        abs_inner_sq = compute_pure_state_fidelity(target_vec, dominant_vec)
        method = "Pure-state overlap |⟨ψ|φ_B⟩|² cross-checked against density-matrix fidelity ⟨ψ|ρ_B|ψ⟩"
    else:
        method = "Density-matrix fidelity F = ⟨ψ|ρ_B|ψ⟩ (mixed output state induced by noise)"

    status = verification_status_from_fidelity(dm_fid)
    bob_bloch = bloch_coordinates_from_density_matrix(out_rho)
    in_bloch = input_payload["bloch"]
    bloch_dist = float(
        math.sqrt(
            (bob_bloch["x"] - in_bloch["x"]) ** 2
            + (bob_bloch["y"] - in_bloch["y"]) ** 2
            + (bob_bloch["z"] - in_bloch["z"]) ** 2
        )
    )

    if mode == "ideal":
        explanation = (
            f"The received state matches |ψ⟩ with fidelity F = {dm_fid:.6f}, trace distance "
            f"{tp['trace_distance']:.6f}, and Bloch vector separation {bloch_dist:.6f}. "
            f"Both purity (Tr(ρ²) = {purity_out:.6f}) and phase alignment are preserved."
        )
    else:
        rel_class = "exceeds" if dm_fid > 2.0 / 3.0 else "falls below"
        explanation = (
            f"Under the configured noise model, Bob's ensemble density matrix is a mixed state "
            f"with purity Tr(ρ²) = {purity_out:.4f} (Bloch radius r = {bob_bloch['radius']:.4f}). "
            f"Its density-matrix fidelity F = {dm_fid:.4f} {rel_class} the classical benchmark (0.6667)."
        )

    return {
        "mode": mode,
        "method": method,
        "fidelity": float(dm_fid),
        "trace_distance": float(tp["trace_distance"]),
        "bloch_distance": float(bloch_dist),
        "purity_input": 1.0,
        "purity_output": float(purity_out),
        "input_state": input_payload,
        "output_bloch": bob_bloch,
        "output_probabilities": tp["output_state"]["probabilities"],
        "output_density_matrix": serialize_matrix(out_rho),
        "overlap_check": {
            "abs_inner_product_sq": abs_inner_sq,
            "density_matrix_fidelity": float(dm_fid),
        },
        "verified": bool(dm_fid >= 0.95),
        "status": status,
        "explanation": explanation,
        "measurement_basis_warning": MEASUREMENT_BASIS_WARNING,
    }
