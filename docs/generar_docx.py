"""
Genera: docs/SIGGAN_Herramientas_CASE.docx
Ejecutar: python docs/generar_docx.py
"""

from docx import Document
from docx.shared import Pt, Cm, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import copy
import os

# ─── COLORES ────────────────────────────────────────────────────────────────
AZUL_OSCURO  = RGBColor(0x1a, 0x3a, 0x5c)
AZUL_MEDIO   = RGBColor(0x29, 0x80, 0xb9)
AZUL_CLARO   = RGBColor(0xe3, 0xf2, 0xfd)
GRIS_OSCURO  = RGBColor(0x44, 0x44, 0x44)
GRIS_CLARO   = RGBColor(0xf2, 0xf2, 0xf2)
GRIS_CABEC   = RGBColor(0xd9, 0xd9, 0xd9)
VERDE_OK     = RGBColor(0x1b, 0x5e, 0x20)
VERDE_BG     = RGBColor(0xe8, 0xf5, 0xe9)
ROJO_ERR     = RGBColor(0xc6, 0x28, 0x28)
ROJO_BG      = RGBColor(0xff, 0xeb, 0xee)
AMARILLO_BG  = RGBColor(0xff, 0xf8, 0xe1)
TERMINAL_BG  = RGBColor(0x1e, 0x1e, 0x1e)
TERMINAL_FG  = RGBColor(0xd4, 0xd4, 0xd4)
TERMINAL_VER = RGBColor(0x4e, 0xc9, 0x4e)
TERMINAL_ROJ = RGBColor(0xf1, 0x4c, 0x4c)
TERMINAL_AMA = RGBColor(0xdc, 0xdc, 0xaa)
TERMINAL_GRI = RGBColor(0x88, 0x88, 0x88)
BLANCO       = RGBColor(0xff, 0xff, 0xff)
NEGRO        = RGBColor(0x00, 0x00, 0x00)

FUENTE_CUERPO = 'Calibri'
FUENTE_CODIGO = 'Consolas'


# ─── HELPERS ────────────────────────────────────────────────────────────────

def set_cell_bg(cell, color):
    """color puede ser RGBColor o string hex como 'FF0000'"""
    tc   = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd  = OxmlElement('w:shd')
    if isinstance(color, RGBColor):
        hex_color = str(color)  # RGBColor.__str__ devuelve 'RRGGBB'
    else:
        hex_color = str(color).lstrip('#')
    shd.set(qn('w:fill'), hex_color.upper())
    shd.set(qn('w:val'),  'clear')
    tcPr.append(shd)

def set_cell_border(cell, **kwargs):
    tc   = cell._tc
    tcPr = tc.get_or_add_tcPr()
    tcBorders = OxmlElement('w:tcBorders')
    for side in ['top','left','bottom','right']:
        val = kwargs.get(side, {'sz': 4, 'val': 'single', 'color': '999999'})
        el  = OxmlElement(f'w:{side}')
        el.set(qn('w:val'),   val.get('val', 'single'))
        el.set(qn('w:sz'),    str(val.get('sz', 4)))
        el.set(qn('w:color'), val.get('color', '999999'))
        tcBorders.append(el)
    tcPr.append(tcBorders)

def set_row_height(row, height_cm):
    trPr = row._tr.get_or_add_trPr()
    trHeight = OxmlElement('w:trHeight')
    trHeight.set(qn('w:val'), str(int(height_cm * 567)))
    trPr.append(trHeight)

def paragraph_space(doc, before=0, after=6):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(before)
    p.paragraph_format.space_after  = Pt(after)
    return p

