"""
Prometeo FastAPI backend — exposes licitaciones.db via REST.
Run: uvicorn api:app --reload --host 127.0.0.1 --port <PORT>
"""
from __future__ import annotations

import asyncio
import logging
import sqlite3
import time
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager, contextmanager
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Path as FPath, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from base_datos import inicializar_esquema
from db_log_handler import DBLogHandler
import leer_correo_gmail

# ---------------------------------------------------------------------------
# Configuración
# ---------------------------------------------------------------------------

DB = Path(__file__).parent / "licitaciones.db"
PORT = 8001
FRONTEND_PORT = 5173
FRONTEND_ORIGINS = [
    f"http://localhost:{FRONTEND_PORT}",
    f"http://127.0.0.1:{FRONTEND_PORT}",
]
MAX_PAGE_SIZE = 200
_SORT_COLS = frozenset({"f_publi", "f_limite", "f_aper", "imp_euros", "organismo", "contrato", "codigo"})
_TOP10_COLS = frozenset({"contrato", "area", "organismo"})

logger = logging.getLogger(__name__)
_sync_lock = asyncio.Lock()
_sync_executor = ThreadPoolExecutor(max_workers=1)
_last_sync: SyncStatus | None = None


# ---------------------------------------------------------------------------
# Migración del esquema al arranque
# ---------------------------------------------------------------------------

_db_log_handler: DBLogHandler | None = None


