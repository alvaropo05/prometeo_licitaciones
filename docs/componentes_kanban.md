# components/kanban/ — Componentes del tablero Kanban

---

## `KanbanColumn` — `components/kanban/KanbanColumn.tsx`

Columna del tablero. Muestra la cabecera coloreada con el conteo de tarjetas y una lista vertical con scroll independiente de `KanbanCard`.

La altura máxima se fija a `calc(100vh - 160px)` para que todas las columnas quepan en pantalla sin empujar el layout fuera del viewport.

### Props

| Prop | Tipo | Descripción |
|---|---|---|
| `titulo` | `string` | Nombre visible de la columna (ej. "En análisis") |
| `colorClase` | `string` | Clase Tailwind para el color de la cabecera (ej. `bg-blue-600`) |
| `licitaciones` | `Licitacion[]` | Licitaciones que pertenecen a esta columna |
| `onMover` | `(codigo, estado) => void` | Propagado a cada `KanbanCard` para los cambios de estado |

---

## `KanbanCard` — `components/kanban/KanbanCard.tsx`

Tarjeta individual de una licitación dentro del tablero.

- **Clic en el cuerpo** → navega al detalle (`/licitaciones/:codigo`).
- **Botones de acción** usan `stopPropagation` para que el clic no burbujee al manejador de navegación.

### Flujo de estados (`SIGUIENTE_ESTADO`)

```
recibida       → en_analisis
en_analisis    → en_preparacion
en_preparacion → presentada
presentada     → (sin botón avanzar)
cancelada      → recibida (reactivar)
```

### Botones

- **Avanzar** (índigo o gris si está cancelada): mueve la licitación al siguiente estado del flujo.
- **Cancelar** (borde rojo): solo visible si el estado actual no es ya `cancelada`.

### Props

| Prop | Tipo | Descripción |
|---|---|---|
| `licitacion` | `Licitacion` | Datos de la licitación |
| `onMover` | `(codigo, estado) => void` | Callback que lanza el PATCH al backend |
