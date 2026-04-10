"""
app.py — Interfaz web con Streamlit para visualizar las licitaciones públicas
almacenadas en licitaciones.db.

Uso:
    streamlit run app.py

Páginas:
    - Licitaciones: tabla filtrable con todas las licitaciones.
    - Detalle: comunicaciones y datos completos de una licitación.
    - Dashboard: estadísticas y gráficos resumen.
"""

import sqlite3
import pandas as pd
import streamlit as st

DB = 'licitaciones.db'

# ─────────────────────────────────────────────
# Helpers de datos
# ─────────────────────────────────────────────

@st.cache_data(ttl=60)
def cargar_licitaciones():
    conn = sqlite3.connect(DB)
    df = pd.read_sql_query("SELECT * FROM licitaciones ORDER BY f_limite DESC", conn)
    conn.close()
    return df


@st.cache_data(ttl=60)
def cargar_comunicaciones(codigo):
    conn = sqlite3.connect(DB)
    df = pd.read_sql_query(
        "SELECT * FROM comunicaciones WHERE codigo_licitacion = ? ORDER BY publica DESC",
        conn, params=(codigo,)
    )
    conn.close()
    return df


def aplicar_filtros(df, busqueda, area, contrato, solo_activas):
    if busqueda:
        mask = (
            df['descrip'].str.contains(busqueda, case=False, na=False) |
            df['organismo'].str.contains(busqueda, case=False, na=False) |
            df['codigo'].str.contains(busqueda, case=False, na=False)
        )
        df = df[mask]
    if area and area != 'Todas':
        df = df[df['area'] == area]
    if contrato and contrato != 'Todos':
        df = df[df['contrato'] == contrato]
    if solo_activas:
        hoy = pd.Timestamp.today().normalize()
        df = df[pd.to_datetime(df['f_limite'], errors='coerce') >= hoy]
    return df


# ─────────────────────────────────────────────
# Configuración de página
# ─────────────────────────────────────────────

st.set_page_config(
    page_title='Prometeo — Licitaciones',
    page_icon='📋',
    layout='wide',
)

# ─────────────────────────────────────────────
# Navegación
# ─────────────────────────────────────────────

pagina = st.sidebar.radio(
    'Navegar',
    ['Licitaciones', 'Detalle', 'Dashboard'],
    index=0,
)

# ═══════════════════════════════════════════════
# PÁGINA: Licitaciones
# ═══════════════════════════════════════════════

if pagina == 'Licitaciones':
    st.title('Licitaciones públicas')

    df = cargar_licitaciones()

    # ── Filtros ──────────────────────────────
    with st.sidebar:
        st.header('Filtros')
        busqueda = st.text_input('Buscar (descripción / organismo / código)')

        areas = ['Todas'] + sorted(df['area'].dropna().unique().tolist())
        area = st.selectbox('Área', areas)

        contratos = ['Todos'] + sorted(df['contrato'].dropna().unique().tolist())
        contrato = st.selectbox('Tipo de contrato', contratos)

        solo_activas = st.checkbox('Solo con fecha límite vigente', value=False)

    df_filtrado = aplicar_filtros(df, busqueda, area, contrato, solo_activas)

    st.caption(f'{len(df_filtrado)} licitaciones encontradas')

    # ── Tabla ────────────────────────────────
    columnas_tabla = ['codigo', 'organismo', 'descrip', 'contrato', 'imp_euros',
                      'f_publi', 'f_limite', 'area']
    columnas_presentes = [c for c in columnas_tabla if c in df_filtrado.columns]

    st.dataframe(
        df_filtrado[columnas_presentes].rename(columns={
            'codigo': 'Código',
            'organismo': 'Organismo',
            'descrip': 'Descripción',
            'contrato': 'Tipo contrato',
            'imp_euros': 'Importe (€)',
            'f_publi': 'Publicación',
            'f_limite': 'F. límite',
            'area': 'Área',
        }),
        use_container_width=True,
        hide_index=True,
    )

    # ── Ir al detalle ────────────────────────
    st.divider()
    codigos = df_filtrado['codigo'].dropna().tolist()
    if codigos:
        codigo_sel = st.selectbox('Ver detalle de licitación', codigos)
        if st.button('Abrir detalle'):
            st.session_state['codigo_detalle'] = codigo_sel
            st.session_state['pagina'] = 'Detalle'
            st.rerun()


