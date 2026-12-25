"""Quantum teleportation dynamic circuit builder and executor using Qiskit 2.x if_test()."""

from __future__ import annotations

import math
import time
from typing import Any

import numpy as np
from qiskit import ClassicalRegister, QuantumCircuit, QuantumRegister
from qiskit.quantum_info import DensityMatrix, Statevector, state_fidelity
from qiskit_aer import AerSimulator
from qiskit_aer.noise import NoiseModel, ReadoutError, depolarizing_error

from .fidelity_verifier import (
    compute_density_matrix_fidelity,
    compute_purity,
    compute_trace_distance,
    verification_status_from_fidelity,
)
from .state_generator import (
    bloch_coordinates_from_density_matrix,
    build_state_payload,
    serialize_matrix,
    statevector_from_angles,
)

BIT_ORDERING_NOTE = (
    "Qiskit prints classical registers MSB-first separated by spaces: '<c_z> <c_x>', "
    "where c_z stores the measurement of Alice's message qubit q[0] (controls Z correction) "
    "and c_x stores the measurement of Alice's entangled qubit q[1] (controls X correction)."
)

CORRECTION_MAP: dict[tuple[int, int], dict[str, Any]] = {
    (0, 0): {"label": "I (No correction)", "gates": []},
    (0, 1): {"label": "X gate", "gates": ["X"]},
    (1, 0): {"label": "Z gate", "gates": ["Z"]},
    (1, 1): {"label": "X then Z gate", "gates": ["X", "Z"]},
}


def build_noise_model(
    depolarizing_1q: float = 0.0,
    depolarizing_2q: float = 0.0,
    readout_error: float = 0.0,
) -> NoiseModel | None:
    """Build a Qiskit Aer NoiseModel with depolarizing gate and symmetric readout errors."""
    if depolarizing_1q <= 0.0 and depolarizing_2q <= 0.0 and readout_error <= 0.0:
        return None

    noise_model = NoiseModel()
    if depolarizing_1q > 0.0:
        p1 = float(np.clip(depolarizing_1q, 0.0, 0.75))
        err_1q = depolarizing_error(p1, 1)
        noise_model.add_all_qubit_quantum_error(err_1q, ["u", "h", "x", "z", "ry", "rz", "sdg"])

    if depolarizing_2q > 0.0:
        p2 = float(np.clip(depolarizing_2q, 0.0, 0.75))
        err_2q = depolarizing_error(p2, 2)
        noise_model.add_all_qubit_quantum_error(err_2q, ["cx"])

    if readout_error > 0.0:
        pr = float(np.clip(readout_error, 0.0, 0.5))
        ro_err = ReadoutError([[1.0 - pr, pr], [pr, 1.0 - pr]])
        noise_model.add_all_qubit_readout_error(ro_err)

    return noise_model


def build_teleportation_circuit(
    theta: float,
    phi: float,
    save_bob_rho: bool = True,
    pershot: bool = False,
    measure_bob_z: bool = False,
) -> QuantumCircuit:
    """Build the 3-qubit dynamic quantum teleportation circuit with Qiskit if_test()."""
    qr = QuantumRegister(3, "q")
    cr_x = ClassicalRegister(1, "c_x")
    cr_z = ClassicalRegister(1, "c_z")
    registers: list[Any] = [qr, cr_x, cr_z]
    if measure_bob_z:
        cr_b = ClassicalRegister(1, "c_bob")
        registers.append(cr_b)

    qc = QuantumCircuit(*registers, name="QuantumLink_Teleportation")

    # 1. Prepare arbitrary input state |psi> = cos(theta/2)|0> + exp(i*phi)sin(theta/2)|1> on q0
    qc.u(float(theta), float(phi), 0.0, qr[0])
    qc.barrier(label="Prepare")

    # 2. Create entangled Bell pair |Phi+> between q1 (Alice) and q2 (Bob)
    qc.h(qr[1])
    qc.cx(qr[1], qr[2])
    qc.barrier(label="Bell Pair")

    # 3. Alice's Bell-basis projection
    qc.cx(qr[0], qr[1])
    qc.h(qr[0])
    qc.barrier(label="Bell Meas")

    # 4. Mid-circuit measurements
    qc.measure(qr[0], cr_z[0])
    qc.measure(qr[1], cr_x[0])

    # 5. Dynamic conditional feed-forward corrections on Bob's qubit q2
    with qc.if_test((cr_x, 1)):
        qc.x(qr[2])
    with qc.if_test((cr_z, 1)):
        qc.z(qr[2])

    # 6. Optional density matrix snapshot for exact state verification
    if save_bob_rho:
        qc.save_density_matrix(qubits=[2], label="bob_rho", pershot=pershot)

    if measure_bob_z:
        qc.measure(qr[2], registers[-1][0])

    return qc


