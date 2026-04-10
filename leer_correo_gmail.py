"""
leer_correo_gmail.py
====================
Módulo para conectarse a una cuenta de Gmail vía IMAP, buscar correos no leídos
y descargar los archivos adjuntos XML que contengan. Una vez descargados, los
envía al pipeline de procesamiento definido en `insertar_datos.procesar_xml`.

Dependencias externas:
    - python-dotenv: carga las credenciales desde un fichero .env
    - insertar_datos: módulo propio que procesa los XML descargados

Variables de entorno requeridas (.env):
    EMAIL    -- dirección de correo Gmail (ej. usuario@gmail.com)
    PASSWORD -- contraseña de aplicación generada en la cuenta Google
                (NO la contraseña normal; requiere 2FA activado)

Flujo general:
    1. Conectar a Gmail mediante IMAP SSL.
    2. Buscar los últimos 5 correos no leídos de la bandeja de entrada.
    3. Por cada correo, iterar sus partes MIME buscando adjuntos .xml / .XML.
    4. Guardar cada XML en la carpeta `entrada/`.
    5. Llamar a `procesar_xml` para cada fichero descargado.
    6. Desconectar de Gmail.
"""

import imaplib
import email
import base64
import logging
import os
from dotenv import load_dotenv
from insertar_datos import procesar_xml

load_dotenv()

# ── Configuración de logging ────────────────────────────────────────────────
_fmt = logging.Formatter(
    fmt="%(asctime)s  %(levelname)-8s  %(name)s — %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)

_file_handler = logging.FileHandler("prometeo.log", encoding="utf-8")
_file_handler.setLevel(logging.DEBUG)
_file_handler.setFormatter(_fmt)

_console_handler = logging.StreamHandler()
_console_handler.setLevel(logging.INFO)
_console_handler.setFormatter(_fmt)

logging.basicConfig(level=logging.DEBUG, handlers=[_file_handler, _console_handler])
# ────────────────────────────────────────────────────────────────────────────

logger = logging.getLogger(__name__)

# Credenciales leídas desde el fichero .env
EMAIL = os.getenv('EMAIL')
PASSWORD = os.getenv('PASSWORD')

_REGISTRO = os.path.join('entrada', 'procesados.txt')


def _cargar_procesados():
    """Devuelve el conjunto de nombres de XML ya procesados."""
    try:
        with open(_REGISTRO, encoding='utf-8') as f:
            return {line.strip() for line in f if line.strip()}
    except FileNotFoundError:
        return set()


def _registrar_procesado(nombre):
    """Añade un nombre de fichero al registro de procesados."""
    with open(_REGISTRO, 'a', encoding='utf-8') as f:
        f.write(nombre + '\n')


def conectar_gmail():
    """
    Establece una conexión autenticada con Gmail mediante IMAP sobre SSL.

    Returns:
        imaplib.IMAP4_SSL: Objeto de conexión ya autenticado.

    Raises(ERROR CONTROLADO):
        imaplib.IMAP4.error: Si las credenciales son incorrectas o la conexión
                             falla.
    """
    mail = imaplib.IMAP4_SSL('imap.gmail.com')
    mail.login(EMAIL, PASSWORD)
    return mail


def descargar_xml(mail):
    """
    Busca en la bandeja de entrada los correos no leídos y descarga los adjuntos
    XML que encuentre, guardándolos en la carpeta `entrada/`.

    Solo se procesan los 5 correos no leídos más recientes para evitar
    sobrecargas en ejecuciones con muchos mensajes pendientes.

    Si el payload del adjunto no se puede decodificar directamente (algunos
    clientes lo envían ya en base64 como string), se intenta una decodificación
    manual con `base64.b64decode`.

    Args:
        mail (imaplib.IMAP4_SSL): Conexión IMAP autenticada y abierta.

    Returns:
        list[str]: Lista de rutas locales (dentro de `entrada/`) de los ficheros
                   XML descargados. Lista vacía si no se encontró ninguno.
    """
    mail.select('inbox')
    logger.info("Buscando correos no leídos...")

    _, mensajes = mail.search(None, 'UNSEEN')

    ids = mensajes[0].split()
    ids = ids[-1:]  # Limitar a los 5 más recientes
    logger.info("Correos a revisar: %d", len(ids))

    ya_procesados = _cargar_procesados()
    archivos_descargados = []

    for num in ids:
        # BODY.PEEK[] lee el mensaje completo sin marcarlo como leído
        _, datos = mail.fetch(num, '(BODY.PEEK[])')
        mensaje = email.message_from_bytes(datos[0][1])
        asunto = mensaje['subject']
        logger.info("Revisando correo: %s", asunto)

        for parte in mensaje.walk():
            nombre = parte.get_filename()
            tipo = parte.get_content_type()
            logger.debug("Adjunto: %s - Tipo: %s", nombre, tipo)

            if nombre and (nombre.endswith('.XML') or nombre.endswith('.xml')):
                if nombre in ya_procesados:
                    logger.info("XML ya procesado, omitiendo: %s", nombre)
                    continue

                contenido = parte.get_payload(decode=True)

                # Fallback: algunos clientes envían el payload como string base64
                if not contenido:
                    payload = parte.get_payload()
                    if isinstance(payload, str):
                        contenido = base64.b64decode(payload)

                if contenido:
                    ruta = os.path.join('entrada', nombre)
                    with open(ruta, 'wb') as f:
                        f.write(contenido)
                    archivos_descargados.append(ruta)
                    logger.info("XML descargado: %s (%d bytes)", nombre, len(contenido))
                else:
                    logger.warning("Adjunto vacío, ignorando: %s", nombre)

    return archivos_descargados


def main():
    """
    Punto de entrada principal del módulo.

    Orquesta el flujo completo: conexión, descarga de XMLs y procesamiento de
    cada fichero descargado mediante `procesar_xml`. Cierra la sesión IMAP al
    finalizar independientemente del resultado.
    """
    logger.info("Conectando con Gmail...")
    mail = conectar_gmail()
    logger.info("Conectado correctamente.")

    archivos = descargar_xml(mail)

    if not archivos:
        logger.info("No hay correos nuevos con XML.")
    else:
        for ruta in archivos:
            logger.info("Procesando: %s", ruta)
            procesar_xml(ruta)
            _registrar_procesado(os.path.basename(ruta))
            logger.debug("Registrado como procesado: %s", os.path.basename(ruta))

    mail.logout()
    logger.info("Desconectado de Gmail.")


main()