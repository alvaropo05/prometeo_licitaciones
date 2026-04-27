# components/licitaciones/ — Componentes del listado

---

## `FiltrosBar` — `components/licitaciones/FiltrosBar.tsx`

Barra de filtros de la página de licitaciones. Recibe los filtros actuales del padre (`LicitacionesPage`) y llama a `onChange` cuando el usuario modifica alguno.

### Props

| Prop | Tipo | Descripción |
|---|---|---|
| `filtros` | `FiltrosState` | Estado actual de los filtros (controlado por el padre) |
| `onChange` | `(next: FiltrosState) => void` | Callback al modificar cualquier filtro |
| `areas` | `string[]` | Áreas disponibles para el `<select>` (de `useMeta`) |
| `contratos` | `string[]` | Tipos de contrato para el `<select>` (de `useMeta`) |

### Controles

1. **Input de texto** — búsqueda libre con debounce de 300 ms. El estado local `localQ` absorbe cada pulsación sin disparar React Query; solo tras 300 ms de inactividad se propaga el cambio al padre y se vuelve a la página 1.
2. **Select de área** — actualiza inmediatamente (no necesita debounce).
3. **Select de tipo de contrato** — igual que el de área.
4. **Checkbox "Solo activas"** — filtra licitaciones con `f_limite` vigente.

Todos los cambios resetean la paginación a página 1 para evitar que el usuario quede en una página inexistente tras aplicar un filtro restrictivo.

---

## `LicitacionesTable` — `components/licitaciones/LicitacionesTable.tsx`

Tabla paginada de licitaciones con ordenación por columna y navegación al detalle al hacer clic en una fila.

### Props

| Prop | Tipo | Descripción |
|---|---|---|
| `items` | `Licitacion[]` | Lista de licitaciones de la página actual |
| `total` | `number` | Total de resultados (para calcular páginas) |
| `page` | `number` | Página actualmente visible (base 1) |
| `pageSize` | `number` | Ítems por página (normalmente 50) |
| `onPageChange` | `(page: number) => void` | Callback al pulsar Anterior/Siguiente |
| `sortBy` | `string` | Campo activo de ordenación |
| `sortOrder` | `'asc' \| 'desc'` | Dirección de ordenación |
| `onSortChange` | `(col, order) => void` | Callback al hacer clic en una cabecera sortable |
| `onMoverEstado?` | `(codigo, estado) => void` | Callback al pulsar un botón de acción; si se omite no aparece la columna |
| `pageEstado?` | `string` | Estado de la página actual; determina qué botones de acción se muestran |

### Comportamiento

- **Columnas sortables:** Codigo, Importe y F. Límite. Al hacer clic en la columna activa alterna asc/desc; al hacer clic en una columna nueva aplica `desc` por defecto.
- **Filas caducadas:** `f_limite` pasada → texto en gris (`text-gray-400`).
- **Textos largos:** truncados con `truncate()` y tooltip con el texto completo (`title`).
- **Navegación:** clic en fila → `navigate('/licitaciones/:codigo')` con `encodeURIComponent`.
- **Columna Acciones:** visible solo cuando se pasan `onMoverEstado` y `pageEstado`. Muestra botones contextuales según el estado de la página; el clic en los botones detiene la propagación para no navegar al detalle.

### Botones de acción por estado

| Estado de la página | Botones disponibles |
|---|---|
| `recibida` | → En análisis · Cancelar |
| `en_analisis` | → En preparación · Cancelar |
| `en_preparacion` | Cancelar |
| `cancelada` | Restaurar (vuelve a `recibida`) |

### Componente interno `SortTh`

Cabecera de columna clicable que muestra la flecha de ordenación activa (`↑ / ↓`) o el indicador neutro (`↕`) cuando la columna está inactiva. Acepta `align` para alinear texto a la derecha (columna Importe).
