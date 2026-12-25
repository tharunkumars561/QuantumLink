"""Arbitrary single-qubit quantum state preparation and Bloch representation."""

from __future__ import annotations

import math
from typing import Any

import numpy as np


def _format_complex(value: complex, decimals: int = 4) -> str:
    re = 0.0 if abs(value.real) < 1e-10 else value.real
    im = 0.0 if abs(value.imag) < 1e-10 else value.imag
    if abs(im) < 1e-10:
        return f"{re:.{decimals}f}"
    if abs(re) < 1e-10:
        return f"{im:.{decimals}f}i"
    sign = "+" if im >= 0 else "-"
    return f"{re:.{decimals}f} {sign} {abs(im):.{decimals}f}i"


def serialize_complex(value: complex) -> dict[str, Any]:
    re = float(0.0 if abs(value.real) < 1e-12 else value.real)
    im = float(0.0 if abs(value.imag) < 1e-12 else value.imag)
    mag = float(abs(value))
    phase = float(math.atan2(im, re)) if mag > 1e-12 else 0.0
    return {
        "real": re,
        "imag": im,
        "magnitude": mag,
        "phase_rad": phase,
        "formatted": _format_complex(complex(re, im)),
    }


def serialize_matrix(mat: np.ndarray) -> list[list[dict[str, float]]]:
    rows: list[list[dict[str, float]]] = []
    for row in mat:
        rows.append(
            [
                {
                    "real": float(0.0 if abs(val.real) < 1e-12 else val.real),
                    "imag": float(0.0 if abs(val.imag) < 1e-12 else val.imag),
                }
                for val in row
            ]
        )
    return rows


def statevector_from_angles(theta: float, phi: float) -> np.ndarray:
    """Return normalized |psi> = cos(theta/2)|0> + exp(i*phi)sin(theta/2)|1>."""
    alpha = complex(math.cos(theta / 2.0), 0.0)
    beta = complex(
        math.cos(phi) * math.sin(theta / 2.0),
        math.sin(phi) * math.sin(theta / 2.0),
    )
    vec = np.array([alpha, beta], dtype=np.complex128)
    norm = float(np.linalg.norm(vec))
    if norm == 0.0:
        raise ValueError("Statevector norm cannot be zero.")
    return vec / norm


def bloch_coordinates_from_statevector(state: np.ndarray) -> dict[str, float]:
    """Compute Bloch vector (x, y, z) from a normalized 2-element statevector."""
    alpha, beta = state[0], state[1]
    x = float(2.0 * np.real(np.conj(alpha) * beta))
    y = float(2.0 * np.imag(np.conj(alpha) * beta))
    z = float(abs(alpha) ** 2 - abs(beta) ** 2)
    radius = float(math.sqrt(x * x + y * y + z * z))
    return {"x": x, "y": y, "z": z, "radius": radius}


def bloch_coordinates_from_density_matrix(rho: np.ndarray) -> dict[str, float]:
    """Compute Bloch vector (x, y, z) from a 2x2 density matrix."""
    sigma_x = np.array([[0, 1], [1, 0]], dtype=np.complex128)
    sigma_y = np.array([[0, -1j], [1j, 0]], dtype=np.complex128)
    sigma_z = np.array([[1, 0], [0, -1]], dtype=np.complex128)
    x = float(np.real(np.trace(rho @ sigma_x)))
    y = float(np.real(np.trace(rho @ sigma_y)))
    z = float(np.real(np.trace(rho @ sigma_z)))
    radius = float(math.sqrt(max(0.0, x * x + y * y + z * z)))
    return {"x": x, "y": y, "z": z, "radius": radius}