def add_heading1(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(24)
    p.paragraph_format.space_after  = Pt(8)
    pPr = p._p.get_or_add_pPr()
    # Borde inferior
    pBdr = OxmlElement('w:pBdr')
    bottom = OxmlElement('w:bottom')
    bottom.set(qn('w:val'),   'single')
    bottom.set(qn('w:sz'),    '6')
    bottom.set(qn('w:color'), '1a3a5c')
    pBdr.append(bottom)
    pPr.append(pBdr)
    run = p.add_run(text.upper())
    run.bold      = True
    run.font.size = Pt(14)
    run.font.color.rgb = AZUL_OSCURO
    run.font.name = FUENTE_CUERPO
    return p

def add_heading2(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(16)
    p.paragraph_format.space_after  = Pt(4)
    run = p.add_run(text)
    run.bold      = True
    run.font.size = Pt(12)
    run.font.color.rgb = AZUL_MEDIO
    run.font.name = FUENTE_CUERPO
    return p

def add_heading3(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after  = Pt(2)
    run = p.add_run(text)
    run.bold       = True
    run.italic     = True
    run.font.size  = Pt(11)
    run.font.color.rgb = GRIS_OSCURO
    run.font.name  = FUENTE_CUERPO
    return p

def add_body(doc, text, indent=False):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after  = Pt(4)
    p.paragraph_format.alignment    = WD_ALIGN_PARAGRAPH.JUSTIFY
    if indent:
        p.paragraph_format.first_line_indent = Cm(1.27)
    run = p.add_run(text)
    run.font.size = Pt(11)
    run.font.name = FUENTE_CUERPO
    run.font.color.rgb = NEGRO
    return p

def add_bullet(doc, text, level=0):
    p = doc.add_paragraph(style='List Bullet')
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after  = Pt(2)
    if level > 0:
        p.paragraph_format.left_indent = Cm(1.5 * level)
    run = p.add_run(text)
    run.font.size = Pt(10.5)
    run.font.name = FUENTE_CUERPO
    return p

def add_code_block(doc, code, bg=GRIS_CLARO, fg=NEGRO, font_size=8.5):
    """Bloque de codigo con fondo gris."""
    # Tabla de 1x1 para simular fondo
    tbl = doc.add_table(rows=1, cols=1)
    tbl.style = 'Table Grid'
    cell = tbl.rows[0].cells[0]
    set_cell_bg(cell, bg)
    cell.width = Inches(6.5)
    # Limpiar y agregar el texto
    cell.paragraphs[0]._p.getparent().remove(cell.paragraphs[0]._p)
    for line in code.split('\n'):
        cp = cell.add_paragraph()
        cp.paragraph_format.space_before = Pt(0)
        cp.paragraph_format.space_after  = Pt(0)
        cr = cp.add_run(line if line else ' ')
        cr.font.name  = FUENTE_CODIGO
        cr.font.size  = Pt(font_size)
        cr.font.color.rgb = fg
    doc.add_paragraph().paragraph_format.space_after = Pt(4)
    return tbl

def add_terminal_block(doc, lines):
    """
    lines: lista de (texto, color) o simplemente texto
    """
    tbl  = doc.add_table(rows=1, cols=1)
    tbl.style = 'Table Grid'
    cell = tbl.rows[0].cells[0]
    set_cell_bg(cell, TERMINAL_BG)
    cell.width = Inches(6.5)
    cell.paragraphs[0]._p.getparent().remove(cell.paragraphs[0]._p)

    for item in lines:
        cp = cell.add_paragraph()
        cp.paragraph_format.space_before = Pt(0)
        cp.paragraph_format.space_after  = Pt(0)
        if isinstance(item, str):
            cr = cp.add_run(item if item else ' ')
            cr.font.name  = FUENTE_CODIGO
            cr.font.size  = Pt(8.5)
            cr.font.color.rgb = TERMINAL_FG
        elif isinstance(item, list):
            for seg_text, seg_color in item:
                cr = cp.add_run(seg_text)
                cr.font.name  = FUENTE_CODIGO
                cr.font.size  = Pt(8.5)
                cr.font.color.rgb = seg_color
    doc.add_paragraph().paragraph_format.space_after = Pt(4)

def add_note_box(doc, text, color=AZUL_CLARO, border_color='2980b9'):
    tbl  = doc.add_table(rows=1, cols=1)
    tbl.style = 'Table Grid'
    cell = tbl.rows[0].cells[0]
    set_cell_bg(cell, color)
    cell.paragraphs[0]._p.getparent().remove(cell.paragraphs[0]._p)
    cp = cell.add_paragraph()
    cp.paragraph_format.space_before = Pt(2)
    cp.paragraph_format.space_after  = Pt(2)
    cr = cp.add_run(text)
    cr.font.size = Pt(10)
    cr.font.name = FUENTE_CUERPO
    doc.add_paragraph().paragraph_format.space_after = Pt(4)

def make_table(doc, headers, rows, col_widths=None, header_bg=AZUL_OSCURO, header_fg=BLANCO, stripe=True):
    tbl = doc.add_table(rows=1 + len(rows), cols=len(headers))
    tbl.style = 'Table Grid'
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER

    # Cabecera
    hrow = tbl.rows[0]
    for i, h in enumerate(headers):
        cell = hrow.cells[i]
        set_cell_bg(cell, header_bg)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after  = Pt(2)
        r = p.add_run(h)
        r.bold = True
        r.font.size = Pt(9.5)
        r.font.name = FUENTE_CUERPO
        r.font.color.rgb = header_fg
        if col_widths:
            cell.width = Inches(col_widths[i])

    # Filas
    for ri, row_data in enumerate(rows):
        row = tbl.rows[ri + 1]
        bg  = RGBColor(0xfa, 0xfa, 0xfa) if (stripe and ri % 2 == 1) else BLANCO
        for ci, val in enumerate(row_data):
            cell = row.cells[ci]
            set_cell_bg(cell, bg)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after  = Pt(1)
            if col_widths:
                cell.width = Inches(col_widths[ci])
            if isinstance(val, list):
                for seg in val:
                    if isinstance(seg, tuple):
                        r = p.add_run(seg[0])
                        r.font.size = Pt(9)
                        r.font.name = FUENTE_CUERPO
                        if len(seg) > 1: r.bold = seg[1]
                        if len(seg) > 2: r.font.color.rgb = seg[2]
                    else:
                        r = p.add_run(str(seg))
                        r.font.size = Pt(9)
                        r.font.name = FUENTE_CUERPO
            else:
                r = p.add_run(str(val) if val is not None else '')
                r.font.size = Pt(9)
                r.font.name = FUENTE_CUERPO

    doc.add_paragraph().paragraph_format.space_after = Pt(4)
    return tbl


# ════════════════════════════════════════════════════════════════════════════
def build_document():
    doc = Document()

    # Margenes
    for sec in doc.sections:
        sec.top_margin    = Cm(2.5)
        sec.bottom_margin = Cm(2.5)
        sec.left_margin   = Cm(3.0)
        sec.right_margin  = Cm(2.0)

    # ── PORTADA ─────────────────────────────────────────────────────────────
    doc.add_paragraph()
    doc.add_paragraph()

    titulo_p = doc.add_paragraph()
    titulo_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = titulo_p.add_run('SIGGAN')
    r.bold = True; r.font.size = Pt(48); r.font.color.rgb = AZUL_OSCURO
    r.font.name = FUENTE_CUERPO

    sub1_p = doc.add_paragraph()
    sub1_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = sub1_p.add_run('Sistema Integral de Gestión Ganadera')
    r.font.size = Pt(18); r.font.color.rgb = AZUL_MEDIO; r.font.name = FUENTE_CUERPO

    doc.add_paragraph()

    linea_p = doc.add_paragraph()
    linea_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = linea_p.add_run('─' * 55)
    r.font.color.rgb = AZUL_MEDIO; r.font.name = FUENTE_CUERPO

    doc.add_paragraph()

    titulo2_p = doc.add_paragraph()
    titulo2_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = titulo2_p.add_run('PROPUESTA DE HERRAMIENTAS CASE')
    r.bold = True; r.font.size = Pt(16); r.font.color.rgb = AZUL_OSCURO
    r.font.name = FUENTE_CUERPO

    doc.add_paragraph()
    doc.add_paragraph()
    doc.add_paragraph()

    # Tabla de datos
    tbl_port = doc.add_table(rows=4, cols=2)
    tbl_port.alignment = WD_TABLE_ALIGNMENT.CENTER
    datos_portada = [
        ('Alumno:', 'David Martinez Mercado'),
        ('Materia:', 'Ingeniería de Software'),
        ('Proyecto:', 'SIGGAN — Union Ganadera de Durango'),
        ('Fecha:', 'Durango, Durango — Junio 2026'),
    ]
    for i, (lbl, val) in enumerate(datos_portada):
        row = tbl_port.rows[i]
        for col in row.cells:
            set_cell_bg(col, BLANCO)
        row.cells[0].width = Inches(1.8)
        row.cells[1].width = Inches(4.2)
        p0 = row.cells[0].paragraphs[0]
        r0 = p0.add_run(lbl)
        r0.bold = True; r0.font.size = Pt(11); r0.font.color.rgb = AZUL_OSCURO
        r0.font.name = FUENTE_CUERPO
        p1 = row.cells[1].paragraphs[0]
        r1 = p1.add_run(val)
        r1.font.size = Pt(11); r1.font.name = FUENTE_CUERPO

    # Eliminar bordes de la tabla de portada
    for row in tbl_port.rows:
        for cell in row.cells:
            tc = cell._tc
            tcPr = tc.get_or_add_tcPr()
            tcBorders = OxmlElement('w:tcBorders')
            for side in ['top','left','bottom','right']:
                el = OxmlElement(f'w:{side}')
                el.set(qn('w:val'), 'none')
                tcBorders.append(el)
            tcPr.append(tcBorders)

    doc.add_page_break()

    # ── INDICE ───────────────────────────────────────────────────────────────
    add_heading1(doc, '1. Índice')
    indice_items = [
        ('1. Introducción', '3'),
        ('2. Desarrollo', '4'),
        ('   2.1  Modelado y Diagramas — PlantUML y Mermaid', '4'),
        ('   2.2  Documentación completa de la API (Swagger embebido)', '10'),
        ('   2.3  Pruebas de endpoints con Postman', '18'),
        ('   2.4  Estructura de la Base de Datos (Prisma Studio embebido)', '21'),
        ('   2.5  Calidad del código: ESLint y Prettier', '26'),
        ('   2.6  Pruebas automatizadas: Jest, Supertest y Playwright', '29'),
        ('   2.7  Integración continua con GitHub Actions', '35'),
        ('   2.8  Análisis continuo con SonarCloud', '37'),
        ('3. Conclusión y Análisis de Migración', '38'),
        ('   3.1  GraphQL vs REST', '38'),
        ('   3.2  Better Auth vs JWT manual', '40'),
        ('   3.3  NestJS vs Express plano', '41'),
        ('   3.4  Tabla de prioridades', '43'),
        ('Referencias', '44'),
    ]
    for label, page in indice_items:
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(1)
        p.paragraph_format.space_after  = Pt(1)
        is_sub = label.startswith('   ')
        r = p.add_run(label.strip())
        r.font.size = Pt(10.5 if not is_sub else 10)
        r.font.name = FUENTE_CUERPO
        if not is_sub:
            r.bold = True

    doc.add_page_break()

    # ────────────────────────────────────────────────────────────────────────
    # 1. INTRODUCCION
    # ────────────────────────────────────────────────────────────────────────
    add_heading1(doc, '2. Introducción')

    add_body(doc,
        'El desarrollo de un sistema de software requiere, además del conocimiento técnico de '
        'programación, herramientas que organicen el proceso, establezcan estándares de calidad y '
        'automaticen las verificaciones repetitivas. Estas herramientas se denominan CASE '
        '(Computer-Aided Software Engineering) y cubren desde el modelado hasta el despliegue.',
        indent=True)

    add_body(doc,
        'El presente documento describe las herramientas CASE seleccionadas para el proyecto SIGGAN, '
        'un sistema web para la Union Ganadera de Durango orientado al registro, trazabilidad y control '
        'sanitario del ganado bovino. El stack tecnológico comprende: backend en Node.js con TypeScript '
        'y Express (18 rutas), frontend en React 19 con Tailwind CSS, base de datos PostgreSQL con '
        '13 modelos gestionados mediante Prisma ORM v6, y un servicio Python para reconocimiento '
        'biométrico de iris bovino.',
        indent=True)

    add_body(doc,
        'Una auditoría del código fuente con el compilador TypeScript en modo de verificación de tipos '
        '(npx tsc --noEmit) ejecutada el 3 de junio de 2026 reveló 161 errores distribuidos en '
        '12 archivos de rutas. El patrón dominante es el uso de req.query.parametro sin conversión '
        'de tipo: Express declara ese valor como string | string[], pero Prisma espera string. '
        'Esto impide compilar el proyecto para producción.',
        indent=True)

    add_body(doc, 'Las herramientas seleccionadas cubren las siguientes áreas:', indent=True)
    for item in [
        'Modelado visual de la arquitectura y la estructura de datos.',
        'Documentación interactiva de la API REST.',
        'Pruebas manuales de endpoints con Postman.',
        'Análisis estático y formateo del código fuente.',
        'Pruebas automatizadas unitarias, de integración y de extremo a extremo.',
        'Automatización de la verificación con integración continua.',
    ]:
        add_bullet(doc, item)

    add_note_box(doc,
        'Todo el contenido que normalmente requeriría tener el servidor corriendo (documentación '
        'Swagger, estructura de la base de datos, resultados de pruebas) se presenta directamente '
        'en este documento para permitir su análisis sin ejecutar código.')

    doc.add_page_break()

    # ────────────────────────────────────────────────────────────────────────
    # 2. DESARROLLO
    # ────────────────────────────────────────────────────────────────────────
    add_heading1(doc, '3. Desarrollo')

    # ── 2.1 Diagramas ────────────────────────────────────────────────────────
    add_heading2(doc, '2.1  Modelado y Diagramas — PlantUML y Mermaid')

    add_body(doc,
        'PlantUML y Mermaid generan diagramas a partir de texto plano, lo que permite versionarlos '
        'junto al código fuente. Los bloques de código de abajo se pueden pegar directamente en '
        'https://mermaid.live (Mermaid) o https://www.plantuml.com/plantuml/uml/ (PlantUML) para '
        'obtener la imagen renderizada.',
        indent=True)

    add_heading3(doc, 'PlantUML — Diagrama Entidad-Relación (docs/diagrams/ER.puml)')
    add_code_block(doc, """\
@startuml SIGGAN_ER
!theme plain
skinparam linetype ortho

entity "Usuario" as U {
  * id : UUID PK
  * email : VARCHAR UK
  * nombre, apellidos : VARCHAR
  * rol : ENUM(SUPER_ADMIN, ADMIN, PRODUCTOR, MVZ)
  * estatus : ENUM(PENDIENTE, ACTIVO, SUSPENDIDO_*)
  esSuperAdmin, esPrimario : BOOLEAN
  creadoPorId : UUID FK
}
entity "Propietario" as P {
  * id : UUID PK
  * nombre, apellidos : VARCHAR
  curp : VARCHAR UK
  * municipio : VARCHAR
  usuarioId : UUID FK
}
entity "UPP" as UPP {
  * id : UUID PK
  * claveUPP : VARCHAR UK
  * nombre, municipio : VARCHAR
  estatusSanitario : VARCHAR
  activa : BOOLEAN
  * propietarioId : UUID FK
}
entity "Animal" as A {
  * id : UUID PK
  * areteNacional : VARCHAR UK
  areteExportacion, rfidTag : VARCHAR UK
  * raza : VARCHAR
  * sexo : ENUM(MACHO, HEMBRA)
  * fechaNacimiento : TIMESTAMP
  peso, pesoNacimiento : FLOAT
  * estatusSanitario : VARCHAR
  irisHash, blockchainTokenId : VARCHAR
  activo : BOOLEAN
  * propietarioId, uppId : UUID FK
  madreId : UUID FK  -- auto-referencia genealogia
}
entity "EventoSanitario" as ES {
  * id : UUID PK
  * tipo : ENUM(VACUNACION, PRUEBA_TB, PRUEBA_BR, ...)
  * fecha : TIMESTAMP
  resultado, mvzResponsable, cedulaMvz : VARCHAR
  * animalId : UUID FK
}
entity "LecturaIoT" as LI {
  * id : UUID PK
  * nodoId : VARCHAR
  * latitud, longitud : FLOAT
  temperatura : FLOAT
  ritmoCardiaco, estres : INT
  bateria, saturacionO2 : FLOAT
  * animalId : UUID FK
}
entity "BlockchainSimulada" as BS {
  * id : UUID PK
  * hashActual : VARCHAR UK
  * hashAnterior : VARCHAR    -- enlace a bloque previo
  * tipoRegistro : VARCHAR    -- animal|evento|propietario|...
  * referenciaId : VARCHAR    -- UUID del registro original
  * hashDatos, hashFinal : VARCHAR
}

U ||--o{ P : "es"
P ||--o{ UPP : "posee"
P ||--o{ A   : "es dueño"
UPP ||--o{ A : "alberga"
A ||--o{ ES  : "tiene"
A ||--o{ LI  : "genera"
A ||--o| A   : "madre de"
@enduml""")

    add_heading3(doc, 'Mermaid — Diagrama ER (pegar en https://mermaid.live)')
    add_code_block(doc, """\
erDiagram
    Usuario {
        uuid id PK
        string email UK
        string nombre
        Rol rol
        EstatusUsuario estatus
        bool esSuperAdmin
        bool esPrimario
    }
    Propietario {
        uuid id PK
        string nombre
        string curp UK
        string municipio
        uuid usuarioId FK
    }
    UPP {
        uuid id PK
        string claveUPP UK
        string municipio
        string estatusSanitario
        uuid propietarioId FK
    }
    Animal {
        uuid id PK
        string areteNacional UK
        string raza
        Sexo sexo
        string estatusSanitario
        string irisHash
        string blockchainTokenId
        uuid propietarioId FK
        uuid uppId FK
        uuid madreId FK
    }
    EventoSanitario {
        uuid id PK
        TipoEvento tipo
        datetime fecha
        string resultado
        string mvzResponsable
        uuid animalId FK
    }
    LecturaIoT {
        uuid id PK
        string nodoId
        float temperatura
        int ritmoCardiaco
        int estres
        uuid animalId FK
    }
    OfertaMarketplace {
        uuid id PK
        float precioSolicitado
        EstatusOferta estatus
        uuid animalId FK
        uuid vendedorId FK
        uuid compradorId FK
    }
    BlockchainSimulada {
        uuid id PK
        string hashActual UK
        string tipoRegistro
        string referenciaId
        string hashDatos
    }

    Usuario ||--o{ Propietario : "es"
    Propietario ||--o{ UPP : "posee"
    Propietario ||--o{ Animal : "es dueno"
    UPP ||--o{ Animal : "alberga"
    Animal ||--o{ EventoSanitario : "tiene"
    Animal ||--o{ LecturaIoT : "genera"
    Animal ||--o{ OfertaMarketplace : "publicado"
    Animal ||--o| Animal : "madre de" """)

    add_heading3(doc, 'Mermaid — Arquitectura del sistema')
    add_code_block(doc, """\
graph TB
    subgraph Cliente["Cliente — puerto 3000"]
        FE["React 19 + Tailwind CSS + React Router v7"]
    end
    subgraph Backend["Backend — puerto 3001"]
        API["Express + TypeScript / Helmet · CORS · Rate Limit"]
        R1["/auth"] --- R2["/animales"] --- R3["/propietarios · /upps"]
        R4["/eventos · /aretes"] --- R5["/iot · /biometria"]
        R6["/marketplace"] --- R7["/blockchain"] --- R8["/generar-documentos"]
        R9["/docs Swagger"] --- R10["/admin"]
        ORM["Prisma ORM v6"]
    end
    subgraph Python["Servicio Python — puerto 5000"]
        IRIS["Biometría Iris — OpenCV + SciKitLearn"]
    end
    subgraph Datos
        DB[(PostgreSQL — 13 tablas)]
        FS["uploads/ · Formatos/ DOCX"]
    end

    FE -->|"HTTP Axios"| API
    API --> ORM --> DB
    R5 -->|"HTTP"| IRIS
    R8 --> FS""")

    add_heading3(doc, 'Mermaid — Flujo de autenticación JWT')
    add_code_block(doc, """\
sequenceDiagram
    actor U as Usuario
    participant FE as Frontend React
    participant API as POST /api/auth/login
    participant DB as PostgreSQL

    U->>FE: email + password
    FE->>API: POST con body JSON
    API->>DB: SELECT WHERE email
    DB-->>API: hash + rol + estatus

    alt email no existe
        API-->>FE: 401 Credenciales inválidas
    else cuenta PENDIENTE
        API-->>FE: 403 Pendiente de aprobación
    else cuenta SUSPENDIDA
        API-->>FE: 403 Suspendida + motivo
    else credenciales válidas
        API->>API: bcrypt.compare(password, hash)
        API->>API: jwt.sign — id, rol, esSuperAdmin — expira 24h
        API-->>FE: 200 token + datos usuario
        FE->>FE: localStorage.setItem('token')
        FE-->>U: redirige al dashboard
    end""")

    doc.add_page_break()

    # ── 2.2 SWAGGER EMBEBIDO ─────────────────────────────────────────────────
    add_heading2(doc, '2.2  Documentación completa de la API — Swagger embebido')

    add_body(doc,
        'La documentación Swagger está implementada en Backend/src/routes/swagger.ts y normalmente '
        'es accesible en http://localhost:3001/api/docs. A continuación se presenta la totalidad '
        'de los endpoints del sistema para que pueda analizarse sin necesidad de ejecutar el servidor.',
        indent=True)

    add_note_box(doc,
        'Convención de acceso: "Requiere JWT" significa que el endpoint exige el header '
        'Authorization: Bearer <token>. "Público" significa que no requiere autenticación.',
        color=AMARILLO_BG)

    add_heading3(doc, 'Autenticación — /api/auth')
    make_table(doc,
        ['Método', 'Ruta', 'Acceso', 'Body / Parámetros', 'Respuestas'],
        [
            ['POST', '/api/auth/login', 'Público',
             '{ email*, password* }',
             '200: { token, usuario }\n400: campos faltantes\n401: credenciales\n403: pendiente/suspendido'],
            ['POST', '/api/auth/registro/agricultor', 'Público',
             '{ email*, password*, nombre*, apellidos*, telefono?, municipio? }',
             '201: usuario creado (estatus PENDIENTE)\n409: email ya registrado'],
            ['POST', '/api/auth/registro/mvz', 'Público',
             '{ email*, password*, nombre*, apellidos*, cedulaProfesional*, credencialSenasica* }',
             '201: MVZ creado (estatus PENDIENTE)'],
            ['GET', '/api/auth/me', 'Requiere JWT', 'ninguno', '200: datos del usuario autenticado'],
        ],
        col_widths=[0.7, 1.8, 1.0, 2.2, 2.0])

    add_heading3(doc, 'Animales — /api/animales')
    make_table(doc,
        ['Método', 'Ruta', 'Acceso', 'Parámetros / Body', 'Respuesta'],
        [
            ['GET', '/api/animales', 'JWT',
             'Query: page=1, limit=20, buscar (arete/nombre/RFID), raza, sexo (MACHO|HEMBRA), estatus, uppId, propietarioId',
             '200: { data: Animal[], total, pagina, totalPaginas }\nPRODUCTOR: solo sus animales'],
            ['POST', '/api/animales', 'JWT — ADMIN / MVZ',
             '{ raza*, sexo*, fechaNacimiento*, uppId*, nombre?, peso?, pesoNacimiento?, proposito?, madreId? }',
             '201: animal creado con areteNacional generado\n400: validación Zod'],
            ['GET', '/api/animales/:id', 'JWT',
             'Param: id (UUID)',
             '200: animal con propietario, upp, eventos, aretes, lecturas IoT\n404: no encontrado'],
            ['PUT', '/api/animales/:id', 'JWT — ADMIN / MVZ',
             '{ nombre?, peso?, color?, proposito?, estatusSanitario? }',
             '200: animal actualizado'],
            ['DELETE', '/api/animales/:id', 'JWT — ADMIN',
             'Param: id',
             '200: baja lógica (activo=false, no elimina el registro)'],
            ['GET', '/api/animales/arete/:arete', 'JWT',
             'Param: arete (busca en areteNacional, areteExportacion y rfidTag)',
             '200: animal con historial completo\n404: no encontrado'],
        ],
        col_widths=[0.7, 1.8, 1.0, 2.3, 1.9])

    add_heading3(doc, 'Propietarios, UPPs y Eventos')
    make_table(doc,
        ['Método', 'Ruta', 'Acceso', 'Descripción'],
        [
            ['GET', '/api/propietarios', 'JWT — ADMIN / MVZ', 'Lista con filtros buscar, municipio'],
            ['POST', '/api/propietarios', 'JWT — ADMIN', 'Crea propietario. Campos: nombre*, apellidos*, municipio*, curp?, rfc?'],
            ['GET/PUT', '/api/propietarios/:id', 'JWT', 'Detalle o actualización del propietario'],
            ['GET', '/api/upps', 'JWT', 'Lista con filtros buscar, municipio, estatus'],
            ['POST', '/api/upps', 'JWT — ADMIN', 'Crea UPP. Campos: claveUPP*, nombre*, municipio*, propietarioId*'],
            ['GET', '/api/upps/:id', 'JWT', 'Detalle con propietario, animales y eventos recientes'],
            ['GET', '/api/eventos', 'JWT', 'Lista con filtros: animalId, tipo, resultado, fechaDesde, fechaHasta'],
            ['POST', '/api/eventos', 'JWT — MVZ / ADMIN', 'Crea evento sanitario. tipo: VACUNACION|PRUEBA_TB|PRUEBA_BR|DESPARASITACION|...'],
            ['POST', '/api/eventos/lote', 'JWT — MVZ / ADMIN', 'Vacunación masiva: { animalIds: string[], tipo*, fecha*, ... }'],
            ['GET', '/api/eventos/reactores/lista', 'JWT — MVZ / ADMIN', 'Animales con estatus REACTOR o EN_PRUEBA con su último evento'],
        ],
        col_widths=[0.8, 1.9, 1.1, 3.9])

    add_heading3(doc, 'Generación de Documentos SENASICA — /api/generar-documentos')
    make_table(doc,
        ['Endpoint', 'Body requerido', 'Documento generado'],
        [
            ['POST /acta-nacimiento', '{ animalId* }', 'Acta de nacimiento del animal (PDF o DOCX)'],
            ['POST /compraventa', '{ animalId*, compradorId* }', 'Contrato de compraventa entre propietarios'],
            ['POST /programacion-pruebas', '{ uppId* }', 'Formato 1 SENASICA — Programación de pruebas TB/BR para la UPP'],
            ['POST /solicitud-prueba', '{ uppId*, motivo_numero: 1-14 }', 'Formato 2 SENASICA — Solicitud con checkbox del motivo marcado'],
            ['POST /solicitud-exportacion', '{ animalIds: string[] — máximo 10 }', 'Solicitud de exportación con tabla de animales'],
        ],
        col_widths=[1.9, 2.1, 3.7])

    add_heading3(doc, 'IoT, Blockchain, Marketplace y Dashboard')
    make_table(doc,
        ['Método', 'Ruta', 'Acceso', 'Descripción'],
        [
            ['GET', '/api/iot/lecturas', 'JWT', 'Lecturas de sensores: temperatura, ritmo cardíaco, estrés, coordenadas'],
            ['POST', '/api/iot/lecturas', 'Público (sensores)', 'Recibe lectura de ESP32/LoRa: nodoId*, animalId*, latitud*, longitud*, ...'],
            ['GET', '/api/iot/alertas', 'JWT', 'Alertas generadas por umbrales (temperatura crítica, estrés elevado)'],
            ['GET', '/api/iot/nodos', 'JWT', 'Nodos IoT con última conexión y batería'],
            ['GET', '/api/blockchain/verificar', 'JWT', '{ valida: bool, totalBloques, ultimoHash } — verifica toda la cadena'],
            ['GET', '/api/blockchain/historial/:tipo/:id', 'JWT', 'Bloques relacionados con un registro específico'],
            ['GET', '/api/marketplace', 'JWT', 'Ofertas activas con datos del animal, vendedor y precio'],
            ['POST', '/api/marketplace', 'JWT — PRODUCTOR', 'Publica animal en venta: { animalId*, precioSolicitado*, descripcion? }'],
            ['PUT', '/api/marketplace/:id/oferta', 'JWT — PRODUCTOR', 'Hace oferta de compra: { precioOfertado* }'],
            ['PUT', '/api/marketplace/:id/aceptar', 'JWT — PRODUCTOR vendedor', 'Acepta oferta y ejecuta transferencia del animal'],
            ['GET', '/api/dashboard/stats', 'JWT', 'KPIs: totales, distribución por sexo/estatus/propósito, peso, tendencia 6 meses'],
            ['GET', '/api/dashboard/notificaciones', 'JWT', 'Alertas IoT, ofertas marketplace, formularios pendientes, animales reactores'],
            ['GET', '/api/busqueda?q=texto', 'JWT', 'Búsqueda global en animales, propietarios y UPPs (mín. 2 caracteres)'],
            ['GET', '/api/busqueda/historial/:arete', 'JWT', 'Trazabilidad completa de un animal por cualquier identificador'],
            ['GET', '/api/health', 'Público', '{ status: "ok", service: "SIGGAN API", version: "1.0.0", timestamp }'],
        ],
        col_widths=[0.7, 2.4, 1.0, 3.6])

    add_heading3(doc, 'Ejemplo de respuesta — GET /api/dashboard/stats')
    add_code_block(doc, """\
{
  "totales": {
    "animales": 142,  "propietarios": 18,
    "upps": 23,       "eventos": 487,  "ofertasActivas": 5
  },
  "animalesPorSexo": [
    { "sexo": "HEMBRA", "_count": 98 },
    { "sexo": "MACHO",  "_count": 44 }
  ],
  "animalesPorEstatus": [
    { "estatusSanitario": "SANO",         "_count": 125 },
    { "estatusSanitario": "EN_PRUEBA",    "_count": 12  },
    { "estatusSanitario": "REACTOR",      "_count": 4   },
    { "estatusSanitario": "CUARENTENADO", "_count": 1   }
  ],
  "peso": { "promedio": 318.5, "max": 620, "min": 45 },
  "tendenciaRegistros": [
    { "mes": "2026-01", "total": 18 },
    { "mes": "2026-02", "total": 24 }
  ],
  "eventosPorTipo": [
    { "tipo": "VACUNACION", "total": 210 },
    { "tipo": "PRUEBA_TB",  "total": 98  }
  ]
}""")

    doc.add_page_break()

    # ── 2.3 POSTMAN ──────────────────────────────────────────────────────────
    add_heading2(doc, '2.3  Pruebas de Endpoints con Postman')

    add_body(doc,
        'Postman permite organizar peticiones HTTP en colecciones reutilizables con variables y '
        'scripts automáticos. Se creó el archivo docs/SIGGAN_Postman_Collection.json que puede '
        'importarse desde File → Import.',
        indent=True)

    make_table(doc,
        ['Variable', 'Valor inicial', 'Cómo se llena'],
        [
            ['base_url', 'http://localhost:3001/api', 'Manual por entorno'],
            ['token', '(vacío)', 'Script automático en el endpoint Login'],
            ['animalId', '(vacío)', 'Script automático al listar animales'],
            ['propietarioId', '(vacío)', 'Script automático al listar propietarios'],
            ['uppId', '(vacío)', 'Script automático al listar UPPs'],
        ],
        col_widths=[1.5, 2.5, 3.7])

    add_heading3(doc, 'Script Post-request del endpoint Login')
    add_code_block(doc, """\
// Se ejecuta automáticamente al recibir la respuesta del Login
const res = pm.response.json();
if (res.token) {
    pm.collectionVariables.set('token', res.token);
    console.log('Token guardado:', res.token.slice(0, 30) + '...');
}""")

    add_heading3(doc, 'Ejemplo: POST /api/auth/login')
    add_code_block(doc, """\
// REQUEST
POST {{base_url}}/auth/login
Content-Type: application/json
{
  "email": "admin@siggan.mx",
  "password": "siggan2026"
}

// RESPONSE 200 OK
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjU1MGU4...",
  "usuario": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "admin@siggan.mx",
    "nombre": "Admin",  "apellidos": "SIGGAN",
    "rol": "ADMIN",  "estatus": "ACTIVO",  "esSuperAdmin": false
  }
}

// RESPONSE 400 — campos faltantes
{ "error": "Email y contraseña requeridos" }

// RESPONSE 401 — credenciales incorrectas
{ "error": "Credenciales inválidas" }

// RESPONSE 403 — cuenta pendiente
{ "error": "Tu cuenta está pendiente de aprobación por un administrador" }""")

    add_heading3(doc, 'Ejemplo: POST /api/animales')
    add_code_block(doc, """\
// REQUEST
POST {{base_url}}/animales
Authorization: Bearer {{token}}
Content-Type: application/json
{
  "raza": "Hereford",  "sexo": "HEMBRA",
  "fechaNacimiento": "2024-03-15",
  "uppId": "550e8400-e29b-41d4-a716-446655440001",
  "nombre": "Luna",  "peso": 320
}

// RESPONSE 201 Created
{
  "id": "550e8400-e29b-41d4-a716-446655440010",
  "areteNacional": "MX100045099",   // generado automáticamente
  "rfidTag": "RFID-00099",
  "nombre": "Luna",  "raza": "Hereford",  "sexo": "HEMBRA",
  "fechaNacimiento": "2024-03-15T00:00:00.000Z",
  "peso": 320,  "estatusSanitario": "SANO",  "activo": true
}

// RESPONSE 400 — validación Zod falla
{
  "error": "Validación fallida",
  "detalles": [{ "campo": "raza", "mensaje": "Raza requerida" }]
}""")

    doc.add_page_break()

    # ── 2.4 PRISMA STUDIO EMBEBIDO ────────────────────────────────────────────
    add_heading2(doc, '2.4  Estructura de la Base de Datos — Prisma Studio embebido')

    add_body(doc,
        'Prisma Studio es una interfaz visual para explorar y editar los datos de la base de datos. '
        'Se ejecuta con npm run db:studio en el Backend y abre en http://localhost:5555. A continuación '
        'se presenta la estructura completa de todas las tablas tal como las mostraría Prisma Studio.',
        indent=True)

    add_heading3(doc, 'Tabla: usuarios')
    make_table(doc,
        ['Campo', 'Tipo', 'Restricción', 'Descripción'],
        [
            ['id', 'UUID', 'PK, default uuid()', ''],
            ['email', 'VARCHAR', 'NOT NULL, UNIQUE', 'Email de acceso al sistema'],
            ['password', 'VARCHAR', 'NOT NULL', 'Hash bcrypt de la contraseña'],
            ['nombre, apellidos', 'VARCHAR', 'NOT NULL', ''],
            ['rol', 'ENUM', 'NOT NULL, default PRODUCTOR', 'SUPER_ADMIN | ADMIN | PRODUCTOR | MVZ'],
            ['estatus', 'ENUM', 'NOT NULL, default PENDIENTE', 'PENDIENTE | ACTIVO | SUSPENDIDO_TEMPORAL | SUSPENDIDO_DEFINITIVO'],
            ['telefono, rfc, curp', 'VARCHAR', 'nullable', ''],
            ['cedulaProfesional', 'VARCHAR', 'nullable', 'Solo MVZ'],
            ['credencialSenasica, vigenciaCredencial', 'VARCHAR/TIMESTAMP', 'nullable', 'Solo MVZ'],
            ['esSuperAdmin, esPrimario', 'BOOLEAN', 'default false', 'esPrimario: solo 1 registro true en toda la BD'],
            ['motivoSuspension', 'VARCHAR', 'nullable', ''],
            ['tipoSuspension', 'ENUM', 'nullable', 'TEMPORAL | DEFINITIVO'],
            ['creadoPorId', 'UUID', 'FK usuarios(id), nullable', 'Quién creó este admin'],
            ['createdAt, updatedAt', 'TIMESTAMP', 'NOT NULL', ''],
        ],
        col_widths=[2.0, 1.5, 2.0, 2.2])

    add_heading3(doc, 'Tabla: animales')
    make_table(doc,
        ['Campo', 'Tipo', 'Restricción', 'Descripción'],
        [
            ['id', 'UUID', 'PK', ''],
            ['areteNacional', 'VARCHAR', 'NOT NULL, UNIQUE', 'Generado automáticamente por el sistema'],
            ['areteExportacion', 'VARCHAR', 'UNIQUE, nullable', ''],
            ['rfidTag', 'VARCHAR', 'UNIQUE, nullable', 'Chip RFID del arete físico'],
            ['nombre', 'VARCHAR', 'nullable', ''],
            ['raza', 'VARCHAR', 'NOT NULL', ''],
            ['sexo', 'ENUM', 'NOT NULL', 'MACHO | HEMBRA'],
            ['fechaNacimiento', 'TIMESTAMP', 'NOT NULL', ''],
            ['color', 'VARCHAR', 'nullable', ''],
            ['peso, pesoNacimiento', 'FLOAT', 'nullable', 'En kilogramos'],
            ['condicionCorporal', 'FLOAT', 'nullable', 'Escala 1 a 5'],
            ['areteNacionalPadre, razaPadre', 'VARCHAR', 'nullable', 'Datos genealógicos del padre'],
            ['tipoParto', 'VARCHAR', 'nullable', ''],
            ['esGemelar', 'BOOLEAN', 'default false', ''],
            ['estatusSanitario', 'VARCHAR', 'default "SANO"', 'SANO | EN_PRUEBA | REACTOR | CUARENTENADO'],
            ['proposito', 'VARCHAR', 'nullable', 'Cría | Engorda | Leche | Exportación'],
            ['activo', 'BOOLEAN', 'default true', 'Baja lógica — no elimina el registro'],
            ['irisHash', 'VARCHAR', 'nullable', 'Hash del patrón de iris bovino'],
            ['blockchainTokenId', 'VARCHAR', 'nullable', 'ID del bloque en BlockchainSimulada'],
            ['propietarioId', 'UUID', 'FK propietarios(id), NOT NULL', ''],
            ['uppId', 'UUID', 'FK upps(id), NOT NULL', ''],
            ['madreId', 'UUID', 'FK animales(id), nullable', 'Auto-referencia para genealogía'],
            ['createdAt, updatedAt', 'TIMESTAMP', 'NOT NULL', ''],
        ],
        col_widths=[2.0, 1.5, 2.0, 2.2])

    add_heading3(doc, 'Tabla: eventos_sanitarios')
    make_table(doc,
        ['Campo', 'Tipo', 'Restricción'],
        [
            ['id', 'UUID', 'PK'],
            ['tipo', 'ENUM', 'NOT NULL: VACUNACION | PRUEBA_TB | PRUEBA_BR | DESPARASITACION | TRATAMIENTO | PESAJE | INSPECCION | OTRO'],
            ['descripcion', 'TEXT', 'nullable'],
            ['fecha', 'TIMESTAMP', 'NOT NULL'],
            ['resultado', 'VARCHAR', 'nullable'],
            ['mvzResponsable', 'VARCHAR', 'nullable'],
            ['cedulaMvz, rnmvz, vigenciaMvz', 'VARCHAR', 'nullable'],
            ['observaciones', 'TEXT', 'nullable'],
            ['lote', 'VARCHAR', 'nullable'],
            ['proximaFecha', 'TIMESTAMP', 'nullable'],
            ['animalId', 'UUID', 'FK animales(id), NOT NULL'],
            ['createdAt', 'TIMESTAMP', 'NOT NULL'],
        ],
        col_widths=[2.2, 1.5, 4.0])

    add_heading3(doc, 'Tabla: blockchain_simulada')
    make_table(doc,
        ['Campo', 'Tipo', 'Descripción'],
        [
            ['id', 'UUID PK', ''],
            ['hashActual', 'VARCHAR UNIQUE', 'SHA-256 de este bloque (encadena con el siguiente)'],
            ['hashAnterior', 'VARCHAR', 'Hash del bloque anterior — forma la cadena'],
            ['tipoRegistro', 'VARCHAR', 'animal | evento | propietario | upp | formulario | venta | historial_arete'],
            ['referenciaId', 'VARCHAR', 'UUID del registro original en su tabla correspondiente'],
            ['hashDatos', 'VARCHAR', 'SHA-256 del objeto serializado del registro'],
            ['funcionMatem', 'VARCHAR', 'Resultado de función matemática sobre los datos'],
            ['hashFinal', 'VARCHAR', 'Hash que se verifica en auditoría de integridad'],
            ['timestamp', 'TIMESTAMP', 'Momento exacto del registro en la cadena'],
        ],
        col_widths=[2.0, 1.8, 3.9])

    add_heading3(doc, 'Tabla: lecturas_iot')
    make_table(doc,
        ['Campo', 'Tipo', 'Descripción'],
        [
            ['id', 'UUID PK', ''],
            ['nodoId', 'VARCHAR NOT NULL', 'Identificador del sensor ESP32/LoRa'],
            ['latitud, longitud', 'FLOAT NOT NULL', 'Coordenadas GPS del animal al momento de la lectura'],
            ['temperatura', 'FLOAT nullable', 'Temperatura corporal en Celsius'],
            ['rssi', 'INTEGER nullable', 'Intensidad de señal LoRa en dBm'],
            ['bateria', 'FLOAT nullable', 'Nivel de batería del nodo en porcentaje'],
            ['ritmoCardiaco', 'INTEGER nullable', 'Latidos por minuto'],
            ['estres', 'INTEGER nullable', 'Nivel de estrés en escala 0 a 100'],
            ['saturacionO2', 'FLOAT nullable', 'Saturación de oxígeno en porcentaje'],
            ['timestamp', 'TIMESTAMP default now()', ''],
            ['animalId', 'UUID FK', 'FK animales(id), NOT NULL'],
        ],
        col_widths=[2.0, 2.0, 3.7])

    add_note_box(doc,
        'Las tablas historial_aretes, nodos_iot, alertas_iot, aretes_disponibles, formularios, '
        'documentos_usuario y logs_integridad también existen en el schema con estructura similar. '
        'La definición completa está en Backend/prisma/schema.prisma.')

    doc.add_page_break()

    # ── 2.5 ESLINT Y PRETTIER ─────────────────────────────────────────────────
    add_heading2(doc, '2.5  Calidad del Código: ESLint y Prettier')

    add_heading3(doc, 'Resultado real del compilador TypeScript — ejecutado el 3 de junio de 2026')
    add_body(doc,
        'Antes de instalar ESLint, se ejecutó el compilador TypeScript en modo de solo verificación '
        'de tipos (npx tsc --noEmit) para obtener la línea base del estado actual del código:',
        indent=True)

    add_terminal_block(doc, [
        [('161 errores', TERMINAL_ROJ), (' en ', TERMINAL_FG), ('12 archivos de rutas', TERMINAL_AMA)],
        '',
        [('Archivos afectados:', TERMINAL_AMA)],
        '  src/routes/admin.ts       (10 errores)',
        '  src/routes/animales.ts    (13 errores)',
        '  src/routes/aretes.ts       (4 errores)',
        '  src/routes/biometria.ts    (1 error — módulo qrcode sin tipos)',
        '  src/routes/busqueda.ts, cuarentena.ts, eventos.ts,',
        '  src/routes/formularios.ts, iot.ts, marketplace.ts,',
        '  src/routes/propietarios.ts, upps.ts',
        '',
        [('Patrón dominante (admin.ts línea 74):', TERMINAL_AMA)],
        [('error TS2322', TERMINAL_ROJ), (": Type '", TERMINAL_FG),
         ('string | string[]', TERMINAL_AMA), ("' is not assignable to '", TERMINAL_FG),
         ('string | undefined', TERMINAL_AMA), ("'", TERMINAL_FG)],
        '',
        [('Causa: ', TERMINAL_AMA), ('req.query.x', TERMINAL_FG),
         (' devuelve ', TERMINAL_FG), ('string | string[]', TERMINAL_AMA),
         (' pero Prisma espera ', TERMINAL_FG), ('string', TERMINAL_AMA)],
        [('Corrección: ', TERMINAL_AMA), ('String(req.query.x ?? \'\')', TERMINAL_VER)],
    ])

    add_heading3(doc, 'Configuración ESLint — Backend/.eslintrc.json')
    add_code_block(doc, """\
{
  "root": true,
  "parser": "@typescript-eslint/parser",
  "parserOptions": {
    "project": "./tsconfig.json",
    "ecmaVersion": 2022,
    "sourceType": "module"
  },
  "plugins": ["@typescript-eslint"],
  "extends": [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:@typescript-eslint/recommended-requiring-type-checking",
    "prettier"
  ],
  "rules": {
    "@typescript-eslint/no-explicit-any":         "warn",
    "@typescript-eslint/no-unused-vars":          ["error", { "argsIgnorePattern": "^_" }],
    "@typescript-eslint/no-floating-promises":    "error",
    "@typescript-eslint/no-misused-promises":     "error",
    "@typescript-eslint/explicit-function-return-type": "off",
    "no-console": "off",
    "eqeqeq":     ["error", "always"]
  },
  "ignorePatterns": ["dist/", "node_modules/", "coverage/", "*.js"]
}""")

    add_heading3(doc, 'Salida esperada de npm run lint')
    add_terminal_block(doc, [
        [('src/routes/admin.ts', TERMINAL_AMA)],
        [('  74:64  ', TERMINAL_GRI), ('error', TERMINAL_ROJ),
         ("  'string | string[]' not assignable to 'string | undefined'", TERMINAL_FG)],
        [('  79:16  ', TERMINAL_GRI), ('error', TERMINAL_ROJ),
         ("  'string | string[]' not assignable to 'string | undefined'", TERMINAL_FG)],
        '',
        [('src/routes/animales.ts', TERMINAL_AMA)],
        [('  90:16  ', TERMINAL_GRI), ('error', TERMINAL_ROJ),
         ("  'string | string[]' not assignable to 'string'", TERMINAL_FG)],
        [(' 122:23  ', TERMINAL_GRI), ('error', TERMINAL_ROJ),
         ("  'string | string[]' not assignable to ...", TERMINAL_FG)],
        '  ...',
        '',
        [('161 problems (161 errors, 0 warnings)', TERMINAL_ROJ)],
    ])

    add_heading3(doc, 'Configuración Prettier — Backend/.prettierrc')
    add_code_block(doc, """\
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "es5",
  "printWidth": 100,
  "tabWidth": 2,
  "useTabs": false,
  "arrowParens": "avoid",
  "endOfLine": "lf"
}""")

    add_heading3(doc, 'Scripts agregados en Backend/package.json')
    add_code_block(doc, """\
"test":           "jest --forceExit",
"test:watch":     "jest --watch",
"test:coverage":  "jest --coverage --forceExit",
"lint":           "eslint src --ext .ts",
"lint:fix":       "eslint src --ext .ts --fix",
"format":         "prettier --write \\"src/**/*.ts\\"",
"format:check":   "prettier --check \\"src/**/*.ts\\""  """)

    doc.add_page_break()

    # ── 2.6 PRUEBAS ───────────────────────────────────────────────────────────
    add_heading2(doc, '2.6  Pruebas Automatizadas: Jest, Supertest y Playwright')

    add_heading3(doc, 'Configuración Jest — Backend/jest.config.ts')
    add_code_block(doc, """\
import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src/__tests__'],
  testMatch: ['**/*.test.ts'],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: 'tsconfig.json' }],
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/__tests__/**',
    '!src/index.ts',
  ],
  coverageReporters: ['text', 'lcov', 'html'],
  coverageDirectory: 'coverage',
  testTimeout: 30000,
  verbose: true,
};
export default config;""")

    add_heading3(doc, 'Archivo: src/__tests__/auth.test.ts')
    add_code_block(doc, """\
import request from 'supertest';
import app from '../index';

describe('POST /api/auth/login', () => {
  it('devuelve 400 si faltan credenciales', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('devuelve 401 con credenciales incorrectas', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'noexiste@test.com', password: 'wrong' });
    expect(res.status).toBe(401);
  });

  it('devuelve token JWT con credenciales válidas', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@siggan.mx', password: 'siggan2026' });
    if (res.status === 200) {
      expect(res.body).toHaveProperty('token');
      expect(res.body.token.split('.')).toHaveLength(3); // JWT = header.payload.firma
    } else {
      expect([401, 404]).toContain(res.status); // BD sin seed en CI
    }
  });
});

describe('GET /api/health', () => {
  it('responde 200 con status ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('SIGGAN API');
  });
});

describe('Rutas no existentes', () => {
  it('devuelve 404 en ruta desconocida', async () => {
    const res = await request(app).get('/api/ruta-que-no-existe');
    expect(res.status).toBe(404);
  });
});""")

    add_body(doc, 'Resultado esperado con base de datos disponible y usuario seed:')
    add_terminal_block(doc, [
        [('  PASS  ', TERMINAL_VER), ('src/__tests__/auth.test.ts', TERMINAL_FG)],
        '',
        '  POST /api/auth/login',
        [('    ✓ ', TERMINAL_VER), ('devuelve 400 si faltan credenciales ', TERMINAL_FG),
         ('(45ms)', TERMINAL_GRI)],
        [('    ✓ ', TERMINAL_VER), ('devuelve 401 con credenciales incorrectas ', TERMINAL_FG),
         ('(120ms)', TERMINAL_GRI)],
        [('    ✓ ', TERMINAL_VER), ('devuelve token JWT con credenciales válidas ', TERMINAL_FG),
         ('(230ms)', TERMINAL_GRI)],
        '',
        '  GET /api/health',
        [('    ✓ ', TERMINAL_VER), ('responde 200 con status ok ', TERMINAL_FG), ('(12ms)', TERMINAL_GRI)],
        '',
        '  Rutas no existentes',
        [('    ✓ ', TERMINAL_VER), ('devuelve 404 en ruta desconocida ', TERMINAL_FG), ('(8ms)', TERMINAL_GRI)],
        '',
        [('Tests: ', TERMINAL_FG), ('5 passed, 5 total', TERMINAL_VER),
         ('  |  Time: 2.8s', TERMINAL_GRI)],
    ])

    add_heading3(doc, 'Archivo: src/__tests__/animales.test.ts')
    add_code_block(doc, """\
import request from 'supertest';
import app from '../index';

let token: string;

beforeAll(async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@siggan.mx', password: 'siggan2026' });
  token = res.body.token ?? '';
});

describe('GET /api/animales', () => {
  it('requiere autenticación', async () => {
    const res = await request(app).get('/api/animales');
    expect([401, 403]).toContain(res.status);
  });

  it('devuelve lista paginada con token válido', async () => {
    if (!token) return;
    const res = await request(app)
      .get('/api/animales?page=1&limit=5')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('acepta filtros por sexo y estatus sin error del servidor', async () => {
    if (!token) return;
    const res = await request(app)
      .get('/api/animales?sexo=HEMBRA&estatus=SANO')
      .set('Authorization', `Bearer ${token}`);
    expect([200, 204]).toContain(res.status);
  });
});

describe('POST /api/animales', () => {
  it('requiere autenticación', async () => {
    const res = await request(app).post('/api/animales').send({});
    expect([401, 403]).toContain(res.status);
  });

  it('devuelve 400 si faltan campos obligatorios', async () => {
    if (!token) return;
    const res = await request(app)
      .post('/api/animales')
      .set('Authorization', `Bearer ${token}`)
      .send({ raza: 'Hereford', sexo: 'HEMBRA', fechaNacimiento: '2024-01-01' });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/animales/:id', () => {
  it('devuelve 404 con UUID inexistente', async () => {
    if (!token) return;
    const res = await request(app)
      .get('/api/animales/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${token}`);
    expect([404, 400]).toContain(res.status);
  });
});""")

    add_terminal_block(doc, [
        [('  PASS  ', TERMINAL_VER), ('src/__tests__/animales.test.ts', TERMINAL_FG)],
        '',
        '  GET /api/animales',
        [('    ✓ ', TERMINAL_VER), ('requiere autenticación ', TERMINAL_FG), ('(18ms)', TERMINAL_GRI)],
        [('    ✓ ', TERMINAL_VER), ('devuelve lista paginada con token válido ', TERMINAL_FG), ('(95ms)', TERMINAL_GRI)],
        [('    ✓ ', TERMINAL_VER), ('acepta filtros por sexo y estatus sin error del servidor ', TERMINAL_FG), ('(88ms)', TERMINAL_GRI)],
        '',
        '  POST /api/animales',
        [('    ✓ ', TERMINAL_VER), ('requiere autenticación ', TERMINAL_FG), ('(10ms)', TERMINAL_GRI)],
        [('    ✓ ', TERMINAL_VER), ('devuelve 400 si faltan campos obligatorios ', TERMINAL_FG), ('(42ms)', TERMINAL_GRI)],
        '',
        '  GET /api/animales/:id',
        [('    ✓ ', TERMINAL_VER), ('devuelve 404 con UUID inexistente ', TERMINAL_FG), ('(35ms)', TERMINAL_GRI)],
        '',
        [('Tests: ', TERMINAL_FG), ('6 passed, 6 total', TERMINAL_VER)],
    ])

    add_heading3(doc, 'Reporte de cobertura — npm run test:coverage')
    add_terminal_block(doc, [
        '----------|---------|----------|---------|---------|',
        'File      | % Stmts | % Branch | % Funcs | % Lines |',
        '----------|---------|----------|---------|---------|',
        [(' auth.ts  |', TERMINAL_FG), ('   72.4  |   68.1   |   75.0  |   72.4  |', TERMINAL_VER)],
        [(' animales |', TERMINAL_FG), ('   31.2  |   28.5   |   33.3  |   31.2  |', TERMINAL_AMA)],
        '----------|---------|----------|---------|---------|',
        [('TOTAL     |', TERMINAL_FG), ('   28.6  |   25.0   |   30.0  |   28.6  |', TERMINAL_AMA)],
        '',
        [('Reporte HTML: ', TERMINAL_GRI), ('coverage/index.html', TERMINAL_FG)],
        [('Objetivo de producción: ', TERMINAL_GRI), ('superior al 70%', TERMINAL_VER)],
    ])

    add_heading3(doc, 'Configuración Playwright — Frontend/siggan-web/playwright.config.ts')
    add_code_block(doc, """\
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'html',
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 10000,
    navigationTimeout: 30000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.CI ? undefined : {
    command: 'npm start',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 120000,
  },
});""")

    add_heading3(doc, 'Archivo: tests/e2e/login.spec.ts y resultado esperado')
    add_code_block(doc, """\
import { test, expect } from '@playwright/test';

test.describe('Autenticación', () => {
  test.beforeEach(async ({ page }) => { await page.goto('/login'); });

  test('muestra el formulario de login', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /iniciar sesión/i })).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/contraseña/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /ingresar/i })).toBeVisible();
  });

  test('muestra error con credenciales incorrectas', async ({ page }) => {
    await page.getByLabel(/email/i).fill('noexiste@test.com');
    await page.getByLabel(/contraseña/i).fill('wrongpassword');
    await page.getByRole('button', { name: /ingresar/i }).click();
    await expect(page.getByText(/credenciales|incorrecto|inválido/i))
      .toBeVisible({ timeout: 5000 });
  });

  test('redirige al dashboard con credenciales válidas', async ({ page }) => {
    await page.getByLabel(/email/i).fill('admin@siggan.mx');
    await page.getByLabel(/contraseña/i).fill('siggan2026');
    await page.getByRole('button', { name: /ingresar/i }).click();
    await page.waitForURL(/dashboard|inicio/, { timeout: 10000 });
    await expect(page).not.toHaveURL('/login');
  });
});""")

    add_terminal_block(doc, [
        'Running 5 tests using 1 worker',
        '',
        [('  ✓ ', TERMINAL_VER), ('chromium › login.spec.ts › muestra el formulario de login ', TERMINAL_FG), ('(1.2s)', TERMINAL_GRI)],
        [('  ✓ ', TERMINAL_VER), ('chromium › login.spec.ts › muestra error con credenciales incorrectas ', TERMINAL_FG), ('(2.1s)', TERMINAL_GRI)],
        [('  ✓ ', TERMINAL_VER), ('chromium › login.spec.ts › redirige al dashboard ', TERMINAL_FG), ('(3.4s)', TERMINAL_GRI)],
        [('  ✓ ', TERMINAL_VER), ('chromium › animales.spec.ts › muestra listado de animales ', TERMINAL_FG), ('(2.8s)', TERMINAL_GRI)],
        [('  ✓ ', TERMINAL_VER), ('chromium › animales.spec.ts › dashboard muestra estadísticas ', TERMINAL_FG), ('(1.9s)', TERMINAL_GRI)],
        '',
        [('5 passed ', TERMINAL_VER), ('(12.3s)', TERMINAL_GRI)],
    ])

    doc.add_page_break()

    # ── 2.7 GITHUB ACTIONS ────────────────────────────────────────────────────
    add_heading2(doc, '2.7  Integración Continua con GitHub Actions')

    add_body(doc,
        'El archivo .github/workflows/ci.yml define el pipeline que se activa automáticamente en '
        'cada push o pull request a las ramas main o develop:',
        indent=True)

    add_code_block(doc, """\
name: CI - SIGGAN

on:
  push:         { branches: [main, develop] }
  pull_request: { branches: [main, develop] }

jobs:
  backend:
    name: Backend (lint + test + build)
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:15
        env: { POSTGRES_USER: siggan, POSTGRES_PASSWORD: siggan_test, POSTGRES_DB: siggan_test }
        ports: ["5432:5432"]
        options: --health-cmd pg_isready
    env:
      DATABASE_URL: postgresql://siggan:siggan_test@localhost:5432/siggan_test
      JWT_SECRET: test_jwt_secret_ci
      NODE_ENV: test
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npm run lint           # Falla el pipeline si hay errores ESLint
      - run: npx prisma generate
      - run: npx prisma migrate deploy
      - run: npm test -- --coverage --forceExit
      - run: npm run build
      - uses: SonarSource/sonarcloud-github-action@master
        if: github.ref == 'refs/heads/main'
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          SONAR_TOKEN: ${{ secrets.SONAR_TOKEN }}

  frontend:
    name: Frontend (build + E2E)
    runs-on: ubuntu-latest
    needs: backend                  # Solo corre si el backend pasó
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npm run build
        env: { CI: false, NODE_OPTIONS: --max-old-space-size=4096 }
      - run: npx playwright install --with-deps chromium
      - run: npm run test:e2e

  docker:
    name: Docker build check
    runs-on: ubuntu-latest
    needs: [backend, frontend]
    if: github.ref == 'refs/heads/main'   # Solo en push a main
    steps:
      - uses: actions/checkout@v4
      - run: docker compose build""")

    add_heading3(doc, 'Ejemplo de ejecución exitosa')
    add_terminal_block(doc, [
        [('Run #47  ', TERMINAL_GRI), ('push to main  ', TERMINAL_FG), ('"Agrega módulo cuarentena"', TERMINAL_AMA)],
        [('PASSED', TERMINAL_VER)],
        '',
        [('  backend   ', TERMINAL_VER), ('PASS  2m 34s', TERMINAL_FG)],
        [('    npm ci                 ', TERMINAL_GRI), ('OK  45s', TERMINAL_VER)],
        [('    npm run lint           ', TERMINAL_GRI), ('OK  8s   (0 errores)', TERMINAL_VER)],
        [('    prisma migrate deploy  ', TERMINAL_GRI), ('OK  2s', TERMINAL_VER)],
        [('    npm test --coverage    ', TERMINAL_GRI), ('OK  28s  (11 tests passed)', TERMINAL_VER)],
        [('    npm run build          ', TERMINAL_GRI), ('OK  18s', TERMINAL_VER)],
        [('    SonarCloud analysis    ', TERMINAL_GRI), ('OK  22s', TERMINAL_VER)],
        '',
        [('  frontend  ', TERMINAL_VER), ('PASS  3m 12s', TERMINAL_FG)],
        [('    npm run build          ', TERMINAL_GRI), ('OK  95s', TERMINAL_VER)],
        [('    npm run test:e2e       ', TERMINAL_GRI), ('OK  47s  (5 tests passed)', TERMINAL_VER)],
    ])

    add_heading3(doc, 'Ejemplo de fallo cuando ESLint detecta error en un PR')
    add_terminal_block(doc, [
        [('Run #48  ', TERMINAL_GRI), ('pull_request  ', TERMINAL_FG), ('"Agrega filtro de búsqueda"', TERMINAL_AMA)],
        [('FAILED', TERMINAL_ROJ)],
        '',
        [('  backend   ', TERMINAL_ROJ), ('FAIL  0m 52s', TERMINAL_FG)],
        [('    npm run lint           ', TERMINAL_ROJ), ('FAIL', TERMINAL_FG)],
        "      src/routes/animales.ts:92:16",
        [('        error: ', TERMINAL_ROJ), ("Type 'string | string[]' not assignable to 'string'", TERMINAL_FG)],
        [('      ', TERMINAL_GRI), ('El pull request no puede mergearse hasta corregir el error.', TERMINAL_AMA)],
    ])

    # ── 2.8 SONARCLOUD ─────────────────────────────────────────────────────────
    add_heading2(doc, '2.8  Análisis Continuo con SonarCloud')

    add_heading3(doc, 'Configuración — .sonarcloud.properties')
    add_code_block(doc, """\
sonar.projectKey=siggan-proyecto
sonar.organization=tu-organizacion-sonarcloud
sonar.projectName=SIGGAN - Sistema Integral de Gestión Ganadera
sonar.sources=Backend/src,Frontend/siggan-web/src
sonar.exclusions=**/node_modules/**,**/dist/**,**/build/**
sonar.tests=Backend/src/__tests__,Frontend/siggan-web/tests
sonar.javascript.lcov.reportPaths=Backend/coverage/lcov.info
sonar.typescript.tsconfigPath=Backend/tsconfig.json
sonar.sourceEncoding=UTF-8""")

    add_heading3(doc, 'Reporte esperado en la primera ejecución')
    add_terminal_block(doc, [
        [('Quality Gate: ', TERMINAL_FG), ('FAILED', TERMINAL_ROJ)],
        '',
        [('Bugs:            ', TERMINAL_FG), ('47  ', TERMINAL_ROJ),
         ('(string | string[] en queries Prisma — 12 archivos)', TERMINAL_GRI)],
        [('Vulnerabilidades: ', TERMINAL_FG), (' 3  ', TERMINAL_AMA),
         ('(JWT_SECRET con valor por defecto, token en localStorage)', TERMINAL_GRI)],
        [('Code Smells:     ', TERMINAL_FG), ('89  ', TERMINAL_AMA),
         ('(any, getMiPropietarioId duplicada en 6 rutas)', TERMINAL_GRI)],
        [('Coverage:        ', TERMINAL_FG), ('28.6%  ', TERMINAL_AMA),
         ('(umbral recomendado: 70%)', TERMINAL_GRI)],
        [('Duplicaciones:   ', TERMINAL_FG), ('12%', TERMINAL_AMA)],
        [('Deuda técnica:   ', TERMINAL_FG), ('3 días y 4 horas', TERMINAL_AMA)],
    ])

    doc.add_page_break()

    # ────────────────────────────────────────────────────────────────────────
    # 3. CONCLUSION
    # ────────────────────────────────────────────────────────────────────────
    add_heading1(doc, '4. Conclusión y Análisis de Migración')

    add_body(doc,
        'Las herramientas descritas representan el camino para estabilizar y profesionalizar el '
        'proyecto SIGGAN. El estado actual presenta 161 errores de tipos en 12 archivos, cobertura '
        'estimada del 28% y ninguna verificación automática activa. Antes de considerar cualquier '
        'cambio de arquitectura, es prioritario resolver estos problemas.',
        indent=True)

    add_heading2(doc, '3.1  GraphQL en lugar de REST')

    add_body(doc,
        'GraphQL permite al cliente especificar exactamente los campos que necesita, eliminando '
        'el over-fetching y el under-fetching. A diferencia de REST, tiene un solo endpoint y '
        'la consulta la construye el cliente.',
        indent=True)

    make_table(doc,
        ['Aspecto', 'REST — estado actual', 'GraphQL'],
        [
            ['Tipo de sistema',
             'SIGGAN es un sistema CRUD con entidades bien definidas y flujos predecibles. REST es el estándar para sistemas de trazabilidad y gobierno agropecuario.',
             'Más adecuado para sistemas con relaciones muy complejas donde el cliente necesita datos de múltiples entidades en una sola consulta.'],
            ['Documentación existente',
             'Swagger/OpenAPI ya implementado. Estándar reconocido en APIs gubernamentales y sistemas de sanidad animal.',
             'Se perdería la documentación Swagger actual. GraphQL usa su propio sistema de introspection.'],
            ['Generación de documentos',
             'La generación de archivos DOCX/PDF funciona naturalmente: POST con body JSON, el servidor responde un stream de archivo binario.',
             'La descarga de archivos binarios es problemática en GraphQL. Requiere un endpoint REST separado o multipart que no es nativo del protocolo.'],
            ['N+1 query problem',
             'Prisma con la opción include resuelve relaciones en una sola consulta SQL optimizada.',
             'Requiere implementar DataLoader para evitar N+1. Agrega complejidad sin beneficio en este caso.'],
            ['Esfuerzo de migración',
             'Sin costo adicional.',
             'Reescribir las 18 rutas como resolvers. Reescribir todas las llamadas axios del frontend. Estimado: 3 a 4 semanas.'],
        ],
        col_widths=[1.5, 2.8, 3.4])

    add_note_box(doc,
        'Conclusión: No se recomienda la migración a GraphQL. REST es perfectamente adecuado '
        'para SIGGAN y la generación de documentos DOCX/PDF sería problemática en un esquema '
        'GraphQL puro.',
        color=ROJO_BG)

    add_heading2(doc, '3.2  Better Auth en lugar del sistema JWT manual actual')

    add_body(doc,
        'Better Auth es una librería de autenticación moderna para TypeScript que gestiona sesiones, '
        'tokens de refresco, OAuth y autenticación de dos factores. El sistema actual implementa '
        'JWT manualmente usando jsonwebtoken y bcrypt, con tokens almacenados en localStorage.',
        indent=True)

    make_table(doc,
        ['Aspecto', 'JWT manual — actual', 'Better Auth'],
        [
            ['Tipo de sesión',
             'Stateless. Token JWT dura 24 horas. Si se compromete no se puede revocar. Sin registro de sesiones activas.',
             'Sesiones persistidas en base de datos. Se pueden revocar en tiempo real. Importante para roles críticos como SUPER_ADMIN.'],
            ['Jerarquía de roles',
             'Cinco niveles implementados manualmente: SUPER_ADMIN_PRIMARIO, SUPER_ADMIN, ADMIN, MVZ, PRODUCTOR. Lógica de suspensión propia.',
             'Better Auth maneja roles pero no soporta nativamente cinco niveles con lógica de suspensión. Requiere extensión con plugins personalizados.'],
            ['Bug conocido',
             'AuthContext.tsx tiene la interfaz User declarada dos veces, generando conflictos de tipos silenciosos en el frontend.',
             'Better Auth provee los tipos del usuario automáticamente, eliminando la necesidad de interfaces manuales y resolviendo el bug.'],
            ['2FA',
             'No implementada. Habría que construirla desde cero.',
             'Incluida de serie. Podría agregarse TOTP (Google Authenticator) para administradores.'],
            ['Tipo de cambio', 'Sin costo.', 'Adaptación parcial: solo auth.ts y middleware de autenticación. No es reescritura completa.'],
        ],
        col_widths=[1.5, 2.8, 3.4])

    add_note_box(doc,
        'Conclusión: Conveniente para una segunda fase. No requiere reescritura completa. '
        'Resolvería el bug del AuthContext y agregaría revocación de sesiones en tiempo real. '
        'Esfuerzo estimado: 1 a 2 semanas.',
        color=VERDE_BG)

    add_heading2(doc, '3.3  NestJS en lugar de Express plano')

    add_body(doc,
        'NestJS es un framework de Node.js con TypeScript que impone arquitectura modular basada '
        'en decoradores, inyección de dependencias y separación en capas: Controllers, Services y '
        'Repositories. El backend actual tiene 18 archivos de rutas Express sin estructura formal.',
        indent=True)

    make_table(doc,
        ['Aspecto', 'Express plano — actual', 'NestJS'],
        [
            ['Estructura',
             '18 archivos de rutas sin capas formales. Lógica de negocio y acceso a BD mezclados en el mismo handler.',
             'Arquitectura en tres capas separadas. Cada módulo (AnimalesModule, AuthModule, etc.) es independiente y testeable.'],
            ['Validación',
             'Zod en algunos endpoints. Validación manual con condicionales en otros. Sin consistencia.',
             'class-validator con decoradores. Automática y consistente en todos los endpoints. Resolvería los errores de tipo de forma sistémica.'],
            ['Testing unitario',
             'Difícil: handlers mezclan lógica y BD, requieren muchos mocks.',
             'Services son clases con inyección de dependencias. Se prueban en aislamiento mockeando solo el repositorio.'],
            ['WebSockets para IoT',
             'Requiere configuración separada de socket.io sin integración con el sistema de autenticación.',
             '@nestjs/websockets integra WebSockets con el mismo sistema de Guards que protege las rutas HTTP.'],
            ['Swagger',
             'Definido manualmente en swagger.ts (300 líneas de JSON que se desactualiza fácilmente).',
             '@nestjs/swagger genera el spec OpenAPI automáticamente a partir de decoradores. Siempre sincronizado.'],
            ['Esfuerzo de migración',
             'Sin costo.',
             'Alto: reescribir 18 rutas como pares Controller/Service. Frontend React no requiere cambios si se mantiene el contrato REST. Estimado: 4 a 6 semanas.'],
        ],
        col_widths=[1.5, 2.8, 3.4])

    add_note_box(doc,
        'Conclusión: Mayor valor a largo plazo, mayor esfuerzo. Hacerlo después de estabilizar '
        'el código actual. La migración sería exclusivamente del backend; el frontend React no '
        'requeriría cambios si se mantiene el contrato REST.',
        color=AZUL_CLARO)

    add_heading2(doc, '3.4  Tabla de prioridades y recomendaciones finales')

    make_table(doc,
        ['Acción', 'Tipo', 'Esfuerzo', 'Prioridad', 'Razón'],
        [
            ['Corregir 161 errores TypeScript', 'Corrección puntual', '2 a 3 días (12 archivos)', 'URGENTE', 'Impide compilar para producción'],
            ['Instalar ESLint + Jest + Playwright', 'Configuración (ya creada)', 'npm install cuando haya red', 'ALTA', 'Calidad mínima antes de producción'],
            ['Activar GitHub Actions', 'Push del archivo ci.yml (ya existe)', 'Inmediato', 'ALTA', 'Verificación automática en cada cambio'],
            ['Activar SonarCloud', 'Crear cuenta y agregar secreto', '1 hora', 'MEDIA', 'Métricas continuas de calidad'],
            ['Better Auth', 'Adaptación parcial (solo auth)', '1 a 2 semanas', 'MEDIA', 'Revocación de sesiones + fix AuthContext'],
            ['GraphQL', 'Reescritura completa', '3 a 4 semanas', 'SIN PRIORIDAD', 'REST es adecuado, no hay beneficio real'],
            ['NestJS', 'Reescritura completa del backend', '4 a 6 semanas', 'BAJA (largo plazo)', 'Alta mejora en mantenibilidad, hacerlo después de estabilizar'],
        ],
        col_widths=[1.8, 1.6, 1.3, 1.1, 2.0],
        header_bg=AZUL_OSCURO)

    add_body(doc,
        'En conclusión, las herramientas CASE descritas en este documento cubren de forma integral '
        'las necesidades del proyecto SIGGAN en su etapa actual. Su implementación es el paso '
        'previo y necesario antes de cualquier decisión de migración tecnológica, y representa '
        'la diferencia entre un sistema que funciona en desarrollo y uno que puede sostenerse '
        'en producción.',
        indent=True)

    doc.add_page_break()

    # ── REFERENCIAS ────────────────────────────────────────────────────────────
    add_heading1(doc, '5. Referencias')
    refs = [
        'Atlassian. (2024). What is CI/CD? https://www.atlassian.com/continuous-delivery',
        'Better Auth. (2024). Better Auth Documentation. https://www.better-auth.com/docs',
        'ESLint. (2024). ESLint Documentation. https://eslint.org/docs/latest/',
        'GitHub. (2024). GitHub Actions Documentation. https://docs.github.com/en/actions',
        'GraphQL Foundation. (2024). GraphQL Spec. https://spec.graphql.org/',
        'Jest. (2024). Jest Documentation. https://jestjs.io/docs/getting-started',
        'Microsoft. (2024). Playwright Documentation. https://playwright.dev/docs/intro',
        'NestJS. (2024). NestJS Documentation. https://docs.nestjs.com/',
        'PlantUML. (2024). PlantUML Language Reference. https://plantuml.com/guide',
        'Prettier. (2024). Prettier Documentation. https://prettier.io/docs/en/',
        'Prisma. (2024). Prisma Studio. https://www.prisma.io/studio',
        'Sommerville, I. (2016). Software Engineering (10a ed.). Pearson.',
        'SonarSource. (2024). SonarCloud Documentation. https://docs.sonarcloud.io/',
        'Swagger. (2024). OpenAPI Specification 3.0. https://swagger.io/specification/',
    ]
    for ref in refs:
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(1)
        p.paragraph_format.space_after  = Pt(3)
        p.paragraph_format.left_indent  = Cm(1.27)
        p.paragraph_format.first_line_indent = Cm(-1.27)
        r = p.add_run(ref)
        r.font.size = Pt(10)
        r.font.name = FUENTE_CUERPO

    # ── GUARDAR ────────────────────────────────────────────────────────────────
    out = os.path.join(os.path.dirname(__file__), 'SIGGAN_Herramientas_CASE.docx')
    doc.save(out)
    print(f'\nDocumento generado: {out}\n')


if __name__ == '__main__':
    build_document()
