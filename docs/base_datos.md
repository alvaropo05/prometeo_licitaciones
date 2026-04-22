# base_datos.py — Esquema SQLite de Prometeo

## Propósito

Es la **fuente única del esquema** de la base de datos. Define todas las tablas, índices y migraciones. Ningún otro módulo debe ejecutar `CREATE TABLE` directamente; todos deben llamar a `inicializar_esquema(conn)`.

Se puede ejecutar directamente para crear o actualizar la BD desde cero:

```
python base_datos.py
```

---

## Función principal

### `inicializar_esquema(conn)`

Recibe una conexión SQLite ya abierta y aplica, en orden:

1. Creación de tablas (idempotente con `IF NOT EXISTS`).
2. Creación de índices.
3. Migraciones de columnas y datos.
4. `conn.commit()` al final.

---

## Tablas

### `licitaciones`

Almacena los datos principales de cada licitación pública extraída de los XMLs.

| Columna | Tipo | Descripción |
|---|---|---|
| `id` | INTEGER PK | Clave primaria autoincremental |
| `codigo` | TEXT UNIQUE | Identificador único (ej. código PLACE). Clave natural del sistema |
| `expediente` | TEXT | Número de expediente administrativo |
| `tema` | TEXT | Categoría o CPV de la licitación |
| `fecha` | DATE | Fecha del documento de la licitación |
| `fmodif` | DATE | Fecha de la última modificación registrada |
| `descrip` | TEXT | Objeto del contrato (descripción libre) |
| `contrato` | TEXT | Tipo de contrato: obras, servicios, suministros… |
| `forma` | TEXT | Procedimiento de adjudicación: abierto, restringido… |
| `variantes` | TEXT | Si se admiten variantes en la oferta |
| `garantia` | TEXT | Condiciones de garantía exigidas al licitador |
| `plazoejec` | TEXT | Plazo de ejecución del contrato |
| `clasifica` | TEXT | Clasificación empresarial requerida |
| `info_aper` | TEXT | Información sobre el acto de apertura de plicas |
| `licita` | TEXT | Datos adicionales sobre la licitación |
| `organismo` | TEXT | Nombre del organismo contratante |
| `administra` | TEXT | Administración a la que pertenece el organismo |
| `imp_euros` | REAL | Importe del contrato en euros |
| `area` | TEXT | Área temática o sectorial |
| `f_publi` | DATE | Fecha de publicación en el boletín/plataforma |
| `f_limite` | DATE | Fecha límite de presentación de ofertas |
| `f_aper` | DATE | Fecha de apertura de plicas |
| `modificada` | BOOLEAN | 1 si la licitación ha sido modificada |
| `ampliada` | BOOLEAN | 1 si se ha ampliado el plazo |
| `enlace` | TEXT | URL directa a la ficha de la licitación |
| `webinfo` | TEXT | URL con información adicional del organismo |
| `estado` | TEXT | Estado Kanban: `recibida` (por defecto), `en_analisis`, `en_preparacion`, `presentada`, `cancelada` |

**Índices:** `idx_area`, `idx_contrato`, `idx_f_limite`, `idx_f_publi`, `idx_licitaciones_fecha`, `idx_licitaciones_estado`

---

### `comunicaciones`

Registra cada comunicación oficial asociada a una licitación. Una misma licitación puede tener N comunicaciones (relación N:1 con `licitaciones`).

| Columna | Tipo | Descripción |
|---|---|---|
| `id` | INTEGER PK | Clave primaria autoincremental |
| `codigo_licitacion` | TEXT FK | Referencia a `licitaciones.codigo` |
| `tipo_comunicacion` | TEXT | `Licitación`, `Modificación` o `Anuncio Previo` |
| `publica` | DATE | Fecha de publicación de la comunicación |
| `limite` | DATE | Fecha límite indicada en la comunicación |
| `apertura` | DATE | Fecha de apertura indicada en la comunicación |
| `observaciones` | TEXT | Texto libre con observaciones |
| `info` | TEXT | Información general de la comunicación |
| `info_presentar` | TEXT | Instrucciones de presentación de documentación |

**Restricción UNIQUE:** `(codigo_licitacion, publica, observaciones)` — impide insertar la misma comunicación dos veces.

**Índice:** `idx_comunicaciones_codigo`

---

### `correos_procesados`

Lleva el registro de UIDs IMAP ya procesados para no reprocesar el mismo correo aunque el usuario lo marque manualmente en Gmail.

| Columna | Tipo | Descripción |
|---|---|---|
| `uid` | TEXT PK | UID IMAP del correo procesado |
| `fecha_proceso` | TEXT | Timestamp ISO 8601 UTC de cuando se procesó |

---

### `logs`

Registro centralizado de actividad de la aplicación, visible desde la interfaz web.

| Columna | Tipo | Descripción |
|---|---|---|
| `id` | INTEGER PK | Clave primaria autoincremental |
| `timestamp` | TEXT | Fecha y hora del evento (`YYYY-MM-DD HH:MM:SS`) |
| `nivel` | TEXT | Severidad: INFO, WARNING, ERROR |
| `modulo` | TEXT | Nombre del módulo Python que generó el log |
| `mensaje` | TEXT | Texto del mensaje |
| `nombre_fichero` | TEXT | Solo en importaciones: nombre del XML procesado |
| `filas` | INTEGER | Solo en importaciones: número de licitaciones procesadas |
| `cpv` | TEXT | Solo en importaciones: códigos CPV del XML |

**Índices:** `idx_logs_timestamp`, `idx_logs_nivel`

---

## Migraciones

El archivo gestiona las migraciones de forma segura e idempotente:

### 1. Columnas opcionales añadidas después de la versión inicial
```python
for col in ['variantes', 'garantia', 'plazoejec', 'clasifica', 'info_aper', 'licita']:
    try:
        cursor.execute(f"ALTER TABLE licitaciones ADD COLUMN {col} TEXT")
    except sqlite3.OperationalError:
        pass  # columna ya existe — comportamiento esperado en SQLite
```

### 2. Renombrado de columnas antiguas
```
categoria      → tema
administracion → administra
importe_euros  → imp_euros
f_apertura     → f_aper
```
Solo se ejecuta si la columna antigua existe y la nueva no.

### 3. Añadir `tipo_comunicacion` a comunicaciones
Se añade la columna si no existe en la tabla.

### 4. Limpieza de duplicados en comunicaciones
SQLite trata `NULL != NULL` en restricciones `UNIQUE`, por lo que antes de esta migración se podían insertar comunicaciones duplicadas cuando `observaciones` era `NULL`. La migración:
- Elimina las filas duplicadas conservando la de menor `id`.
- Normaliza `NULL → ''` en el campo `observaciones`.

### 5. Columna `estado` para el tablero Kanban
```sql
ALTER TABLE licitaciones ADD COLUMN estado TEXT NOT NULL DEFAULT 'recibida'
```
Añade el estado de flujo si no existe. Las licitaciones existentes toman el valor por defecto `recibida`.
