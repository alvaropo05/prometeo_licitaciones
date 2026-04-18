"""
db_log_handler.py
=================
Custom logging.Handler que persiste entradas de log en la tabla `logs` de SQLite.

Uso:
    from db_log_handler import DBLogHandler
    logging.getLogger().addHandler(DBLogHandler())

Solo guarda niveles >= INFO para no saturar la BD con mensajes DEBUG.
Soporta campos extra en el LogRecord: nombre_fichero, filas, cpv.
"""

import logging
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path

_DB = Path(__file__).parent / "licitaciones.db"


class DBLogHandler(logging.Handler):
    """Handler que escribe en la tabla `logs` de SQLite con commits en lote."""

    def __init__(self, db_path: Path | None = None):
        super().__init__(level=logging.INFO)
        self._db = db_path or _DB
        self._lock = threading.Lock()
        self._conn = sqlite3.connect(str(self._db), check_same_thread=False)
        self._conn.isolation_level = None  # autocommit: cada INSERT se cierra inmediatamente
        self._conn.execute("PRAGMA journal_mode=WAL")

    def _reconnect(self) -> None:
        try:
            self._conn.close()
        except Exception:
            pass
        self._conn = sqlite3.connect(str(self._db), check_same_thread=False)
        self._conn.isolation_level = None
        self._conn.execute("PRAGMA journal_mode=WAL")

    def emit(self, record: logging.LogRecord) -> None:
        try:
            ts = datetime.fromtimestamp(record.created, tz=timezone.utc).strftime(
                "%Y-%m-%d %H:%M:%S"
            )
            nombre_fichero = getattr(record, "nombre_fichero", None)
            filas = getattr(record, "filas", None)
            cpv = getattr(record, "cpv", None)
            msg = record.getMessage()
            with self._lock:
                try:
                    self._conn.execute(
                        """
                        INSERT INTO logs (timestamp, nivel, modulo, mensaje, nombre_fichero, filas, cpv)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        """,
                        (ts, record.levelname, record.name, msg, nombre_fichero, filas, cpv),
                    )
                except sqlite3.DatabaseError:
                    self._reconnect()
                    self._conn.execute(
                        """
                        INSERT INTO logs (timestamp, nivel, modulo, mensaje, nombre_fichero, filas, cpv)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        """,
                        (ts, record.levelname, record.name, msg, nombre_fichero, filas, cpv),
                    )
        except Exception:
            self.handleError(record)

    def close(self) -> None:
        try:
            self._conn.close()
        except Exception:
            pass
        super().close()
