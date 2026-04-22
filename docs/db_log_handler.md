# db_log_handler.py — Handler de logging hacia SQLite

## Propósito

Implementa un handler personalizado de Python `logging` que persiste cada entrada de log en la tabla `logs` de la base de datos SQLite. Permite ver la actividad reciente de la aplicación directamente desde la interfaz web sin tener que acceder a archivos de texto.

---

## Cómo se registra

En `api.py`, al arrancar, se añade automáticamente al logger raíz:

```python
_db_log_handler = DBLogHandler(DB)
logging.getLogger().addHandler(_db_log_handler)
```

A partir de ese momento, cualquier llamada a `logger.info(...)`, `logger.warning(...)` o `logger.error(...)` en cualquier módulo del backend escribe tanto en el log de consola como en la tabla `logs` de la BD.

En modo standalone (`leer_correo_gmail.py` ejecutado directamente), se instancia manualmente junto a los handlers de consola y fichero:

```python
_db_handler = DBLogHandler()
logging.basicConfig(level=logging.DEBUG, handlers=[_file_handler, _console_handler, _db_handler])
```

---

## Clase `DBLogHandler`

Extiende `logging.Handler`. Solo persiste registros de nivel `INFO` o superior (filtra `DEBUG`).

### Constructor `__init__(db_path)`

- Abre una conexión SQLite con `check_same_thread=False` para que pueda usarse desde el thread de asyncio y threads del executor.
- Activa el modo `WAL` (`PRAGMA journal_mode=WAL`) para permitir lecturas concurrentes mientras se escriben logs.
- Usa `isolation_level = None` (autocommit) para que cada INSERT sea inmediato, sin transacciones explícitas.

### `emit(record)`

Método llamado automáticamente por el sistema de logging cada vez que se genera un mensaje.

**Flujo:**

1. Formatea el timestamp con `datetime.fromtimestamp(record.created)`.
2. Extrae los campos opcionales del `LogRecord`: `nombre_fichero`, `filas`, `cpv` (solo presentes en registros de importación XML, enviados vía `extra={...}`).
3. Ejecuta el `INSERT` con `_INSERT_SQL` y los parámetros como tupla.
4. Si falla con `sqlite3.DatabaseError` (p.ej. conexión corrupta), llama a `_reconnect()` y reintenta **una vez**.
5. Si cualquier otra excepción ocurre, llama a `self.handleError(record)` (comportamiento estándar del framework de logging).

### `_INSERT_SQL` (constante de clase)

```sql
INSERT INTO logs (timestamp, nivel, modulo, mensaje, nombre_fichero, filas, cpv)
VALUES (?, ?, ?, ?, ?, ?, ?)
```

Extraída como constante para evitar duplicar el string literalmente en el patrón de retry.

### `_reconnect()`

Intenta cerrar la conexión actual (silencia errores) y abre una conexión nueva con la misma configuración. Se llama únicamente en el manejador de `sqlite3.DatabaseError` dentro de `emit()`.

### `close()`

Cierra la conexión SQLite al destruir el handler. Llamado automáticamente al apagar la aplicación FastAPI.

---

## Thread safety

El método `emit()` usa `with self._lock:` (un `threading.Lock`) alrededor de todo el bloque de escritura. Esto garantiza que dos threads no escriban simultáneamente en la misma conexión SQLite.

---

## Campos opcionales en los logs de importación

Los registros generados en `insertar_datos.py` incluyen campos extra pasados a través del parámetro `extra` del logger:

```python
logger.info(
    "Fichero procesado: %d filas",
    total,
    extra={
        "nombre_fichero": os.path.basename(ruta),
        "filas": total,
        "cpv": cpv_str,
    },
)
```

El handler los extrae con `getattr(record, "nombre_fichero", None)` etc. y los persiste en las columnas correspondientes de la tabla `logs`.
