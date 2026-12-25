"""SQLite database initialization and connection management for QuantumLink."""

from __future__ import annotations

import sqlite3
from pathlib import Path
from typing import Iterator
from contextlib import contextmanager

DB_PATH = Path(__file__).resolve().parent.parent / "quantumlink.db"


def get_db_path() -> Path:
    return DB_PATH


def init_db(db_path: Path | None = None) -> None:
    """Create database tables if they do not already exist."""
    path = db_path or DB_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS experiments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                experiment_type TEXT NOT NULL DEFAULT 'teleportation',
                created_at TEXT NOT NULL,
                theta REAL,
                phi REAL,
                shots INTEGER NOT NULL DEFAULT 1024,
                mode TEXT NOT NULL DEFAULT 'ideal',
                depolarizing_1q REAL NOT NULL DEFAULT 0.0,
                depolarizing_2q REAL NOT NULL DEFAULT 0.0,
                readout_error REAL NOT NULL DEFAULT 0.0,
                fidelity REAL,
                success INTEGER NOT NULL DEFAULT 0,
                num_trials INTEGER NOT NULL DEFAULT 1,
                parameters_json TEXT NOT NULL,
                results_json TEXT NOT NULL,
                notes TEXT DEFAULT ''
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_experiments_created_at ON experiments(created_at DESC)"
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_experiments_type ON experiments(experiment_type)"
        )
        conn.commit()


@contextmanager
def get_connection(db_path: Path | None = None) -> Iterator[sqlite3.Connection]:
    """Yield a SQLite connection configured with Row factory."""
    path = db_path or DB_PATH
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
