# Archivos de log de Prometeo

El proyecto genera tres archivos `.log` durante la ejecución. Todos usan el mismo formato de línea:

```
YYYY-MM-DD HH:MM:SS  NIVEL     modulo — mensaje
```

---

## `backend.log`

**Generado por:** el servidor FastAPI (Uvicorn).

**Contenido:** registra todas las peticiones HTTP recibidas por la API y los eventos del ciclo de vida del servidor.

### Líneas típicas

```
INFO:     Started server process [22156]
INFO:     Application startup complete.
INFO:     Uvicorn running on http://127.0.0.1:8001 (Press CTRL+C to quit)
INFO:     127.0.0.1:52886 - "POST /api/sync HTTP/1.1" 200 OK
INFO:     127.0.0.1:49860 - "GET /api/sync/status HTTP/1.1" 200 OK
INFO:     127.0.0.1:61649 - "GET /api/logs?limit=200 HTTP/1.1" 200 OK
```

### Cómo interpretar cada petición

```
127.0.0.1:52886 - "POST /api/sync HTTP/1.1" 200 OK
│               │  │    │          │         │
│               │  │    │          │         └── Código de respuesta HTTP
│               │  │    │          └──────────── Versión HTTP
│               │  │    └─────────────────────── Ruta de la API
│               │  └──────────────────────────── Método HTTP
│               └─────────────────────────────── IP y puerto del cliente
└─────────────────────────────────────────────── IP del cliente
```

El `POST /api/sync` lo lanza el frontend al cargar la aplicación. Los `GET /api/sync/status` repetidos son el polling del frontend cada 5 segundos mientras espera el resultado de la sincronización.

---

## `frontend.log`

**Generado por:** el servidor de desarrollo de Vite.

**Contenido:** registra el arranque del servidor de desarrollo React y los eventos de Hot Module Replacement (HMR).

### Líneas típicas

```
> prometeo-react@0.0.0 dev
> vite

  VITE v8.0.8  ready in 1519 ms
  ➜  Local:   http://localhost:5173/

22:38:13 [vite] (client) hmr update /src/App.tsx, /src/pages/DetallePage.tsx
```

### Qué significa cada tipo de línea

| Línea | Significado |
|---|---|
| `VITE vX.X.X ready in Xms` | Servidor de desarrollo listo |
| `➜ Local: http://localhost:5173/` | URL donde está sirviendo el frontend |
| `hmr update /src/...` | Un archivo fue guardado y el navegador lo recargó automáticamente sin refrescar la página (Hot Module Replacement) |

Este log solo existe durante el **desarrollo**. En producción, el frontend se compila a estáticos y no hay servidor Vite.

---

## `prometeo.log`

**Generado por:** el módulo `leer_correo_gmail.py` cuando se ejecuta directamente (no a través de la API).

**Contenido:** registra todo el proceso de sincronización con Gmail y el procesado de XMLs a nivel DEBUG.

### Líneas típicas

```
2024-03-15 22:30:01  INFO      leer_correo_gmail — Conectando con Gmail...
2024-03-15 22:30:02  INFO      leer_correo_gmail — Conectado correctamente.
2024-03-15 22:30:03  INFO      leer_correo_gmail — Correos con adjunto XML en bandeja: 3
2024-03-15 22:30:04  INFO      leer_correo_gmail — Correo con XML: Licitación BOE 2024-03-15
2024-03-15 22:30:05  INFO      leer_correo_gmail — XML descargado: licitacion_20240315.xml (45231 bytes)
2024-03-15 22:30:06  INFO      insertar_datos    — Procesando: entrada/licitacion_20240315.xml
2024-03-15 22:30:07  INFO      insertar_datos    — Fichero procesado: 12 filas (10 nuevas, 2 actualizadas)
2024-03-15 22:30:07  DEBUG     leer_correo_gmail — UID registrado: 15832
2024-03-15 22:30:07  INFO      leer_correo_gmail — Desconectado de Gmail.
```

### Niveles de log

| Nivel | Qué indica |
|---|---|
| `DEBUG` | Detalles internos (UIDs registrados, fechas corregidas). Solo en `prometeo.log` |
| `INFO` | Eventos normales del flujo: conexión, correos encontrados, ficheros procesados |
| `WARNING` | Algo inesperado pero no crítico: campo faltante en XML, adjunto vacío, fecha con formato raro |
| `ERROR` | Fallo al procesar una licitación o comunicación concreta (el proceso continúa con las demás) |

### Diferencia con los logs en la BD

`prometeo.log` recoge **todos** los niveles incluyendo `DEBUG` y está pensado para depuración técnica. Los logs almacenados en la tabla `logs` de la BD (visibles desde la UI web) solo incluyen `INFO` y superiores, y añaden campos extra como nombre del fichero, número de filas y CPVs procesados.

---

## Dónde se generan estos archivos

| Archivo | Generado por | Cuándo existe |
|---|---|---|
| `backend.log` | Uvicorn / FastAPI | Siempre que el backend esté corriendo |
| `frontend.log` | Vite dev server | Solo en desarrollo |
| `prometeo.log` | `leer_correo_gmail.py` directo | Solo al ejecutar `python leer_correo_gmail.py` |

Durante el uso normal a través de la API, los logs de sincronización no van a `prometeo.log` sino directamente a la tabla `logs` de la BD via `DBLogHandler`.
