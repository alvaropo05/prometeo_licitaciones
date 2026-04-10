"""
db.py — Capa de acceso a datos para la base de datos SQLite de licitaciones.

Proporciona funciones sobre las tablas `licitaciones` y `comunicaciones`,
así como una utilidad de migración para añadir columnas nuevas.

El esquema de las tablas está centralizado en base_datos.py.
"""

import logging
import sqlite3

from base_datos import inicializar_esquema

# Ruta al fichero de base de datos SQLite.
DB = 'licitaciones.db'

logger = logging.getLogger(__name__)


def conectar():
    """Abre y devuelve una conexión a la base de datos SQLite."""
    return sqlite3.connect(DB)


def inicializar_bd():
    """Crea o migra las tablas delegando en base_datos.inicializar_esquema."""
    conn = conectar()
    inicializar_esquema(conn)
    conn.close()


def migrar_bd(campos_licitacion):
    """Añade a la tabla `licitaciones` las columnas que aún no existan.

    Compara los nombres de columna recibidos contra el esquema actual y ejecuta
    un ALTER TABLE por cada columna ausente. Amplia el modelo de
    datos sin recrear la base de datos.

    Args:
        campos_licitacion (iterable): Nombres de columna que deben existir
            en la tabla licitaciones.
    """
    conn = conectar()
    cursor = conn.cursor()
    cursor.execute("PRAGMA table_info(licitaciones)")
    columnas_existentes = [row[1] for row in cursor.fetchall()]

    columnas_añadidas = []
    for columna in campos_licitacion:
        if columna not in columnas_existentes:
            cursor.execute(f"ALTER TABLE licitaciones ADD COLUMN {columna} TEXT")
            columnas_añadidas.append(columna)

    if columnas_añadidas:
        logger.info("Columnas añadidas a la BD: %s", ', '.join(columnas_añadidas))

    conn.commit()
    conn.close()


def migrar_tipo_comunicacion():
    """Obsoleta: la migración está integrada en base_datos.inicializar_esquema."""


def licitacion_existe(codigo):
    """Comprueba si ya existe una licitación con el código dado.

    Args:
        codigo (str): Código identificador de la licitación.

    Returns:
        bool: True si la licitación existe, False en caso contrario.
    """
    conn = conectar()
    cursor = conn.cursor()
    cursor.execute("SELECT 1 FROM licitaciones WHERE codigo = ?", (codigo,))
    existe = cursor.fetchone() is not None
    conn.close()
    return existe


def actualizar_licitacion(codigo, campos_licitacion):
    """Actualiza los campos de una licitación existente.

    Args:
        codigo (str): Código identificador de la licitación a actualizar.
        campos_licitacion (dict): Diccionario {columna: valor} con los campos
            a modificar.
    """
    conn = conectar()
    cursor = conn.cursor()
    columnas = ', '.join([f"{col} = ?" for col in campos_licitacion.keys()])
    valores = list(campos_licitacion.values()) + [codigo]
    cursor.execute(f"UPDATE licitaciones SET {columnas} WHERE codigo = ?", valores)
    conn.commit()
    conn.close()


def insertar_licitacion(codigo, campos_licitacion):
    """Inserta una nueva licitación en la base de datos.

    Args:
        codigo (str): Código identificador único de la licitación.
        campos_licitacion (dict): Diccionario {columna: valor} con el resto de
            campos a almacenar.
    """
    conn = conectar()
    cursor = conn.cursor()
    columnas = ', '.join(['codigo'] + list(campos_licitacion.keys()))
    placeholders = ', '.join(['?'] * (len(campos_licitacion) + 1))
    valores = [codigo] + list(campos_licitacion.values())
    cursor.execute(f"INSERT INTO licitaciones ({columnas}) VALUES ({placeholders})", valores)
    conn.commit()
    conn.close()


def insertar_comunicacion(datos_comunicacion):
    """Inserta un registro en la tabla `comunicaciones` si no existe ya uno igual.

    Usa INSERT OR IGNORE para evitar duplicados: una comunicación se considera
    duplicada si coinciden codigo_licitacion, publica y observaciones.

    Args:
        datos_comunicacion (tuple): Tupla con los valores en el orden:
            (codigo_licitacion, tipo_comunicacion, publica, limite, apertura,
             observaciones, info, info_presentar).
    """
    conn = conectar()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT OR IGNORE INTO comunicaciones (
            codigo_licitacion, tipo_comunicacion, publica, limite, apertura,
            observaciones, info, info_presentar
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, datos_comunicacion)
    conn.commit()
    conn.close()


def migrar_comunicaciones_unique():
    """Obsoleta: la migración está integrada en base_datos.inicializar_esquema."""
