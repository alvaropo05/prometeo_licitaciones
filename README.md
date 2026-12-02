# Prometeo — Reglas del proyecto

## Arrancar los servicios

**Backend:**
```bash
python -m uvicorn api:app --reload --host 127.0.0.1 --port 8001
```
Usar siempre `python -m uvicorn`, nunca `uvicorn` directo — el PATH de bash en Windows no lo resuelve.

**Frontend:**
```bash
cd prometeo-react && npm run dev
```
Puerto 5173. El proxy Vite redirige `/api` → `http://127.0.0.1:8001`.

## Máquina de estados — regla de consistencia

Cualquier cambio en el flujo de estados requiere actualizar **dos sitios**:

1. `api.py` → `TRANSICIONES_VALIDAS` (validación backend)
2. Frontend → lógica de botones / navegación por rutas

Estados válidos: `recibida`, `en_analisis`, `en_preparacion`, `presentada`, `cancelada`

Transiciones permitidas:
```
recibida → en_analisis → en_preparacion → presentada
   ↓            ↓               ↓              ↓
 cancelada   cancelada       cancelada      cancelada
                                               ↓
cancelada → recibida  (único camino de vuelta)
```
