"""
db.py — Capa de acceso a datos para la base de datos SQLite de licitaciones.

Proporciona funciones sobre las tablas `licitaciones` y `comunicaciones`,
así como una utilidad de migración para añadir columnas nuevas.

El esquema de las tablas está centralizado en base_datos.py.
"""

import logging
import re
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

from base_datos import inicializar_esquema

DB = str(Path(__file__).parent / 'licitaciones.db')

logger = logging.getLogger(__name__)

_COL_RE = re.compile(r'^[a-z_][a-z0-9_]*$')


def _validate_col(name: str) -> str:
    """Valida que un nombre de columna solo contenga caracteres seguros."""
    if not _COL_RE.match(name):
        raise ValueError(f"Nombre de columna no permitido: {name!r}")
    return name


@contextmanager
def _db():
    conn = sqlite3.connect(DB)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


@contextmanager
def open_conn(path: str | None = None):
    """Context manager para consultas con acceso por nombre de columna.

    Usa row_factory=sqlite3.Row. No hace commit automático; el llamador
    es responsable de hacer conn.commit() si escribe datos.
    """
    conn = sqlite3.connect(path or DB)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def conectar():
    """Abre y devuelve una conexión a la base de datos SQLite."""
    return sqlite3.connect(DB)


def inicializar_bd():
    """Crea o migra las tablas delegando en base_datos.inicializar_esquema."""
    with _db() as conn:
        inicializar_esquema(conn)


def migrar_bd(campos_licitacion):
    """Añade a la tabla `licitaciones` las columnas que aún no existan.

    Compara los nombres de columna recibidos contra el esquema actual y ejecuta
    un ALTER TABLE por cada columna ausente. Amplia el modelo de
    datos sin recrear la base de datos.

    Args:
        campos_licitacion (iterable): Nombres de columna que deben existir
            en la tabla licitaciones.
    """
    with _db() as conn:
        columnas_existentes = {
            row[1] for row in conn.execute("PRAGMA table_info(licitaciones)").fetchall()
        }

        columnas_añadidas = []
        for columna in campos_licitacion:
            if columna not in columnas_existentes:
                conn.execute(f"ALTER TABLE licitaciones ADD COLUMN {_validate_col(columna)} TEXT")
                columnas_añadidas.append(columna)

        if columnas_añadidas:
            logger.info("Columnas añadidas a la BD: %s", ', '.join(columnas_añadidas))


def licitacion_existe(codigo):
    """Comprueba si ya existe una licitación con el código dado.

    Args:
        codigo (str): Código identificador de la licitación.

    Returns:
        bool: True si la licitación existe, False en caso contrario.
    """
    with _db() as conn:
        return conn.execute(
            "SELECT 1 FROM licitaciones WHERE codigo = ?", (codigo,)
        ).fetchone() is not None


def actualizar_licitacion(codigo, campos_licitacion):
    """Actualiza los campos de una licitación existente.

    Args:
        codigo (str): Código identificador de la licitación a actualizar.
        campos_licitacion (dict): Diccionario {columna: valor} con los campos
            a modificar.
    """
    with _db() as conn:
        columnas = ', '.join([f"{_validate_col(col)} = ?" for col in campos_licitacion.keys()])
        valores = list(campos_licitacion.values()) + [codigo]
        conn.execute(f"UPDATE licitaciones SET {columnas} WHERE codigo = ?", valores)


def insertar_licitacion(codigo, campos_licitacion):
    """Inserta una nueva licitación en la base de datos.

    Args:
        codigo (str): Código identificador único de la licitación.
        campos_licitacion (dict): Diccionario {columna: valor} con el resto de
            campos a almacenar.
    """
    with _db() as conn:
        columnas = ', '.join(['codigo'] + list(campos_licitacion.keys()))
        placeholders = ', '.join(['?'] * (len(campos_licitacion) + 1))
        valores = [codigo] + list(campos_licitacion.values())
        conn.execute(f"INSERT INTO licitaciones ({columnas}) VALUES ({placeholders})", valores)


def uid_procesado(uid: str) -> bool:
    """Retorna True si el UID IMAP ya fue procesado."""
    with _db() as conn:
        return conn.execute(
            "SELECT 1 FROM correos_procesados WHERE uid = ?", (uid,)
        ).fetchone() is not None


def registrar_uid(uid: str) -> None:
    """Guarda el UID IMAP como procesado con timestamp UTC actual."""
    with _db() as conn:
        conn.execute(
            "INSERT OR IGNORE INTO correos_procesados (uid, fecha_proceso) VALUES (?, ?)",
            (uid, datetime.now(timezone.utc).isoformat()),
        )


def insertar_comunicacion(datos_comunicacion):
    """Inserta un registro en la tabla `comunicaciones` si no existe ya uno igual.

    Usa INSERT OR IGNORE para evitar duplicados: una comunicación se considera
    duplicada si coinciden codigo_licitacion, publica y observaciones.

    NOTA: observaciones NULL se normaliza a '' porque SQLite trata NULL != NULL
    en restricciones UNIQUE, lo que haría fallar la deduplicación.

    Args:
        datos_comunicacion (tuple): Tupla con los valores en el orden:
            (codigo_licitacion, tipo_comunicacion, publica, limite, apertura,
             observaciones, info, info_presentar).
    """
    # Índice 5 = observaciones; normalizar None → '' para que UNIQUE funcione
    datos = list(datos_comunicacion)
    datos[5] = datos[5] if datos[5] is not None else ''
    with _db() as conn:
        conn.execute("""
            INSERT OR IGNORE INTO comunicaciones (
                codigo_licitacion, tipo_comunicacion, publica, limite, apertura,
                observaciones, info, info_presentar
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, datos)
