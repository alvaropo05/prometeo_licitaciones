"""
base_datos.py
=============
Fuente única del esquema SQLite del proyecto Prometeo.

Exporta `inicializar_esquema(conn)`, que crea o migra las tablas sobre una
conexión ya abierta. El resto del código (db.py) debe llamar a esta función
en lugar de definir su propio CREATE TABLE.

Uso directo (crea licitaciones.db en el directorio de trabajo):
    python base_datos.py
"""

import sqlite3


def inicializar_esquema(conn):
    """Crea o actualiza las tablas `licitaciones`, `comunicaciones` y `correos_procesados`.

    Puede llamarse sobre una BD ya existente: los CREATE TABLE usan
    IF NOT EXISTS y las migraciones ignoran columnas que ya existan.

    Args:
        conn (sqlite3.Connection): Conexión abierta a la base de datos.
    """
    cursor = conn.cursor()

    # -----------------------------------------------------------------------
    # Tabla: licitaciones
    # -----------------------------------------------------------------------
    # Almacena los datos principales de cada licitación pública.
    #
    # Columnas:
    #   id             – Clave primaria autoincremental.
    #   codigo         – Identificador único de la licitación (ej. código PLACE).
    #   expediente     – Número de expediente administrativo.
    #   tema           – Categoría o tipo de licitación.
    #   fecha          – Fecha de la licitación.
    #   fmodif         – Fecha de la última modificación del registro.
    #   descrip        – Descripción del objeto del contrato.
    #   contrato       – Tipo de contrato (obras, servicios, suministros…).
    #   forma          – Forma de adjudicación (abierto, restringido…).
    #   variantes      – Indica si se admiten variantes en la oferta.
    #   garantia       – Condiciones de garantía exigidas.
    #   plazoejec      – Plazo de ejecución del contrato.
    #   clasifica      – Clasificación empresarial requerida.
    #   info_aper      – Información sobre el acto de apertura de plicas.
    #   licita         – Datos adicionales sobre la licitación.
    #   organismo      – Organismo contratante.
    #   administra     – Administración a la que pertenece el organismo.
    #   imp_euros      – Importe del contrato en euros (sin IVA o con IVA según fuente).
    #   area           – Área temática o sectorial de la licitación.
    #   f_publi        – Fecha de publicación en el boletín/plataforma.
    #   f_limite       – Fecha límite de presentación de ofertas.
    #   f_aper         – Fecha de apertura de plicas.
    #   modificada     – TRUE si la licitación ha sido modificada respecto al anuncio original.
    #   ampliada       – TRUE si se ha ampliado el plazo de presentación.
    #   enlace         – URL directa a la ficha de la licitación.
    #   webinfo        – URL con información adicional del organismo o proyecto.
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS licitaciones (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            codigo         TEXT UNIQUE,
            expediente     TEXT,
            tema           TEXT,
            fecha          DATE,
            fmodif         DATE,
            descrip        TEXT,
            contrato       TEXT,
            forma          TEXT,
            variantes      TEXT,
            garantia       TEXT,
            plazoejec      TEXT,
            clasifica      TEXT,
            info_aper      TEXT,
            licita         TEXT,
            organismo      TEXT,
            administra     TEXT,
            imp_euros      REAL,
            area           TEXT,
            f_publi        DATE,
            f_limite       DATE,
            f_aper         DATE,
            modificada     BOOLEAN,
            ampliada       BOOLEAN,
            enlace         TEXT,
            webinfo        TEXT
        )
    """)

    # -----------------------------------------------------------------------
    # Tabla: comunicaciones
    # -----------------------------------------------------------------------
    # Registra las comunicaciones o actualizaciones asociadas a una licitación.
    # Una licitación puede tener múltiples comunicaciones (N:1 con licitaciones).
    #
    # Columnas:
    #   id                – Clave primaria autoincremental.
    #   codigo_licitacion – FK que referencia licitaciones.codigo.
    #   tipo_comunicacion – Clasificación: 'Licitación', 'Modificación' o 'Anuncio Previo'.
    #   publica           – Fecha de publicación de la comunicación.
    #   limite            – Fecha límite indicada en la comunicación.
    #   apertura          – Fecha de apertura indicada en la comunicación.
    #   observaciones     – Texto libre con observaciones relevantes.
    #   info              – Información general de la comunicación.
    #   info_presentar    – Instrucciones sobre cómo y dónde presentar la documentación.
    #
    # La restricción UNIQUE evita insertar la misma comunicación dos veces.
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS comunicaciones (
            id                INTEGER PRIMARY KEY AUTOINCREMENT,
            codigo_licitacion TEXT,
            tipo_comunicacion TEXT,
            publica           DATE,
            limite            DATE,
            apertura          DATE,
            observaciones     TEXT,
            info              TEXT,
            info_presentar    TEXT,
            FOREIGN KEY (codigo_licitacion) REFERENCES licitaciones(codigo),
            UNIQUE (codigo_licitacion, publica, observaciones)
        )
    """)

    # -----------------------------------------------------------------------
    # Tabla: correos_procesados
    # -----------------------------------------------------------------------
    # Almacena los UIDs IMAP de correos ya procesados para evitar reprocesarlos
    # incluso si el usuario los lee/marca manualmente en Gmail.
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS correos_procesados (
            uid           TEXT PRIMARY KEY,
            fecha_proceso TEXT NOT NULL
        )
    """)

    # -----------------------------------------------------------------------
    # Índices
    # -----------------------------------------------------------------------
    # codigo en licitaciones ya tiene índice implícito por la restricción UNIQUE.
    # Añadimos índices en las columnas más consultadas.
    cursor.execute("""
        CREATE INDEX IF NOT EXISTS idx_comunicaciones_codigo
        ON comunicaciones (codigo_licitacion)
    """)
    cursor.execute("""
        CREATE INDEX IF NOT EXISTS idx_licitaciones_fecha
        ON licitaciones (fecha)
    """)
    cursor.execute("""
        CREATE INDEX IF NOT EXISTS idx_licitaciones_f_limite
        ON licitaciones (f_limite)
    """)

    # -----------------------------------------------------------------------
    # Migración: columnas opcionales añadidas después de la versión inicial
    # -----------------------------------------------------------------------
    for col in ['variantes', 'garantia', 'plazoejec', 'clasifica', 'info_aper', 'licita']:
        try:
            cursor.execute(f"ALTER TABLE licitaciones ADD COLUMN {col} TEXT")
        except sqlite3.OperationalError:
            pass

    # -----------------------------------------------------------------------
    # Migración: renombrar columnas con nombres antiguos
    # -----------------------------------------------------------------------
    _renombres_licitaciones = {
        'categoria':      'tema',
        'administracion': 'administra',
        'importe_euros':  'imp_euros',
        'f_apertura':     'f_aper',
    }
    cursor.execute("PRAGMA table_info(licitaciones)")
    cols_lic = {row[1] for row in cursor.fetchall()}
    for viejo, nuevo in _renombres_licitaciones.items():
        if viejo in cols_lic and nuevo not in cols_lic:
            cursor.execute(f"ALTER TABLE licitaciones RENAME COLUMN {viejo} TO {nuevo}")

    # -----------------------------------------------------------------------
    # Migración: añadir tipo_comunicacion a comunicaciones si no existe
    # -----------------------------------------------------------------------
    cursor.execute("PRAGMA table_info(comunicaciones)")
    cols_com = {row[1] for row in cursor.fetchall()}
    if 'tipo_comunicacion' not in cols_com:
        cursor.execute("ALTER TABLE comunicaciones ADD COLUMN tipo_comunicacion TEXT")

    # -----------------------------------------------------------------------
    # Migración: limpiar duplicados en comunicaciones causados por NULL en
    # observaciones (SQLite trata NULL != NULL en UNIQUE, por lo que
    # INSERT OR IGNORE no evitaba duplicados cuando observaciones era NULL).
    # 1. Normalizar NULL → '' para que el UNIQUE funcione en adelante.
    # 2. Eliminar filas duplicadas conservando solo la de menor id.
    # -----------------------------------------------------------------------
    # Solo ejecutar si aún quedan NULLs (migración ya aplicada en arranques anteriores).
    null_count = cursor.execute(
        "SELECT COUNT(*) FROM comunicaciones WHERE observaciones IS NULL"
    ).fetchone()[0]
    if null_count > 0:
        cursor.execute("""
            DELETE FROM comunicaciones
            WHERE id NOT IN (
                SELECT MIN(id)
                FROM comunicaciones
                GROUP BY codigo_licitacion, publica, COALESCE(observaciones, '')
            )
        """)
        cursor.execute("UPDATE comunicaciones SET observaciones = '' WHERE observaciones IS NULL")

    # -----------------------------------------------------------------------
    # Tabla: logs
    # -----------------------------------------------------------------------
    # Registro centralizado de actividad de la aplicación visible en la UI.
    # Los campos nombre_fichero, filas y cpv solo se rellenan en importaciones XML.
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS logs (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp      TEXT    NOT NULL,
            nivel          TEXT    NOT NULL,
            modulo         TEXT    NOT NULL,
            mensaje        TEXT    NOT NULL,
            nombre_fichero TEXT,
            filas          INTEGER,
            cpv            TEXT
        )
    """)
    cursor.execute("""
        CREATE INDEX IF NOT EXISTS idx_logs_timestamp ON logs (timestamp DESC)
    """)
    cursor.execute("""
        CREATE INDEX IF NOT EXISTS idx_logs_nivel ON logs (nivel)
    """)

    # -----------------------------------------------------------------------
    # Migración: columna estado para el tablero Kanban
    # -----------------------------------------------------------------------
    try:
        cursor.execute(
            "ALTER TABLE licitaciones ADD COLUMN estado TEXT NOT NULL DEFAULT 'recibida'"
        )
    except sqlite3.OperationalError:
        pass  # columna ya existe

    cursor.execute("""
        CREATE INDEX IF NOT EXISTS idx_licitaciones_estado
        ON licitaciones (estado)
    """)

    conn.commit()


if __name__ == '__main__':
    conn = sqlite3.connect('licitaciones.db')
    inicializar_esquema(conn)
    conn.close()
    print("Base de datos y tablas creadas/actualizadas exitosamente.")
