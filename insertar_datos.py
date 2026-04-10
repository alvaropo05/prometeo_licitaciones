"""
insertar_datos.py
-----------------
Módulo encargado de parsear archivos XML de licitaciones públicas e introducir
o actualizar sus datos en la base de datos a través de las funciones de logica.py.

Flujo principal:
    1. Se parsea el XML con codificación Windows-1252.
    2. Se migra la BD para garantizar que existen todas las columnas necesarias.
    3. Por cada elemento <nuevo> del XML:
        - Se extraen los campos de licitación y de comunicación.
        - Se avisa si algún campo obligatorio falta (None).
        - Se inserta la licitación si es nueva, o se actualiza si ya existe.
        - Se inserta siempre la comunicación asociada.
"""

import logging
import re
import xml.etree.ElementTree as ET
from datetime import datetime
from db import (licitacion_existe, actualizar_licitacion, insertar_licitacion,
                insertar_comunicacion, migrar_bd, inicializar_bd,
                migrar_comunicaciones_unique, migrar_tipo_comunicacion)

logger = logging.getLogger(__name__)

CAMPOS_FECHA = {'fecha', 'fmodif', 'f_publi', 'f_limite', 'f_aper'}
CAMPOS_BOOL  = {'modificada', 'ampliada'}
CAMPOS_FLOAT = {'imp_euros'}
_RE_FECHA = re.compile(r'^\d{4}-\d{2}-\d{2}$')

_FORMATOS_FECHA = [
    '%d/%m/%Y', '%d-%m-%Y', '%d/%m/%y', '%d-%m-%y',
    '%Y/%m/%d', '%Y%m%d',
]


def _corregir_float(valor):
    """Intenta convertir un string a float (1.234,56)."""
    # Formato español: punto como miles, coma como decimal → "1.234,56"
    if ',' in valor and '.' in valor:
        valor = valor.replace('.', '').replace(',', '.')
    # Solo coma decimal → "1234,56"
    elif ',' in valor:
        valor = valor.replace(',', '.')
    return float(valor)


def _corregir_fecha(valor):
    """Intenta parsear una fecha en distintos formatos y devuelve YYYY-MM-DD."""
    for fmt in _FORMATOS_FECHA:
        try:
            return datetime.strptime(valor, fmt).strftime('%Y-%m-%d')
        except ValueError:
            continue
    return None


def normalizar_campos(codigo, bloque, campos):
    """
    Limpia y convierte los valores de un diccionario de campos antes de persistirlos.

    Transformaciones aplicadas:
    - Todos los TEXT: strip() y None si queda vacío.
    - imp_euros: convertido a float; None si falla o está vacío.
    - modificada, ampliada: '1' si 'true', '0' si 'false', None si ausente.
    - Campos de fecha: validados como YYYY-MM-DD; None si el formato es incorrecto.

    Argumentos:
        codigo (str): Código de la licitación (para mensajes de log).
        bloque (str): Nombre del bloque ('licitación' o 'comunicación').
        campos (dict): Diccionario {nombre_campo: valor} a normalizar.

    Returns:
        dict: Nuevo diccionario con los valores normalizados.
    """
    resultado = {}
    for nombre, valor in campos.items():
        if isinstance(valor, str):
            valor = valor.strip() or None

        if valor is None:
            resultado[nombre] = None
            continue

        if nombre in CAMPOS_FLOAT:
            try:
                valor = _corregir_float(valor)
            except ValueError:
                logger.warning("[NORM] %s: '%s' no es numérico (%r), se guarda None", codigo, nombre, valor)
                valor = None

        elif nombre in CAMPOS_BOOL:
            valor = 1 if valor.lower() == 'true' else 0

        elif nombre in CAMPOS_FECHA:
            if not _RE_FECHA.match(valor):
                corregido = _corregir_fecha(valor)
                if corregido:
                    logger.debug("[NORM] %s: '%s' corregido de %r a %r", codigo, nombre, valor, corregido)
                    valor = corregido
                else:
                    logger.warning("[NORM] %s: '%s' tiene formato inesperado (%r), se guarda None", codigo, nombre, valor)
                    valor = None

        resultado[nombre] = valor
    return resultado


