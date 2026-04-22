# insertar_datos.py — Procesado de XMLs de licitaciones

## Propósito

Parsea los archivos XML con datos de licitaciones públicas descargados del correo y los sincroniza con la base de datos: inserta las licitaciones nuevas y actualiza las existentes.

Es el núcleo del pipeline de datos del proyecto. Lo invoca `leer_correo_gmail.py` una vez por cada XML descargado.

---

## Flujo principal: `procesar_xml(ruta)`

```
1. Parsear el XML (codificación Windows-1252)
2. Si el XML está vacío o mal formado → abortar
3. Migrar la BD (solo la primera vez que se llama en el proceso)
4. Por cada elemento <nuevo> del XML:
    a. Extraer código, campos de licitación y campos de comunicación
    b. Normalizar valores (tipos, fechas, booleanos)
    c. Validar que no faltan campos obligatorios (solo aviso, no aborta)
    d. Clasificar el tipo de comunicación
    e. Insertar o actualizar la licitación en la BD
    f. Insertar la comunicación asociada
5. Emitir resumen en el log (filas procesadas, nuevas, actualizadas)
```

---

## Constantes

### `CAMPOS_FECHA`
```python
{'fecha', 'fmodif', 'f_publi', 'f_limite', 'f_aper'}
```
Campos que deben estar en formato `YYYY-MM-DD`. Si vienen en otro formato, se corrigen con `_corregir_fecha()`.

### `CAMPOS_BOOL`
```python
{'modificada', 'ampliada'}
```
Campos que vienen como strings `'true'`/`'false'` en el XML y se convierten a `1`/`0` para SQLite.

### `CAMPOS_FLOAT`
```python
{'imp_euros'}
```
Importe que puede venir con formato español: `"1.234,56"` → `1234.56`.

### `_COLUMNAS_LICITACION`
Tupla con los 24 nombres de columna de la tabla `licitaciones`. Se pasa a `migrar_bd()` para garantizar que todas existen antes de insertar.

### `_FORMATOS_FECHA`
Lista de formatos de fecha aceptados: `%d/%m/%Y`, `%d-%m-%Y`, `%d/%m/%y`, `%d-%m-%y`, `%Y/%m/%d`, `%Y%m%d`. Se prueban en orden hasta que uno funcione.

---

## Funciones

### `normalizar_campos(codigo, bloque, campos) → dict`

Limpia y convierte todos los valores de un diccionario antes de persistirlos:

- **Strings:** `strip()` y `None` si queda vacío.
- **`imp_euros`:** Convertido a `float` con `_corregir_float()`. `None` si falla o está vacío.
- **`modificada`, `ampliada`:** `1` si el string es `'true'`, `0` si es `'false'`.
- **Campos de fecha:** Validados con regex `^\d{4}-\d{2}-\d{2}$`. Si no coinciden, se intenta corregir con `_corregir_fecha()`. `None` si no se puede parsear.

Ejemplo de entrada/salida:
```python
# Entrada
{"imp_euros": "1.234,56", "f_publi": "15/03/2024", "modificada": "true"}

# Salida
{"imp_euros": 1234.56, "f_publi": "2024-03-15", "modificada": 1}
```

### `validar_campos(codigo, bloque, campos)`

Comprueba que ningún campo del diccionario sea `None` y emite un `WARNING` en el log con los campos faltantes. No detiene el procesado, solo avisa.

### `clasificar_comunicacion(campos_licitacion, campos_comunicacion) → str`

Determina el tipo de comunicación con esta lógica de prioridad:

1. **Modificación:** si `modificada == 1`, `ampliada == 1`, o si el campo `observaciones` contiene palabras como `rectificaci`, `correcci`, `anulaci`, `subsanaci`, `errata`…
2. **Anuncio Previo:** si `forma` contiene variantes de "información previa" o "anuncio previo".
3. **Licitación:** cualquier otro caso.

Devuelve el string `'Modificación'`, `'Anuncio Previo'` o `'Licitación'`.

### `procesar_xml(ruta)`

Función principal del módulo. Pasos detallados:

1. **Parseo:** usa `ET.XMLParser(encoding="Windows-1252")` porque los XMLs del BOE y plataformas de contratación suelen venir en esa codificación.
2. **Búsqueda de elementos:** busca todos los nodos `<nuevo>` en el XML. Si no hay ninguno, registra un warning y termina.
3. **Migración única:** la primera vez que se llama en la vida del proceso, ejecuta `inicializar_bd()` y `migrar_bd()` (controlado con la variable global `_bd_inicializada`).
4. **Por cada `<nuevo>`:** extrae el `codigo` (obligatorio), los campos de la licitación y los de la comunicación usando `findtext()`.
5. **Normalización y validación:** llama a `normalizar_campos()` y `validar_campos()` para ambos bloques.
6. **Clasificación:** llama a `clasificar_comunicacion()` para determinar el tipo.
7. **Persistencia:** si la licitación existe → `actualizar_licitacion()`, si no → `insertar_licitacion()`. Siempre → `insertar_comunicacion()`.
8. **Resumen final:** emite un log `INFO` con `extra` que incluye el nombre del fichero, el número de filas y los CPVs vistos (para el visor de logs de la UI).

---

## Helpers privados

### `_corregir_float(valor) → float`
Convierte un string numérico en formato español a `float`:
- `"1.234,56"` → `1234.56` (punto como miles, coma decimal)
- `"1234,56"` → `1234.56` (solo coma decimal)

### `_corregir_fecha(valor) → str | None`
Prueba todos los formatos de `_FORMATOS_FECHA` hasta parsear correctamente la fecha. Devuelve siempre `YYYY-MM-DD` o `None` si ningún formato funciona.

---

## Estructura del XML esperado

```xml
<root>
  <nuevo>
    <codigo>EXP-2024-001</codigo>
    <expediente>001/2024</expediente>
    <descrip>Servicio de limpieza</descrip>
    <contrato>Servicios</contrato>
    <organismo>Ayuntamiento de Ejemplo</organismo>
    <imp_euros>150.000,00</imp_euros>
    <f_publi>15/03/2024</f_publi>
    <f_limite>30/04/2024</f_limite>
    <modificada>false</modificada>
    <ampliada>false</ampliada>
    <!-- comunicación -->
    <publica>15/03/2024</publica>
    <observa></observa>
    <info>...</info>
  </nuevo>
  <!-- más elementos <nuevo> -->
</root>
```
