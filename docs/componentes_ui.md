# components/ui/ — Componentes de interfaz reutilizables

Componentes genéricos sin lógica de dominio. Se usan en cualquier página que necesite mostrar estados de carga, errores o métricas.

---

## `Spinner` — `components/ui/Spinner.tsx`

Indicador de carga giratorio centrado verticalmente.

- Implementado con CSS puro de Tailwind (`animate-spin` + borde con un cuadrante de color distinto).
- No acepta props.
- Se usa en todas las páginas mientras se espera la respuesta de la API.

```tsx
{isLoading && <Spinner />}
```

---

## `ErrorMessage` — `components/ui/ErrorMessage.tsx`

Bloque de alerta para mostrar mensajes de error al usuario.

Se renderiza como una caja con fondo rojo suave y borde rojo.

### Props

| Prop | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `message` | `string` | `'Ha ocurrido un error'` | Texto de error a mostrar |

```tsx
{isError && <ErrorMessage message="Error al cargar las licitaciones." />}
```

---

## `KpiCard` — `components/ui/KpiCard.tsx`

Tarjeta de indicador clave de rendimiento (KPI).

Muestra tres niveles de texto sobre fondo blanco con borde:
- `label` en gris pequeño (arriba)
- `value` en negro grande y negrita (centro)
- `subtext` en gris muy pequeño (abajo, opcional)

### Props

| Prop | Tipo | Descripción |
|---|---|---|
| `label` | `string` | Etiqueta descriptiva del indicador |
| `value` | `string \| number` | Valor principal, se muestra en grande |
| `subtext` | `string` (opcional) | Texto auxiliar debajo del valor |

```tsx
<KpiCard label="Importe total" value="1,2 M€" subtext="sin IVA" />
```
