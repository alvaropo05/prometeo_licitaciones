"""Utilidades compartidas entre módulos del backend."""


def float_or_none(value) -> float | None:
    """Convierte a float manejando el formato numérico español (1.234,56 → 1234.56).

    Devuelve None si el valor es None, vacío o no parseable.
    Acepta int, float y str como entrada.
    """
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    try:
        clean = str(value).strip().replace(".", "").replace(",", ".")
        return float(clean)
    except (ValueError, TypeError):
        return None