def validar_campos(codigo, bloque, campos):
    """
    Comprueba que ningún campo del diccionario sea None y avisa por consola.

    Args:
        codigo (str): Código identificador de la licitación (para el mensaje).
        bloque (str): Nombre del bloque al que pertenecen los campos ('licitación' o 'comunicación').
        campos (dict): Diccionario {nombre_campo: valor} a validar.
    """
    faltantes = [nombre for nombre, valor in campos.items() if valor is None]
    if faltantes:
        logger.warning("[AVISO] %s (%s): faltan %s", codigo, bloque, ', '.join(faltantes))


_INDICADORES_MODIFICACION = (
    'rectificaci', 'correcci', 'anulaci', 'subsanaci',
    'donde se dec', 'ahora se dice', 'errata', 'fe de erratas',
)

_FORMAS_ANUNCIO_PREVIO = (
    'información previa', 'informacion previa',
    'anuncio previo', 'anuncio de información previa',
    'anuncio de informacion previa',
)


def clasificar_comunicacion(campos_licitacion, campos_comunicacion):
    """Determina el tipo de una comunicación: Modificación, Anuncio Previo o Licitación.

    Criterios (por orden de prioridad):
    1. Modificación: modificada/ampliada activados, o palabras clave en observaciones.
    2. Anuncio Previo: forma contiene variantes de "información previa".
    3. Licitación: cualquier otro caso.

    Args:
        campos_licitacion (dict): Campos normalizados de la licitación.
        campos_comunicacion (dict): Campos normalizados de la comunicación.

    Returns:
        str: 'Modificación', 'Anuncio Previo' o 'Licitación'.
    """
    observa = (campos_comunicacion.get('observa') or '').lower()
    forma = (campos_licitacion.get('forma') or '').lower()

    es_modificacion = (
        campos_licitacion.get('modificada') == 1
        or campos_licitacion.get('ampliada') == 1
        or any(p in observa for p in _INDICADORES_MODIFICACION)
    )
    if es_modificacion:
        return 'Modificación'

    if any(p in forma for p in _FORMAS_ANUNCIO_PREVIO):
        return 'Anuncio Previo'

    return 'Licitación'


