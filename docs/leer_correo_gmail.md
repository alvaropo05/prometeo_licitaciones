# leer_correo_gmail.py — Integración con Gmail vía IMAP

## Propósito

Se conecta a una cuenta de Gmail usando el protocolo IMAP sobre SSL, busca correos con adjuntos XML que aún no han sido procesados, los descarga al directorio `entrada/` y los envía al pipeline de inserción (`insertar_datos.procesar_xml`).

Es el punto de entrada del sistema de ingesta de datos. Lo invoca `api.py` cuando el frontend dispara una sincronización.

---

## Requisitos previos

El archivo `.env` en la raíz del proyecto debe contener:

```
EMAIL=tu_cuenta@gmail.com
PASSWORD=xxxx xxxx xxxx xxxx
```

`PASSWORD` debe ser una **contraseña de aplicación** de Google (no la contraseña normal de Gmail). Para generarla: Cuenta Google → Seguridad → Verificación en dos pasos → Contraseñas de aplicación.

---

## Flujo general

```
main()
  ├── 1. conectar_gmail()          → conexión IMAP autenticada
  ├── 2. descargar_xml(mail)
  │       ├── Buscar correos con adjunto XML en bandeja (X-GM-RAW)
  │       ├── Por cada UID:
  │       │     ├── Si ya está en correos_procesados → saltar
  │       │     ├── _tiene_adjunto_xml() → si no tiene .xml → marcar y saltar
  │       │     ├── BODY.PEEK[] → descarga sin marcar como leído
  │       │     └── Guardar XMLs en entrada/
  │       └── Devolver lista [(uid, [rutas_xml])]
  └── 3. Por cada (uid, rutas):
          ├── procesar_xml(ruta) por cada ruta
          └── registrar_uid(uid) en la BD
```

---

## Funciones

### `conectar_gmail() → imaplib.IMAP4_SSL`

Establece la conexión con el servidor `imap.gmail.com:993` (SSL) y hace login con las credenciales del `.env`. Devuelve la conexión autenticada lista para operar.

### `_tiene_adjunto_xml(mail, uid) → bool`

Comprueba si un correo tiene adjunto `.xml` **sin descargar el cuerpo completo**. Usa `BODYSTRUCTURE`, que devuelve solo la estructura del mensaje (cabeceras de las partes MIME). Si la estructura contiene `.xml`, devuelve `True`.

Esta optimización evita descargar correos enteros solo para comprobar si tienen XML — especialmente útil con bandejas con muchos correos.

### `descargar_xml(mail) → list[tuple[str, list[str]]]`

Función principal de búsqueda y descarga:

1. Selecciona la bandeja de entrada (`inbox`).
2. Busca correos con el filtro de Gmail `X-GM-RAW "has:attachment filename:xml"`. Este filtro es eficiente porque lo ejecuta el servidor de Google, no el cliente.
3. Por cada UID encontrado:
   - Si `db.uid_procesado(uid)` → ya procesado, saltar.
   - Si `_tiene_adjunto_xml()` devuelve `False` → registrar UID y saltar (no volver a comprobar).
   - Descargar el mensaje completo con `BODY.PEEK[]` (sin marcar como leído).
   - Para cada parte MIME con nombre `.xml`:
     - Intentar obtener el contenido con `get_payload(decode=True)`.
     - Si falla (algunos clientes envían base64 manual), intentar decodificar `base64.b64decode()`. Si esto también falla, emitir warning y continuar.
     - Guardar el contenido en `entrada/<nombre>.xml`.
4. Devuelve una lista de tuplas `(uid_str, [rutas])` con los correos que tenían XMLs.

### `main() → bool`

Función de orquestación. La llama `api.py` desde un executor de threads para no bloquear el bucle asyncio:

```python
hay_nuevos = await loop.run_in_executor(_sync_executor, leer_correo_gmail.main)
```

Pasos:
1. Llama a `conectar_gmail()`.
2. Llama a `descargar_xml()`.
3. Si hay pares `(uid, rutas)`, procesa cada XML con `procesar_xml()` y registra el UID en la BD **solo después** de procesar todos sus adjuntos.
4. En el bloque `finally`, hace `mail.logout()` siempre, aunque ocurra un error.
5. Devuelve `True` si se procesaron correos nuevos, `False` si no había nada nuevo.

---

## Ejecución directa (modo desarrollo)

Se puede lanzar manualmente sin el backend:

```
python leer_correo_gmail.py
```

En ese caso, el bloque `if __name__ == '__main__':` configura logging con tres handlers: fichero (`prometeo.log`), consola y base de datos.

---

## Directorio `entrada/`

Los XMLs descargados se guardan en `entrada/` (relativo al directorio de trabajo). El directorio se crea automáticamente con `os.makedirs('entrada', exist_ok=True)` si no existe. Los ficheros no se borran automáticamente después de procesarlos — sirven como auditoría.

---

## Deduplicación de correos

El sistema evita reprocesar el mismo correo usando la tabla `correos_procesados`:

- Antes de descargar: `db.uid_procesado(uid)` comprueba si el UID ya está registrado.
- Después de procesar: `db.registrar_uid(uid)` guarda el UID.

Esto funciona incluso si el usuario lee, mueve o borra el correo manualmente en Gmail, porque el UID IMAP es estable mientras el correo existe en el servidor.