def angles_from_statevector(state: np.ndarray) -> tuple[float, float]:
    """Recover canonical Bloch angles (theta in [0, pi], phi in [0, 2pi))."""
    alpha, beta = state[0], state[1]
    p0 = float(np.clip(abs(alpha) ** 2, 0.0, 1.0))
    theta = float(2.0 * math.acos(math.sqrt(p0)))
    if abs(beta) < 1e-10 or abs(alpha) < 1e-10:
        phi = 0.0
    else:
        rel_phase = math.atan2(beta.imag, beta.real) - math.atan2(alpha.imag, alpha.real)
        phi = float(rel_phase % (2.0 * math.pi))
    return theta, phi


def generate_random_angles(rng: np.random.Generator | None = None) -> tuple[float, float]:
    """Sample a Haar-uniform single-qubit pure state on the Bloch sphere."""
    gen = rng if rng is not None else np.random.default_rng()
    u = float(gen.uniform(-1.0, 1.0))
    theta = float(math.acos(np.clip(u, -1.0, 1.0)))
    phi = float(gen.uniform(0.0, 2.0 * math.pi))
    return theta, phi


def build_state_payload(theta: float, phi: float, label: str | None = None) -> dict[str, Any]:
    """Build complete JSON-serializable state representation."""
    if not (0.0 <= theta <= math.pi + 1e-9):
        raise ValueError("theta must be within [0, pi].")
    if not (0.0 <= phi <= 2.0 * math.pi + 1e-9):
        raise ValueError("phi must be within [0, 2*pi].")

    theta_c = float(np.clip(theta, 0.0, math.pi))
    phi_c = float(np.clip(phi, 0.0, 2.0 * math.pi))

    vec = statevector_from_angles(theta_c, phi_c)
    alpha, beta = vec[0], vec[1]
    p0 = float(abs(alpha) ** 2)
    p1 = float(abs(beta) ** 2)
    norm_sq = float(p0 + p1)
    bloch = bloch_coordinates_from_statevector(vec)
    rho = np.outer(vec, np.conj(vec))

    # Determine human-readable label if it matches a canonical basis state
    detected_label = label or _detect_basis_label(theta_c, phi_c)

    return {
        "label": detected_label,
        "theta": theta_c,
        "phi": phi_c,
        "alpha": serialize_complex(alpha),
        "beta": serialize_complex(beta),
        "probabilities": {
            "p0": p0,
            "p1": p1,
        },
        "bloch": bloch,
        "pauli_expectations": {
            "x": bloch["x"],
            "y": bloch["y"],
            "z": bloch["z"],
        },
        "norm_squared": norm_sq,
        "is_normalized": bool(abs(norm_sq - 1.0) < 1e-9),
        "density_matrix": serialize_matrix(rho),
        "dirac": f"|ψ⟩ = ({_format_complex(alpha, 3)})|0⟩ + ({_format_complex(beta, 3)})|1⟩",
    }


def _detect_basis_label(theta: float, phi: float, tol: float = 0.03) -> str:
    if theta < tol:
        return "|0⟩"
    if abs(theta - math.pi) < tol:
        return "|1⟩"
    if abs(theta - math.pi / 2.0) < tol:
        phi_mod = phi % (2.0 * math.pi)
        if phi_mod < tol or abs(phi_mod - 2.0 * math.pi) < tol:
            return "|+⟩"
        if abs(phi_mod - math.pi) < tol:
            return "|-⟩"
        if abs(phi_mod - math.pi / 2.0) < tol:
            return "|+i⟩"
        if abs(phi_mod - 3.0 * math.pi / 2.0) < tol:
            return "|-i⟩"
    return "Custom State"


STATE_PRESETS: dict[str, tuple[float, float]] = {
    "|0⟩": (0.0, 0.0),
    "|1⟩": (math.pi, 0.0),
    "|+⟩": (math.pi / 2.0, 0.0),
    "|-⟩": (math.pi / 2.0, math.pi),
    "|+i⟩": (math.pi / 2.0, math.pi / 2.0),
    "|-i⟩": (math.pi / 2.0, 3.0 * math.pi / 2.0),
}