# ═══════════════════════════════════════════════
# PÁGINA: Detalle
# ═══════════════════════════════════════════════

elif pagina == 'Detalle':
    st.title('Detalle de licitación')

    df = cargar_licitaciones()
    codigos = df['codigo'].dropna().tolist()

    codigo_inicial = st.session_state.get('codigo_detalle', codigos[0] if codigos else None)

    codigo = st.selectbox('Seleccionar licitación', codigos,
                          index=codigos.index(codigo_inicial) if codigo_inicial in codigos else 0)

    if codigo:
        fila = df[df['codigo'] == codigo].iloc[0]

        # ── Datos principales ────────────────
        col1, col2, col3 = st.columns(3)
        col1.metric('Importe', f"{fila.get('imp_euros', '—')} €" if pd.notna(fila.get('imp_euros')) else '—')
        col2.metric('F. límite', fila.get('f_limite') or '—')
        col3.metric('F. apertura', fila.get('f_aper') or '—')

        st.subheader(fila.get('descrip') or 'Sin descripción')
        st.caption(f"Código: {codigo}  |  Expediente: {fila.get('expediente') or '—'}")

        with st.expander('Ver todos los campos', expanded=False):
            datos = {k: v for k, v in fila.items() if pd.notna(v) and v != ''}
            st.json(datos)

        if fila.get('enlace'):
            st.link_button('Abrir enlace oficial', fila['enlace'])

        # ── Comunicaciones ───────────────────
        st.divider()
        st.subheader('Comunicaciones')

        df_com = cargar_comunicaciones(codigo)
        if df_com.empty:
            st.info('No hay comunicaciones registradas para esta licitación.')
        else:
            for _, com in df_com.iterrows():
                tipo = com.get('tipo_comunicacion') or 'Comunicación'
                fecha = com.get('publica') or ''
                with st.expander(f'{tipo}  —  {fecha}'):
                    for campo, valor in com.items():
                        if campo not in ('id', 'codigo_licitacion') and pd.notna(valor) and valor != '':
                            st.markdown(f'**{campo}:** {valor}')


# ═══════════════════════════════════════════════
# PÁGINA: Dashboard
# ═══════════════════════════════════════════════

elif pagina == 'Dashboard':
    st.title('Dashboard')

    df = cargar_licitaciones()

    if df.empty:
        st.warning('No hay datos en la base de datos todavía.')
        st.stop()

    # ── KPIs ─────────────────────────────────
    col1, col2, col3, col4 = st.columns(4)
    col1.metric('Total licitaciones', len(df))
    col2.metric('Importe total', f"{df['imp_euros'].sum():,.0f} €" if 'imp_euros' in df else '—')
    col3.metric('Organismos distintos', df['organismo'].nunique())

    hoy = pd.Timestamp.today().normalize()
    activas = df[pd.to_datetime(df['f_limite'], errors='coerce') >= hoy]
    col4.metric('Activas (f. límite vigente)', len(activas))

    st.divider()

    col_izq, col_der = st.columns(2)

    # ── Tipo de contrato ─────────────────────
    with col_izq:
        st.subheader('Por tipo de contrato')
        if 'contrato' in df.columns:
            conteos = df['contrato'].value_counts().head(10)
            st.bar_chart(conteos)

    # ── Por área ────────────────────────────
    with col_der:
        st.subheader('Por área')
        if 'area' in df.columns:
            conteos_area = df['area'].value_counts().head(10)
            st.bar_chart(conteos_area)

    # ── Evolución publicaciones ──────────────
    st.subheader('Publicaciones por mes')
    if 'f_publi' in df.columns:
        df['f_publi_dt'] = pd.to_datetime(df['f_publi'], errors='coerce')
        por_mes = (
            df.dropna(subset=['f_publi_dt'])
              .set_index('f_publi_dt')
              .resample('ME')
              .size()
              .rename('licitaciones')
        )
        if not por_mes.empty:
            st.line_chart(por_mes)

    # ── Top organismos ───────────────────────
    st.subheader('Top 10 organismos por número de licitaciones')
    if 'organismo' in df.columns:
        top_org = df['organismo'].value_counts().head(10).reset_index()
        top_org.columns = ['Organismo', 'Licitaciones']
        st.dataframe(top_org, use_container_width=True, hide_index=True)
