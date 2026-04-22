"""
leer_correo_gmail.py
====================
Módulo para conectarse a una cuenta de Gmail vía IMAP, buscar correos con
adjuntos XML aún no procesados, y enviarlos al pipeline de inserción.

Flujo general:
    1. Conectar a Gmail mediante IMAP SSL.
    2. Buscar todos los correos de la bandeja de entrada (no solo no leídos).
    3. Saltar los ya procesados (UID guardado en BD) — funciona aunque el usuario
       lea el correo manualmente en Gmail.
    4. Saltar los que no tienen adjunto .xml (comprobado vía BODYSTRUCTURE, sin
       descargar el cuerpo completo).
    5. Descargar con BODY.PEEK[] (no marca como leído) y guardar en `entrada/`.
    6. Llamar a `procesar_xml` para cada fichero.
    7. Registrar el UID del correo en la BD tras procesar todos sus adjuntos.
    8. Desconectar de Gmail.

Variables de entorno requeridas (.env):
    EMAIL    -- dirección de correo Gmail
    PASSWORD -- contraseña de aplicación Google (requiere 2FA activado)
"""

import base64
import email
import imaplib
import logging
import os
import re

from dotenv import load_dotenv

import db
from db_log_handler import DBLogHandler
from insertar_datos import procesar_xml

load_dotenv()

logger = logging.getLogger(__name__)

EMAIL = os.getenv('EMAIL')
PASSWORD = os.getenv('PASSWORD')


def conectar_gmail():
    """Establece una conexión autenticada con Gmail mediante IMAP sobre SSL."""
    mail = imaplib.IMAP4_SSL('imap.gmail.com')
    mail._encoding = 'utf-8'
    mail.login(EMAIL, PASSWORD)
    return mail


def _tiene_adjunto_xml(mail, uid):
    """Comprueba si el correo tiene adjunto .xml sin descargar el cuerpo."""
    _, datos = mail.uid('fetch', uid, '(BODYSTRUCTURE)')
    if not datos or datos[0] is None:
        return False
    raw = datos[0].decode('utf-8', errors='ignore') if isinstance(datos[0], bytes) else str(datos[0])
    return bool(re.search(r'\.xml', raw, re.IGNORECASE))


def descargar_xml(mail):
    """
    Busca todos los correos y descarga adjuntos XML de los no procesados.

    Omite correos ya registrados en la BD (por UID) y correos sin adjunto XML
    (detectado por BODYSTRUCTURE antes de descargar el cuerpo completo).

    Args:
        mail: Conexión IMAP autenticada.

    Returns:
        list[tuple[str, list[str]]]: Lista de (uid, [rutas_xml]) por correo.
    """
    mail.select('inbox')

    _, mensajes = mail.uid('search', None, '(X-GM-RAW "has:attachment filename:xml")')
    uids = mensajes[0].split()
    logger.info("Correos con adjunto XML en bandeja: %d", len(uids))

    resultados = []

    for uid in uids:
        uid_str = uid.decode() if isinstance(uid, bytes) else str(uid)

        if db.uid_procesado(uid_str):
            continue

        if not _tiene_adjunto_xml(mail, uid):
            db.registrar_uid(uid_str)  # marcar como visto para no re-comprobar
            continue

        _, datos = mail.uid('fetch', uid, '(BODY.PEEK[])')
        mensaje = email.message_from_bytes(datos[0][1])
        logger.info("Correo con XML: %s", mensaje['subject'])

        rutas = []
        for parte in mensaje.walk():
            nombre = parte.get_filename()
            if nombre and nombre.lower().endswith('.xml'):
                contenido = parte.get_payload(decode=True)

                # Fallback: algunos clientes envían el payload como string base64
                if not contenido:
                    payload = parte.get_payload()
                    if isinstance(payload, str):
                        try:
                            contenido = base64.b64decode(payload)
                        except Exception:
                            logger.warning("No se pudo decodificar base64 del adjunto: %s", nombre)

                if contenido:
                    os.makedirs('entrada', exist_ok=True)
                    ruta = os.path.join('entrada', nombre)
                    with open(ruta, 'wb') as f:
                        f.write(contenido)
                    rutas.append(ruta)
                    logger.info("XML descargado: %s (%d bytes)", nombre, len(contenido))
                else:
                    logger.warning("Adjunto vacío, ignorando: %s", nombre)

        if rutas:
            resultados.append((uid_str, rutas))

    return resultados


def main():
    """
    Punto de entrada principal del módulo.

    Orquesta conexión, descarga de XMLs y procesamiento. Registra el UID de cada
    correo en la BD solo tras procesar con éxito todos sus adjuntos.
    """
    logger.info("Conectando con Gmail...")
    mail = conectar_gmail()
    logger.info("Conectado correctamente.")

    try:
        pares = descargar_xml(mail)

        if not pares:
            logger.info("No hay correos nuevos con XML.")
        else:
            for uid_str, rutas in pares:
                for ruta in rutas:
                    logger.info("Procesando: %s", ruta)
                    procesar_xml(ruta)
                db.registrar_uid(uid_str)
                logger.debug("UID registrado: %s", uid_str)
    finally:
        try:
            mail.logout()
            logger.info("Desconectado de Gmail.")
        except Exception:
            logger.warning("No se pudo cerrar la sesión IMAP correctamente.")

    return bool(pares)


if __name__ == '__main__':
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
    _db_handler = DBLogHandler()
    logging.basicConfig(level=logging.DEBUG, handlers=[_file_handler, _console_handler, _db_handler])

    main()