def _parse_outcome_key(key: str) -> tuple[int, int]:
    """Parse Aer count string '<c_z> <c_x>' into integer tuple (c_z_bit, c_x_bit)."""
    parts = key.strip().split()
    if len(parts) >= 2:
        c_z = int(parts[0])
        c_x = int(parts[1])
        return c_z, c_x
    cleaned = key.replace(" ", "")
    if len(cleaned) >= 2:
        return int(cleaned[0]), int(cleaned[1])
    return 0, 0


def _build_circuit_steps(theta: float, phi: float, mode: str) -> list[dict[str, Any]]:
    return [
        {
            "step": 1,
            "title": "State Preparation",
            "actor": "Alice",
            "gate": f"U({theta:.3f}, {phi:.3f}, 0)",
            "description": "Encode the arbitrary qubit state |ψ⟩ = cos(θ/2)|0⟩ + e^(iφ)sin(θ/2)|1⟩ onto Alice's message qubit q[0].",
            "qubits": ["q[0]"],
        },
        {
            "step": 2,
            "title": "Bell Pair Entanglement",
            "actor": "Shared",
            "gate": "H(q[1]), CX(q[1], q[2])",
            "description": "Generate the maximally entangled Bell pair |Φ⁺⟩ = (|00⟩ + |11⟩)/√2 shared between q[1] (Alice) and q[2] (Bob).",
            "qubits": ["q[1]", "q[2]"],
        },
        {
            "step": 3,
            "title": "Bell-Basis Rotation",
            "actor": "Alice",
            "gate": "CX(q[0], q[1]), H(q[0])",
            "description": "Entangle the message qubit q[0] with Alice's Bell half q[1] and apply Hadamard to rotate into the Bell basis.",
            "qubits": ["q[0]", "q[1]"],
        },
        {
            "step": 4,
            "title": "Mid-Circuit Measurement",
            "actor": "Alice",
            "gate": "Measure(q[0]→c_z, q[1]→c_x)",
            "description": "Measure Alice's two qubits, collapsing q[2] into one of four Pauli-rotated copies of |ψ⟩ with uniform 25% ideal probability.",
            "qubits": ["q[0]", "q[1]"],
        },
        {
            "step": 5,
            "title": "Classical Feed-Forward",
            "actor": "Classical",
            "gate": "Send (c_z, c_x)",
            "description": "Transmit the two classical measurement bits over a classical channel to Bob so he knows which correction to apply.",
            "qubits": [],
        },
        {
            "step": 6,
            "title": "Conditional Pauli Correction",
            "actor": "Bob",
            "gate": "if_test(c_x==1) X; if_test(c_z==1) Z",
            "description": "Execute dynamic Qiskit if_test() feed-forward operations on Bob's qubit q[2] to recover the exact quantum state |ψ⟩.",
            "qubits": ["q[2]"],
        },
        {
            "step": 7,
            "title": "Quantum State Verification",
            "actor": "Verification",
            "gate": "ρ_B = save_density_matrix(q[2])",
            "description": (
                "Extract Bob's ensemble reduced density matrix ρ_B and compute state fidelity F = ⟨ψ|ρ_B|ψ⟩ "
                f"({'ideal statevector/density-matrix' if mode == 'ideal' else 'noisy per-shot averaged density matrix'})."
            ),
            "qubits": ["q[2]"],
        },
    ]


