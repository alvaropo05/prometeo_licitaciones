"""
Prometeo FastAPI backend — exposes licitaciones.db via REST.
Run: uvicorn api:app --reload --host 127.0.0.1 --port 8000
"""
from __future__ import annotations

import sqlite3
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Path as FPath, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

DB = Path(__file__).parent / "licitaciones.db"


# ---------------------------------------------------------------------------
# Schema migration at startup
# ---------------------------------------------------------------------------

def _ensure_schema() -> None:
    """Add tipo_comunicacion column to comunicaciones if it is missing."""
    with sqlite3.connect(DB) as conn:
        cols = {row[1] for row in conn.execute("PRAGMA table_info(comunicaciones)")}
        if "tipo_comunicacion" not in cols:
            conn.execute(
                "ALTER TABLE comunicaciones ADD COLUMN tipo_comunicacion TEXT"
            )
            conn.commit()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _ensure_schema()
    yield


# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------

app = FastAPI(title="Prometeo API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row
    return conn


def _float_or_none(value) -> Optional[float]:
    if value is None:
        return None
    try:
        # Handle Spanish number format: "1.234,56" → 1234.56
        clean = str(value).replace(".", "").replace(",", ".")
        return float(clean)
    except (ValueError, TypeError):
        return None


def _row_to_dict(row: sqlite3.Row) -> dict:
    d = dict(row)
    if "imp_euros" in d:
        d["imp_euros"] = _float_or_none(d["imp_euros"])
    return d


# ---------------------------------------------------------------------------
# Pydantic models
# ---------------------------------------------------------------------------

class LicitacionListItem(BaseModel):
    codigo: str
    expediente: Optional[str] = None
    descrip: Optional[str] = None
    contrato: Optional[str] = None
    organismo: Optional[str] = None
    imp_euros: Optional[float] = None
    area: Optional[str] = None
    f_publi: Optional[str] = None
    f_limite: Optional[str] = None
    f_aper: Optional[str] = None
    modificada: Optional[str] = None
    ampliada: Optional[str] = None
    enlace: Optional[str] = None


class LicitacionDetail(LicitacionListItem):
    tema: Optional[str] = None
    fecha: Optional[str] = None
    fmodif: Optional[str] = None
    forma: Optional[str] = None
    variantes: Optional[str] = None
    garantia: Optional[str] = None
    plazoejec: Optional[str] = None
    clasifica: Optional[str] = None
    info_aper: Optional[str] = None
    licita: Optional[str] = None
    administra: Optional[str] = None
    webinfo: Optional[str] = None


class Comunicacion(BaseModel):
    id: int
    codigo_licitacion: str
    tipo_comunicacion: Optional[str] = None
    publica: Optional[str] = None
    limite: Optional[str] = None
    apertura: Optional[str] = None
    observaciones: Optional[str] = None
    info: Optional[str] = None
    info_presentar: Optional[str] = None


class LicitacionesResponse(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[LicitacionListItem]


class DashboardStats(BaseModel):
    total_licitaciones: int
    importe_total: float
    organismos_distintos: int
    activas: int
    por_contrato: list[dict]
    por_area: list[dict]
    por_mes: list[dict]
    top_organismos: list[dict]


# ---------------------------------------------------------------------------
# Routes — meta MUST come before /{codigo}
# ---------------------------------------------------------------------------

@app.get("/api/licitaciones/meta/areas")
def get_areas():
    with _conn() as conn:
        rows = conn.execute(
            "SELECT DISTINCT area FROM licitaciones WHERE area IS NOT NULL ORDER BY area"
        ).fetchall()
    return {"areas": [r[0] for r in rows]}


@app.get("/api/licitaciones/meta/contratos")
def get_contratos():
    with _conn() as conn:
        rows = conn.execute(
            "SELECT DISTINCT contrato FROM licitaciones WHERE contrato IS NOT NULL ORDER BY contrato"
        ).fetchall()
    return {"contratos": [r[0] for r in rows]}


@app.get("/api/licitaciones", response_model=LicitacionesResponse)
def list_licitaciones(
    q: Optional[str] = Query(None),
    area: Optional[str] = Query(None),
    contrato: Optional[str] = Query(None),
    solo_activas: bool = Query(False),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
):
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

    with _conn() as conn:
        total = conn.execute(
            f"SELECT COUNT(*) FROM licitaciones {where}", params
        ).fetchone()[0]

        offset = (page - 1) * page_size
        rows = conn.execute(
            f"""
            SELECT codigo, expediente, descrip, contrato, organismo, imp_euros,
                   area, f_publi, f_limite, f_aper, modificada, ampliada, enlace
            FROM licitaciones {where}
            ORDER BY f_publi DESC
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
    with _conn() as conn:
        rows = conn.execute(
            "SELECT * FROM comunicaciones WHERE codigo_licitacion = ? ORDER BY publica DESC",
            (codigo,),
        ).fetchall()
    return [Comunicacion(**dict(r)) for r in rows]


@app.get("/api/licitaciones/{codigo}", response_model=LicitacionDetail)
def get_licitacion(codigo: str = FPath(...)):
    with _conn() as conn:
        row = conn.execute(
            "SELECT * FROM licitaciones WHERE codigo = ?", (codigo,)
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Licitación no encontrada")
    return LicitacionDetail(**_row_to_dict(row))


@app.get("/api/dashboard/stats", response_model=DashboardStats)
def dashboard_stats():
    with _conn() as conn:
        total = conn.execute("SELECT COUNT(*) FROM licitaciones").fetchone()[0]

        importe_raw = conn.execute(
            "SELECT SUM(CAST(imp_euros AS REAL)) FROM licitaciones WHERE imp_euros IS NOT NULL"
        ).fetchone()[0]
        importe_total = float(importe_raw) if importe_raw else 0.0

        organismos = conn.execute(
            "SELECT COUNT(DISTINCT organismo) FROM licitaciones WHERE organismo IS NOT NULL"
        ).fetchone()[0]

        activas = conn.execute(
            "SELECT COUNT(*) FROM licitaciones WHERE f_limite >= date('now')"
        ).fetchone()[0]

        por_contrato = [
            {"name": r[0], "value": r[1]}
            for r in conn.execute(
                """SELECT contrato, COUNT(*) as cnt FROM licitaciones
                   WHERE contrato IS NOT NULL
                   GROUP BY contrato ORDER BY cnt DESC LIMIT 10"""
            ).fetchall()
        ]

        por_area = [
            {"name": r[0], "value": r[1]}
            for r in conn.execute(
                """SELECT area, COUNT(*) as cnt FROM licitaciones
                   WHERE area IS NOT NULL
                   GROUP BY area ORDER BY cnt DESC LIMIT 10"""
            ).fetchall()
        ]

        por_mes = [
            {"mes": r[0], "value": r[1]}
            for r in conn.execute(
                """SELECT strftime('%Y-%m', f_publi) as mes, COUNT(*) as cnt
                   FROM licitaciones WHERE f_publi IS NOT NULL
                   GROUP BY mes ORDER BY mes"""
            ).fetchall()
        ]

        top_organismos = [
            {"organismo": r[0], "count": r[1]}
            for r in conn.execute(
                """SELECT organismo, COUNT(*) as cnt FROM licitaciones
                   WHERE organismo IS NOT NULL
                   GROUP BY organismo ORDER BY cnt DESC LIMIT 10"""
            ).fetchall()
        ]

    return DashboardStats(
        total_licitaciones=total,
        importe_total=importe_total,
        organismos_distintos=organismos,
        activas=activas,
        por_contrato=por_contrato,
        por_area=por_area,
        por_mes=por_mes,
        top_organismos=top_organismos,
    )
