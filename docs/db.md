# db.py — Capa de acceso a datos (DAO)

## Propósito

Actúa como intermediario entre los módulos de negocio y la base de datos SQLite. Centraliza todas las operaciones de lectura y escritura sobre las tablas `licitaciones`, `comunicaciones` y `correos_procesados`.

El esquema de las tablas está definido en `base_datos.py`. Este módulo **no crea tablas**, solo las usa.

---

## Constantes

```python
DB = str(Path(__file__).parent / 'licitaciones.db')
```

Ruta absoluta al archivo de base de datos, calculada a partir de la ubicación del propio módulo.

---

## Helper interno: `_db()`

```python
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
```

Context manager que:
- Abre una conexión nueva para cada operación.
- Hace `commit` automático si no hay excepciones.
- Hace `rollback` si ocurre cualquier error, y relanza la excepción.
- Cierra la conexión siempre en el bloque `finally`.

Todas las funciones del módulo lo usan mediante `with _db() as conn:`.

---

## Funciones de esquema

### `inicializar_bd()`
Delega en `base_datos.inicializar_esquema()` para crear o migrar todas las tablas. Se llama una sola vez al arranque de `insertar_datos.py`.

### `migrar_bd(campos_licitacion)`
Añade a la tabla `licitaciones` las columnas que aún no existan. Compara los nombres recibidos con `PRAGMA table_info` y ejecuta `ALTER TABLE ADD COLUMN` por cada columna nueva. Sirve para ampliar el modelo de datos sin recrear la BD.

---

## Funciones de licitaciones

### `licitacion_existe(codigo) → bool`
Consulta si ya hay una fila con ese `codigo` en la tabla. Devuelve `True` si existe, `False` si no.

```python
if licitacion_existe("EXP-2024-001"):
    actualizar_licitacion("EXP-2024-001", {...})
else:
    insertar_licitacion("EXP-2024-001", {...})
```

### `insertar_licitacion(codigo, campos_licitacion)`
Inserta una fila nueva en `licitaciones`. Construye dinámicamente la lista de columnas y los placeholders `?` a partir del diccionario `campos_licitacion`. El campo `codigo` siempre va primero.

### `actualizar_licitacion(codigo, campos_licitacion)`
Actualiza los campos de una licitación existente usando `UPDATE ... SET col = ? WHERE codigo = ?`. Construye la cláusula SET dinámicamente a partir del diccionario.

> **Seguridad:** ambas funciones pasan los nombres de columna por `_validate_col()`, que rechaza cualquier nombre con caracteres especiales para prevenir inyección SQL.

---

## Funciones de correos

### `uid_procesado(uid) → bool`
Devuelve `True` si el UID IMAP ya fue registrado en `correos_procesados`. Usado por `leer_correo_gmail.py` para saltar correos ya tratados.

### `registrar_uid(uid)`
Inserta el UID en `correos_procesados` con el timestamp UTC actual. Usa `INSERT OR IGNORE` para no fallar si el UID ya existe por alguna razón.

---

## Funciones de comunicaciones

### `insertar_comunicacion(datos_comunicacion)`
Inserta una fila en `comunicaciones`. Antes de insertar:

1. Normaliza `observaciones = None` a `''` — esto es crítico porque SQLite trata `NULL != NULL` en restricciones `UNIQUE`, lo que causaría duplicados si observaciones es `NULL`.
2. Usa `INSERT OR IGNORE` para ignorar silenciosamente los duplicados reales.

El parámetro es una tupla con los valores en este orden:
```
(codigo_licitacion, tipo_comunicacion, publica, limite, apertura,
 observaciones, info, info_presentar)
```

---

## Flujo típico de uso

```
leer_correo_gmail.py
    └── insertar_datos.procesar_xml()
            ├── inicializar_bd()         ← una sola vez
            ├── migrar_bd(columnas)      ← una sola vez
            ├── licitacion_existe(cod)
            ├── insertar_licitacion() / actualizar_licitacion()
            └── insertar_comunicacion()
```