def _simulate_bob_branch_ideal(
    theta: float,
    phi: float,
    c_z_bit: int,
    c_x_bit: int,
) -> tuple[np.ndarray, float]:
    """Compute exact ideal post-correction Bob density matrix for a specific Bell outcome."""
    qr = QuantumRegister(3, "q")
    qc = QuantumCircuit(qr)
    qc.u(float(theta), float(phi), 0.0, qr[0])
    qc.h(qr[1])
    qc.cx(qr[1], qr[2])
    qc.cx(qr[0], qr[1])
    qc.h(qr[0])
    sv = Statevector.from_instruction(qc).data  # shape (8,)

    # Project onto |q2, q1=c_x_bit, q0=c_z_bit> in Qiskit little-endian ordering: index = q2*4 + q1*2 + q0
    idx0 = 0 * 4 + c_x_bit * 2 + c_z_bit
    idx1 = 1 * 4 + c_x_bit * 2 + c_z_bit
    bob_vec = np.array([sv[idx0], sv[idx1]], dtype=np.complex128)
    norm = np.linalg.norm(bob_vec)
    if norm > 0:
        bob_vec = bob_vec / norm

    # Apply Bob's conditional corrections matching if_test order: X first, then Z
    if c_x_bit == 1:
        x_gate = np.array([[0, 1], [1, 0]], dtype=np.complex128)
        bob_vec = x_gate @ bob_vec
    if c_z_bit == 1:
        z_gate = np.array([[1, 0], [0, -1]], dtype=np.complex128)
        bob_vec = z_gate @ bob_vec

    rho = np.outer(bob_vec, np.conj(bob_vec))
    target = statevector_from_angles(theta, phi)
    fid = compute_density_matrix_fidelity(target, rho)
    return rho, fid


def _compute_basis_expectations(rho: np.ndarray, shots: int) -> dict[str, Any]:
    """Compute expected measurement distributions of Bob's qubit in Z, X, and Y bases."""
    bloch = bloch_coordinates_from_density_matrix(rho)
    p0 = float(np.clip((1.0 + bloch["z"]) / 2.0, 0.0, 1.0))
    pp = float(np.clip((1.0 + bloch["x"]) / 2.0, 0.0, 1.0))
    pi = float(np.clip((1.0 + bloch["y"]) / 2.0, 0.0, 1.0))

    c0 = int(round(p0 * shots))
    cp = int(round(pp * shots))
    ci = int(round(pi * shots))
    return {
        "z": {"0": c0, "1": shots - c0},
        "x": {"+": cp, "-": shots - cp},
        "y": {"+i": ci, "-i": shots - ci},
    }