def _ensure_schema() -> None:
    """Garantiza que el esquema está al día y que existen los índices necesarios."""
    global _db_log_handler
    index_cols = (
        ("idx_area", "area"),
        ("idx_contrato", "contrato"),
        ("idx_f_limite", "f_limite"),
        ("idx_f_publi", "f_publi"),
    )
    with sqlite3.connect(DB) as conn:
        inicializar_esquema(conn)
        for idx, col in index_cols:
            conn.execute(f"CREATE INDEX IF NOT EXISTS {idx} ON licitaciones({col})")

    if _db_log_handler is None:
        _db_log_handler = DBLogHandler(DB)
        logging.getLogger().addHandler(_db_log_handler)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Ciclo de vida de la aplicación: ejecuta la migración antes de servir."""
    _ensure_schema()
    yield


# ---------------------------------------------------------------------------
# Aplicación FastAPI
# ---------------------------------------------------------------------------

app = FastAPI(title="Prometeo API", lifespan=lifespan)

# Permite peticiones desde el frontend de desarrollo (Vite en FRONTEND_PORT)
app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["Content-Type", "Authorization", "Accept"],
)


# ---------------------------------------------------------------------------
# Modelos Pydantic
# ---------------------------------------------------------------------------

class LicitacionListItem(BaseModel):
    """Campos mínimos que se devuelven en el listado paginado."""
    codigo: str
    expediente: str | None = None
    descrip: str | None = None
    contrato: str | None = None
    organismo: str | None = None
    imp_euros: float | None = None
    area: str | None = None
    f_publi: str | None = None    # Fecha de publicación (YYYY-MM-DD)
    f_limite: str | None = None   # Fecha límite de presentación
    f_aper: str | None = None     # Fecha de apertura de ofertas
    modificada: str | None = None
    ampliada: str | None = None
    enlace: str | None = None
    estado: str = 'recibida'


class LicitacionDetail(LicitacionListItem):
    """Extiende LicitacionListItem con los campos de detalle completo."""
    tema: str | None = None
    fecha: str | None = None
    fmodif: str | None = None
    forma: str | None = None
    variantes: str | None = None
    garantia: str | None = None
    plazoejec: str | None = None
    clasifica: str | None = None
    info_aper: str | None = None
    licita: str | None = None
    administra: str | None = None
    webinfo: str | None = None


class Comunicacion(BaseModel):
    """Representa una comunicación oficial asociada a una licitación."""
    id: int
    codigo_licitacion: str
    tipo_comunicacion: str | None = None  # Columna añadida por migración
    publica: str | None = None
    limite: str | None = None
    apertura: str | None = None
    observaciones: str | None = None
    info: str | None = None
    info_presentar: str | None = None


class LicitacionesResponse(BaseModel):
    """Envoltorio de respuesta paginada para el listado de licitaciones."""
    total: int        # Total de registros que coinciden con el filtro
    page: int         # Página actual (empieza en 1)
    page_size: int    # Registros por página
    items: list[LicitacionListItem]


class KanbanResponse(BaseModel):
    """Licitaciones agrupadas por estado para el tablero Kanban."""
    recibida: list[LicitacionListItem] = []
    en_analisis: list[LicitacionListItem] = []
    en_preparacion: list[LicitacionListItem] = []
    presentada: list[LicitacionListItem] = []
    cancelada: list[LicitacionListItem] = []


class DashboardStats(BaseModel):
    """Estadísticas agregadas para el panel de control."""
    total_licitaciones: int
    importe_total: float
    organismos_distintos: int
    activas: int                  # Licitaciones cuya f_limite >= hoy
    total_comunicaciones: int     # Total de comunicaciones en la BD
    por_contrato: list[dict]      # Top 10 tipos de contrato
    por_area: list[dict]          # Top 10 áreas
    por_mes: list[dict]           # Evolución mensual de publicaciones
    top_organismos: list[dict]    # Top 10 organismos por número de licitaciones


class SyncStatus(BaseModel):
    """Resultado de la sincronización de correo."""
    status: Literal["ok", "sin_correos", "bloqueado", "error"]
    message: str = ""


ESTADOS_VALIDOS = frozenset({
    'recibida', 'en_analisis', 'en_preparacion', 'presentada', 'cancelada'
})

TRANSICIONES_VALIDAS: dict[str, frozenset[str]] = {
    'recibida':       frozenset({'en_analisis', 'cancelada'}),
    'en_analisis':    frozenset({'en_preparacion', 'cancelada'}),
    'en_preparacion': frozenset({'presentada', 'cancelada'}),
    'presentada':     frozenset({'cancelada'}),
    'cancelada':      frozenset({'recibida'}),
}


class EstadoUpdate(BaseModel):
    """Body del PATCH /api/licitaciones/{codigo}/estado."""
    estado: str


class LogEntry(BaseModel):
    """Entrada del log de actividad de la aplicación."""
    id: int
    timestamp: str
    nivel: str
    modulo: str
    mensaje: str
    nombre_fichero: str | None = None
    filas: int | None = None
    cpv: str | None = None


# ---------------------------------------------------------------------------
# Utilidades internas
# ---------------------------------------------------------------------------

@contextmanager
def _conn():
    """Context manager que abre una conexión SQLite y la cierra al salir."""
    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def _float_or_none(value) -> float | None:
    """Convierte un valor a float manejando el formato numérico español.

    Ejemplos:
        "1.234,56"  → 1234.56   (punto como separador de miles, coma decimal)
        None        → None
        "abc"       → None      (valor no parseable)
    """
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    try:
        clean = str(value).replace(".", "").replace(",", ".")
        return float(clean)
    except (ValueError, TypeError):
        return None


def _row_to_dict(row: sqlite3.Row) -> dict:
    """Convierte una fila SQLite en un dict listo para Pydantic."""
    d = dict(row)
    if "imp_euros" in d:
        d["imp_euros"] = _float_or_none(d["imp_euros"])
    for col in ("modificada", "ampliada"):
        if col in d and isinstance(d[col], int):
            d[col] = str(d[col])
    return d


def _top10(conn: sqlite3.Connection, col: str, key: str = "name", val: str = "value") -> list[dict]:
    """Devuelve el top-10 de una columna por número de licitaciones."""
    if col not in _TOP10_COLS:
        raise ValueError(f"Columna no permitida para top-10: {col}")
    rows = conn.execute(
        f"SELECT {col}, COUNT(*) as cnt FROM licitaciones"
        f" WHERE {col} IS NOT NULL GROUP BY {col} ORDER BY cnt DESC LIMIT 10"
    ).fetchall()
    return [{key: r[0], val: r[1]} for r in rows]


# ---------------------------------------------------------------------------
# Consultas con caché y helpers de construcción de queries
# ---------------------------------------------------------------------------

_DISTINCT_CACHE: dict[str, tuple[list[str], float]] = {}
_DISTINCT_TTL = 300.0  # seconds; refreshes after new XML imports


_DISTINCT_COLS = frozenset({"area", "contrato"})


def _query_distinct(col: str) -> list[str]:
    if col not in _DISTINCT_COLS:
        raise ValueError(f"Columna no permitida para distinct: {col}")
    now = time.monotonic()
    cached = _DISTINCT_CACHE.get(col)
    if cached is None or now - cached[1] > _DISTINCT_TTL:
        with _conn() as conn:
            rows = conn.execute(
                f"SELECT DISTINCT {col} FROM licitaciones WHERE {col} IS NOT NULL ORDER BY {col}"
            ).fetchall()
        _DISTINCT_CACHE[col] = ([r[0] for r in rows], now)
    return _DISTINCT_CACHE[col][0]


def _build_where(
    q: str | None,
    area: str | None,
    contrato: str | None,
    solo_activas: bool,
) -> tuple[str, list]:
    """Construye la cláusula WHERE y los parámetros para el listado de licitaciones."""
    conditions: list[str] = []
    params: list = []
    if q:
        term = f"%{q.lower()}%"
        conditions.append(
            "(LOWER(descrip) LIKE ? OR LOWER(organismo) LIKE ? OR LOWER(codigo) LIKE ?)"
        )
        params.extend([term, term, term])
    if area:
        conditions.append("area = ?")
        params.append(area)
    if contrato:
        conditions.append("contrato = ?")
        params.append(contrato)
    if solo_activas:
        conditions.append("f_limite >= date('now')")
    where = ("WHERE " + " AND ".join(conditions)) if conditions else ""
    return where, params


def _build_order(sort_by: str, order: str) -> str:
    """Construye la cláusula ORDER BY validada contra la allowlist."""
    col = sort_by if sort_by in _SORT_COLS else "f_publi"
    dir_ = "DESC" if order.lower() == "desc" else "ASC"
    return f"ORDER BY {col} {dir_} NULLS LAST"


# ---------------------------------------------------------------------------
# Rutas — las rutas meta DEBEN ir antes de /{codigo} para evitar colisiones
# ---------------------------------------------------------------------------

@app.get("/api/licitaciones/meta/areas")
def get_areas():
    """Devuelve la lista de áreas únicas disponibles en la BD."""
    return {"areas": _query_distinct("area")}


@app.get("/api/licitaciones/meta/contratos")
def get_contratos():
    """Devuelve la lista de tipos de contrato únicos disponibles en la BD."""
    return {"contratos": _query_distinct("contrato")}


@app.get("/api/licitaciones", response_model=LicitacionesResponse)
def list_licitaciones(
    q: str | None = Query(None),
    area: str | None = Query(None),
    contrato: str | None = Query(None),
    solo_activas: bool = Query(False),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=MAX_PAGE_SIZE),
    sort_by: str = Query("f_publi"),
    order: Literal["asc", "desc"] = Query("desc"),
):
    """Lista licitaciones con filtros opcionales, paginación y ordenación."""
    where, params = _build_where(q, area, contrato, solo_activas)
    order_clause = _build_order(sort_by, order)
    offset = (page - 1) * page_size
    with _conn() as conn:
        total = conn.execute(
            f"SELECT COUNT(*) FROM licitaciones {where}", params
        ).fetchone()[0]
        rows = conn.execute(
            f"""
            SELECT codigo, expediente, descrip, contrato, organismo, imp_euros,
                   area, f_publi, f_limite, f_aper, modificada, ampliada, enlace, estado
            FROM licitaciones {where}
            {order_clause}
            LIMIT ? OFFSET ?
            """,
            params + [page_size, offset],
        ).fetchall()
    return LicitacionesResponse(
        total=total,
        page=page,
        page_size=page_size,
        items=[LicitacionListItem(**_row_to_dict(r)) for r in rows],
    )


@app.get("/api/licitaciones/{codigo}/comunicaciones", response_model=list[Comunicacion])
def get_comunicaciones(codigo: str = FPath(...)):
    """Devuelve todas las comunicaciones de una licitación ordenadas por fecha descendente."""
    with _conn() as conn:
        rows = conn.execute(
            "SELECT * FROM comunicaciones WHERE codigo_licitacion = ? ORDER BY publica DESC",
            (codigo,),
        ).fetchall()
    return [Comunicacion(**dict(r)) for r in rows]


@app.get("/api/licitaciones/kanban", response_model=KanbanResponse)
def get_kanban():
    """Devuelve todas las licitaciones agrupadas por estado para el tablero Kanban."""
    with _conn() as conn:
        rows = conn.execute(
            """
            SELECT codigo, expediente, descrip, contrato, organismo, imp_euros,
                   area, f_publi, f_limite, f_aper, modificada, ampliada, enlace, estado
            FROM licitaciones
            ORDER BY f_publi DESC NULLS LAST
            """
        ).fetchall()
    grupos: dict[str, list] = {
        'recibida': [], 'en_analisis': [], 'en_preparacion': [],
        'presentada': [], 'cancelada': [],
    }
    for row in rows:
        item = LicitacionListItem(**_row_to_dict(row))
        grupos.get(item.estado, grupos['recibida']).append(item)
    return KanbanResponse(**grupos)


@app.patch("/api/licitaciones/{codigo}/estado")
def patch_estado(body: EstadoUpdate, codigo: str = FPath(...)):
    """Actualiza el estado de una licitación validando que la transición sea legal."""
    nuevo = body.estado
    if nuevo not in ESTADOS_VALIDOS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Estado '{nuevo}' no válido. Opciones: {sorted(ESTADOS_VALIDOS)}",
        )
    with _conn() as conn:
        row = conn.execute(
            "SELECT estado FROM licitaciones WHERE codigo = ?", (codigo,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Licitación no encontrada")
        actual = row["estado"] or "recibida"
        if nuevo not in TRANSICIONES_VALIDAS.get(actual, frozenset()):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Transición '{actual}' → '{nuevo}' no permitida",
            )
        conn.execute(
            "UPDATE licitaciones SET estado = ? WHERE codigo = ?", (nuevo, codigo)
        )
        conn.commit()
    return {"estado": nuevo}


@app.get("/api/licitaciones/{codigo}", response_model=LicitacionDetail)
def get_licitacion(codigo: str = FPath(...)):
    """Devuelve el detalle completo de una licitación por su código."""
    with _conn() as conn:
        row = conn.execute(
            "SELECT * FROM licitaciones WHERE codigo = ?", (codigo,)
        ).fetchone()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Licitación no encontrada",
        )
    return LicitacionDetail(**_row_to_dict(row))


@app.get("/api/dashboard/stats", response_model=DashboardStats)
def dashboard_stats():
    """Calcula y devuelve las estadísticas agregadas del panel de control."""
    with _conn() as conn:
        stats = conn.execute("""
            SELECT
                COUNT(*) as total,
                SUM(CAST(imp_euros AS REAL)) as importe,
                COUNT(DISTINCT organismo) as organismos,
                COUNT(CASE WHEN f_limite >= date('now') THEN 1 END) as activas
            FROM licitaciones
        """).fetchone()
        por_contrato = _top10(conn, "contrato")
        por_area = _top10(conn, "area")
        por_mes = [
            {"mes": r[0], "value": r[1]}
            for r in conn.execute(
                """SELECT strftime('%Y-%m', f_publi) as mes, COUNT(*) as cnt
                   FROM licitaciones WHERE f_publi IS NOT NULL
                   GROUP BY mes ORDER BY mes"""
            ).fetchall()
        ]
        top_organismos = _top10(conn, "organismo", key="organismo", val="count")
        total_comunicaciones = conn.execute("SELECT COUNT(*) FROM comunicaciones").fetchone()[0]
    return DashboardStats(
        total_licitaciones=stats[0],
        importe_total=float(stats[1]) if stats[1] else 0.0,
        organismos_distintos=stats[2],
        activas=stats[3],
        total_comunicaciones=total_comunicaciones,
        por_contrato=por_contrato,
        por_area=por_area,
        por_mes=por_mes,
        top_organismos=top_organismos,
    )


@app.get("/api/logs", response_model=list[LogEntry])
def get_logs(
    nivel: str | None = Query(None),
    limit: int = Query(200, ge=1, le=1000),
):
    """Devuelve las entradas del log de actividad ordenadas por fecha descendente."""
    with _conn() as conn:
        if nivel:
            rows = conn.execute(
                "SELECT * FROM logs WHERE nivel = ? ORDER BY timestamp DESC LIMIT ?",
                (nivel, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM logs ORDER BY timestamp DESC LIMIT ?",
                (limit,),
            ).fetchall()
    return [LogEntry(**dict(r)) for r in rows]


async def _run_sync_background() -> None:
    """Ejecuta la sincronización en segundo plano y guarda el resultado final."""
    global _last_sync
    async with _sync_lock:
        _DISTINCT_CACHE.clear()
        loop = asyncio.get_running_loop()
        try:
            hay_nuevos = await loop.run_in_executor(_sync_executor, leer_correo_gmail.main)
            _last_sync = SyncStatus(
                status="ok",
                message="Sincronización completada" if hay_nuevos else "Sin correos nuevos",
            )
            if not hay_nuevos:
                _last_sync = SyncStatus(status="sin_correos", message="Sin correos nuevos")
        except Exception as exc:
            logger.error("Error en sync_correo: %s", exc)
            _last_sync = SyncStatus(status="error", message=str(exc))


@app.post("/api/sync", response_model=SyncStatus)
async def sync_correo():
    """Lanza la sincronización en background y responde inmediatamente."""
    if _sync_lock.locked():
        return SyncStatus(status="bloqueado", message="Sincronización ya en curso")
    asyncio.create_task(_run_sync_background())
    return SyncStatus(status="ok", message="Sincronización iniciada")


@app.get("/api/sync/status", response_model=SyncStatus)
async def sync_status():
    """Devuelve el estado actual de la sincronización para polling del frontend."""
    if _sync_lock.locked():
        return SyncStatus(status="bloqueado", message="Sincronización en curso")
    if _last_sync is None:
        return SyncStatus(status="sin_correos", message="")
    return _last_sync
