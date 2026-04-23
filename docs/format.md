# utils/format.ts — Utilidades de formato

## Propósito

Funciones puras de transformación de datos para mostrarlos al usuario. Sin efectos secundarios. Se importan en cualquier componente que necesite formatear fechas o importes.

---

## Funciones

### `formatDate(d)`

Convierte una fecha ISO (`YYYY-MM-DD`) al formato europeo `DD/MM/YYYY`.

```ts
formatDate('2024-03-15') // → '15/03/2024'
formatDate(null)         // → '—'
```

Devuelve `'—'` si el valor es `null` o vacío.

---

### `formatEuros(n)`

Formatea un número como moneda en euros con separadores de miles españoles y dos decimales.

```ts
formatEuros(1234567) // → '1.234.567,00 €'
formatEuros(null)    // → '—'
```

Usa `Intl.NumberFormat` con locale `es-ES` para los separadores correctos.

---

### `formatEurosCompact(n)`

Formatea un número en notación compacta (K / M / B) para usar en KPIs del dashboard donde el espacio es limitado.

```ts
formatEurosCompact(1234567) // → '1,2 M€'
formatEurosCompact(45000)   // → '45 mil €'
```

---

### `truncate(s, max?)`

Recorta una cadena a `max` caracteres y añade `'…'` si se trunca.  
`max` por defecto es 30. Usado para evitar que textos largos rompan el layout de tablas y gráficas.

```ts
truncate('Contrato de servicios de limpieza', 20) // → 'Contrato de servicio…'
truncate('Obras', 20)                             // → 'Obras'
```