def procesar_xml(ruta):
    """
    Parsea un archivo XML de licitaciones y sincroniza su contenido con la BD.

    El XML debe contener uno o más elementos <nuevo>, cada uno representando
    una licitación. Se usa codificación Windows-1252 (habitual en fuentes
    administrativas españolas).

    Antes de procesar los registros, llama a `migrar_bd` con el conjunto completo
    de columnas para asegurarse de que la tabla está actualizada.

    Por cada licitación:
        - Si ya existe en la BD (por código), se actualiza.
        - Si no existe, se inserta como nueva.
        - En ambos casos se inserta su entrada en la tabla de comunicaciones.

    Args:
        ruta (str): Ruta al archivo XML a procesar.

    Returns:
        None. Los errores y el resumen se imprimen por consola.
    """
    # --- Parseo del XML ---
    try:
        tree = ET.parse(ruta, parser=ET.XMLParser(encoding="Windows-1252"))
    except ET.ParseError as e:
        logger.error("XML mal formado, ignorando %s: %s", ruta, e)
        return
    except Exception as e:
        logger.error("Error al leer %s: %s", ruta, e)
        return

    root = tree.getroot()
    licitaciones = root.findall('nuevo')
    if not licitaciones:
        logger.warning("XML sin elementos, ignorando %s.", ruta)
        return

    # --- Migración de la BD ---
    inicializar_bd()
    migrar_comunicaciones_unique()
    migrar_tipo_comunicacion()
    # Se construye un dict con todas las claves esperadas para pasarlas a migrar_bd,
    # que añadirá las columnas que aún no existan en la tabla.
    campos_prueba = {
        'expediente': None, 'tema': None, 'fecha': None, 'fmodif': None,
        'descrip': None, 'contrato': None, 'forma': None, 'variantes': None,
        'garantia': None, 'plazoejec': None, 'clasifica': None, 'info_aper': None,
        'licita': None, 'organismo': None, 'administra': None, 'imp_euros': None,
        'area': None, 'f_publi': None, 'f_limite': None, 'f_aper': None,
        'modificada': None, 'ampliada': None, 'enlace': None, 'webinfo': None,
    }
    migrar_bd(campos_prueba.keys())

    insertadas = 0
    actualizadas = 0

    # --- Procesado de cada licitación ---
    for lic in licitaciones:
        codigo = lic.findtext('codigo')
        if not codigo or not codigo.strip():
            logger.warning("Elemento <nuevo> sin <codigo>, ignorado.")
            continue
        codigo = codigo.strip()

        # Campos principales de la licitación
        campos_licitacion = {
            'expediente': lic.findtext('expediente'),
            'tema':       lic.findtext('tema'),
            'fecha':      lic.findtext('fecha'),       # Fecha de publicación original
            'fmodif':     lic.findtext('fmodif'),      # Fecha de última modificación
            'descrip':    lic.findtext('descrip'),
            'contrato':   lic.findtext('contrato'),    # Tipo de contrato
            'forma':      lic.findtext('forma'),       # Forma de adjudicación
            'variantes':  lic.findtext('variantes'),
            'garantia':   lic.findtext('garantia'),
            'plazoejec':  lic.findtext('plazoejec'),   # Plazo de ejecución
            'clasifica':  lic.findtext('clasifica'),   # Clasificación requerida
            'info_aper':  lic.findtext('info_aper'),   # Info acto de apertura
            'licita':     lic.findtext('licita'),      # Importe de licitación
            'organismo':  lic.findtext('organismo'),
            'administra': lic.findtext('administra'),  # Administración convocante
            'imp_euros':  lic.findtext('imp_euros'),   # Importe en euros
            'area':       lic.findtext('area'),
            'f_publi':    lic.findtext('f_publi'),     # Fecha de publicación
            'f_limite':   lic.findtext('f_limite'),    # Fecha límite de presentación
            'f_aper':     lic.findtext('f_aper'),      # Fecha de apertura de plicas
            'modificada': lic.findtext('modificada'),  # Flag de licitación modificada
            'ampliada':   lic.findtext('ampliada'),    # Flag de plazo ampliado
            'enlace':     lic.findtext('enlace'),      # URL del anuncio oficial
            'webinfo':    lic.findtext('webinfo'),     # URL de información adicional
        }

        # Campos de la tabla de comunicaciones (fechas y textos de avisos)
        campos_comunicacion = {
            'publica':   lic.findtext('publica'),    # Texto de publicación
            'limite':    lic.findtext('limite'),     # Texto de fecha límite
            'apertura':  lic.findtext('apertura'),   # Texto de apertura
            'observa':   lic.findtext('observa'),    # Observaciones
            'info':      lic.findtext('info'),       # Información general
            'info_pres': lic.findtext('info_pres'),  # Info de presentación
        }

        # Normalizar y limpiar los valores antes de persistirlos
        campos_licitacion  = normalizar_campos(codigo, 'licitación', campos_licitacion)
        campos_comunicacion = normalizar_campos(codigo, 'comunicación', campos_comunicacion)

        # Avisar si faltan campos esperados
        validar_campos(codigo, 'licitación', campos_licitacion)
        validar_campos(codigo, 'comunicación', campos_comunicacion)

        # Clasificar el tipo de comunicación antes de persistirla
        tipo = clasificar_comunicacion(campos_licitacion, campos_comunicacion)

        # Tupla para insertar_comunicacion: (codigo, tipo, publica, limite, apertura, observa, info, info_pres)
        datos_comunicacion = (codigo, tipo, *campos_comunicacion.values())

        # Insertar o actualizar la licitación
        try:
            if licitacion_existe(codigo):
                actualizar_licitacion(codigo, campos_licitacion)
                actualizadas += 1
            else:
                insertar_licitacion(codigo, campos_licitacion)
                insertadas += 1
        except Exception as e:
            logger.error("[ERROR] No se pudo insertar/actualizar la licitación %s: %s", codigo, e)

        # Registrar siempre la comunicación asociada (independientemente de si la licitación es nueva)
        try:
            insertar_comunicacion(datos_comunicacion)
        except Exception as e:
            logger.error("[ERROR] No se pudo insertar la comunicación de %s: %s", codigo, e)

    # --- Resumen final ---
    logger.info("Licitaciones insertadas: %d", insertadas)
    logger.info("Licitaciones actualizadas: %d", actualizadas)
    logger.info("Proceso completado correctamente.")