def run_teleportation(
    theta: float,
    phi: float,
    shots: int = 1024,
    mode: str = "ideal",
    depolarizing_1q: float = 0.0,
    depolarizing_2q: float = 0.0,
    readout_error: float = 0.0,
    seed: int | None = None,
) -> dict[str, Any]:
    """Execute the dynamic 3-qubit quantum teleportation circuit and return verified metrics."""
    if shots < 1 or shots > 16384:
        raise ValueError("shots must be between 1 and 16384.")
    if mode not in ("ideal", "noisy"):
        raise ValueError("mode must be 'ideal' or 'noisy'.")

    t0 = time.perf_counter()

    input_payload = build_state_payload(theta, phi)
    target_vec = statevector_from_angles(theta, phi)
    target_rho = np.outer(target_vec, np.conj(target_vec))

    # Effective noise values
    if mode == "ideal":
        eff_p1, eff_p2, eff_pr = 0.0, 0.0, 0.0
    else:
        eff_p1 = float(np.clip(depolarizing_1q, 0.0, 0.75))
        eff_p2 = float(np.clip(depolarizing_2q, 0.0, 0.75))
        eff_pr = float(np.clip(readout_error, 0.0, 0.5))

    noise_model = build_noise_model(eff_p1, eff_p2, eff_pr)

    # Cap pershot density matrix extraction gracefully while honoring exact shot counts for sampling
    qc_ascii = str(build_teleportation_circuit(theta, phi, save_bob_rho=False).draw(output="text", fold=100))

    sim_shots = shots
    # Run dynamic circuit with pershot density matrices so noisy readout errors average faithfully
    pershot_shots = min(sim_shots, 512) if noise_model is not None else min(sim_shots, 128)
    qc_run = build_teleportation_circuit(theta, phi, save_bob_rho=True, pershot=True)
    simulator = AerSimulator(method="density_matrix", noise_model=noise_model)
    run_kwargs: dict[str, Any] = {"shots": pershot_shots, "memory": True}
    if seed is not None:
        run_kwargs["seed_simulator"] = seed
    result_rho = simulator.run(qc_run, **run_kwargs).result()

    # Extract per-shot density matrices and classical outcome memories
    rhos_raw = result_rho.data(0)["bob_rho"]
    rhos = [np.asarray(r, dtype=np.complex128) for r in rhos_raw]
    memories = result_rho.get_memory(0)

    # If requested shots > pershot_shots, collect full classical measurement counts too
    if sim_shots > pershot_shots:
        qc_counts = build_teleportation_circuit(theta, phi, save_bob_rho=False)
        count_kwargs: dict[str, Any] = {"shots": sim_shots}
        if seed is not None:
            count_kwargs["seed_simulator"] = seed + 1
        counts_result = simulator.run(qc_counts, **count_kwargs).result()
        raw_counts = counts_result.get_counts()
    else:
        raw_counts = result_rho.get_counts()

    # Ensemble average density matrix for Bob's qubit
    avg_rho = np.mean(rhos, axis=0)
    # Normalize trace slightly for floating-point hygiene
    tr = np.trace(avg_rho)
    if abs(tr) > 1e-12:
        avg_rho = avg_rho / tr

    fidelity = compute_density_matrix_fidelity(target_vec, avg_rho)
    trace_dist = compute_trace_distance(target_rho, avg_rho)
    purity = compute_purity(avg_rho)
    bob_bloch = bloch_coordinates_from_density_matrix(avg_rho)
    in_bloch = input_payload["bloch"]
    bloch_dist = float(
        math.sqrt(
            (bob_bloch["x"] - in_bloch["x"]) ** 2
            + (bob_bloch["y"] - in_bloch["y"]) ** 2
            + (bob_bloch["z"] - in_bloch["z"]) ** 2
        )
    )

    p0_bob = float(np.clip(np.real(avg_rho[0, 0]), 0.0, 1.0))
    p1_bob = float(np.clip(np.real(avg_rho[1, 1]), 0.0, 1.0))

    # Group per-shot density matrices by measured classical outcome (c_z, c_x)
    branch_rhos: dict[tuple[int, int], list[np.ndarray]] = {
        (0, 0): [],
        (0, 1): [],
        (1, 0): [],
        (1, 1): [],
    }
    for mem_key, rho_i in zip(memories, rhos):
        pair = _parse_outcome_key(mem_key)
        branch_rhos[pair].append(rho_i)

    # Map counts cleanly into all 4 canonical keys
    canonical_counts: dict[str, int] = {"00": 0, "01": 0, "10": 0, "11": 0}
    for key, val in raw_counts.items():
        cz, cx = _parse_outcome_key(key)
        canonical_counts[f"{cz}{cx}"] += int(val)

    bell_outcomes: list[dict[str, Any]] = []
    for cz, cx in [(0, 0), (0, 1), (1, 0), (1, 1)]:
        key = f"{cz}{cx}"
        cnt = canonical_counts[key]
        prob = cnt / float(sim_shots) if sim_shots > 0 else 0.0
        if branch_rhos[(cz, cx)]:
            b_rho = np.mean(branch_rhos[(cz, cx)], axis=0)
            b_tr = np.trace(b_rho)
            if abs(b_tr) > 1e-12:
                b_rho = b_rho / b_tr
            b_fid = compute_density_matrix_fidelity(target_vec, b_rho)
        else:
            b_rho, b_fid = _simulate_bob_branch_ideal(theta, phi, cz, cx)

        b_bloch = bloch_coordinates_from_density_matrix(b_rho)
        corr = CORRECTION_MAP[(cz, cx)]
        bell_outcomes.append(
            {
                "outcome_bits": key,
                "c_z_bit": cz,
                "c_x_bit": cx,
                "correction": corr["label"],
                "correction_gates": corr["gates"],
                "probability": float(prob),
                "counts": cnt,
                "fidelity": float(b_fid),
                "bob_bloch": b_bloch,
                "bob_density_matrix": serialize_matrix(b_rho),
                "bob_probabilities": {
                    "p0": float(np.clip(np.real(b_rho[0, 0]), 0.0, 1.0)),
                    "p1": float(np.clip(np.real(b_rho[1, 1]), 0.0, 1.0)),
                },
                "verified": bool(b_fid >= 0.99 if mode == "ideal" else b_fid >= 2.0 / 3.0),
            }
        )

    status = verification_status_from_fidelity(fidelity)
    verified = bool(fidelity >= 0.99 if mode == "ideal" else fidelity >= 0.85)
    elapsed_ms = (time.perf_counter() - t0) * 1000.0

    # Clear scientific explanation
    if mode == "ideal":
        explanation = (
            f"Ideal dynamic-circuit teleportation succeeded with fidelity F = {fidelity:.6f}. "
            "All four Bell-measurement branches applied the correct Qiskit if_test() Pauli corrections "
            "(I, X, Z, or X→Z), reconstructing Bob's density matrix ρ_B to match Alice's input |ψ⟩ "
            "including relative phase φ."
        )
    else:
        cmp = "above" if fidelity > 2.0 / 3.0 else "at or below"
        explanation = (
            f"Noisy teleportation under depolarizing (1q={eff_p1:.3f}, 2q={eff_p2:.3f}) and readout "
            f"error ({eff_pr:.3f}) achieved ensemble fidelity F = {fidelity:.4f} (purity {purity:.4f}), "
            f"which is {cmp} the classical single-qubit benchmark of 2/3 (0.6667)."
        )

    return {
        "mode": mode,
        "theta": float(theta),
        "phi": float(phi),
        "shots": int(sim_shots),
        "noise_config": {
            "depolarizing_1q": eff_p1,
            "depolarizing_2q": eff_p2,
            "readout_error": eff_pr,
        },
        "input_state": input_payload,
        "output_state": {
            "bloch": bob_bloch,
            "probabilities": {"p0": p0_bob, "p1": p1_bob},
            "density_matrix": serialize_matrix(avg_rho),
            "purity": purity,
        },
        "fidelity": float(fidelity),
        "trace_distance": float(trace_dist),
        "bloch_distance": float(bloch_dist),
        "verified": verified,
        "verification_status": status,
        "verification_method": (
            "Qiskit Aer density_matrix simulation with per-shot save_density_matrix(qubits=[2]) "
            "after dynamic if_test() feed-forward"
        ),
        "classical_counts": canonical_counts,
        "bell_outcomes": bell_outcomes,
        "circuit_steps": _build_circuit_steps(theta, phi, mode),
        "circuit_ascii": qc_ascii,
        "bob_basis_counts": _compute_basis_expectations(avg_rho, sim_shots),
        "execution_time_ms": round(elapsed_ms, 2),
        "bit_ordering_note": BIT_ORDERING_NOTE,
        "explanation": explanation,
    }


def run_all_four_bell_cases(theta: float, phi: float) -> list[dict[str, Any]]:
    """Deterministically verify all 4 ideal Bell measurement correction branches."""
    results: list[dict[str, Any]] = []
    for cz, cx in [(0, 0), (0, 1), (1, 0), (1, 1)]:
        rho, fid = _simulate_bob_branch_ideal(theta, phi, cz, cx)
        corr = CORRECTION_MAP[(cz, cx)]
        results.append(
            {
                "outcome_bits": f"{cz}{cx}",
                "c_z_bit": cz,
                "c_x_bit": cx,
                "correction": corr["label"],
                "correction_gates": corr["gates"],
                "fidelity": float(fid),
                "bob_bloch": bloch_coordinates_from_density_matrix(rho),
                "verified": bool(abs(fid - 1.0) < 1e-9),
            }
        )
    return results
