/**
 * Script: generar-docx.ts
 * Uso: npx ts-node docs/generar-docx.ts
 * Genera: docs/SIGGAN_Herramientas_CASE.docx
 *
 * Instalar una vez: npm install -g ts-node
 * Instalar dependencia: npm install docx
 */

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  AlignmentType,
  ShadingType,
  Header,
  Footer,
  PageNumber,
  NumberFormat,
  convertInchesToTwip,
} from 'docx';
import * as fs from 'fs';
import * as path from 'path';

const TITULO_COLOR = '1a3a5c';
const ACENTO_COLOR = '2980b9';
const GRIS_CLARO = 'f2f2f2';
const VERDE = '27ae60';
const NARANJA = 'e67e22';

const titulo = (text: string) =>
  new Paragraph({
    text,
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 400, after: 200 },
    run: { color: TITULO_COLOR, bold: true, size: 28 },
  });

const subtitulo = (text: string) =>
  new Paragraph({
    text,
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 300, after: 150 },
    run: { color: ACENTO_COLOR, bold: true, size: 24 },
  });

const h3 = (text: string) =>
  new Paragraph({
    text,
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 200, after: 100 },
    run: { bold: true, size: 22 },
  });

const p = (text: string, opts?: { bold?: boolean; color?: string; size?: number }) =>
  new Paragraph({
    spacing: { before: 100, after: 100 },
    children: [
      new TextRun({
        text,
        bold: opts?.bold,
        color: opts?.color,
        size: opts?.size ?? 20,
      }),
    ],
  });

const bullet = (text: string, nivel = 0) =>
  new Paragraph({
    bullet: { level: nivel },
    spacing: { before: 60, after: 60 },
    children: [new TextRun({ text, size: 20 })],
  });

const codigo = (text: string) =>
  new Paragraph({
    spacing: { before: 100, after: 100 },
    indent: { left: convertInchesToTwip(0.3) },
    shading: { type: ShadingType.CLEAR, fill: GRIS_CLARO },
    children: [new TextRun({ text, font: 'Courier New', size: 18, color: '2c3e50' })],
  });

const separador = () =>
  new Paragraph({
    spacing: { before: 200, after: 200 },
    border: { bottom: { color: 'cccccc', style: BorderStyle.SINGLE, size: 1 } },
    children: [],
  });

const tablaHerramientas = (filas: [string, string, string][]) =>
  new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: ['Herramienta', 'Categoría', 'Estado'].map(
          h =>
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: TITULO_COLOR },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: h, bold: true, color: 'FFFFFF', size: 20 })],
                }),
              ],
            })
        ),
      }),
      ...filas.map(
        ([herramienta, categoria, estado]) =>
          new TableRow({
            children: [herramienta, categoria, estado].map(
              (cell, i) =>
                new TableCell({
                  shading: {
                    type: ShadingType.CLEAR,
                    fill:
                      i === 2
                        ? estado === '✅ Implementado'
                          ? 'e8f5e9'
                          : estado === '⚙️ Configurado'
                            ? 'fff8e1'
                            : 'fce4ec'
                        : 'FFFFFF',
                  },
                  children: [
                    new Paragraph({
                      children: [new TextRun({ text: cell, size: 19 })],
                    }),
                  ],
                })
            ),
          })
      ),
    ],
  });

async function generarDocumento() {
  const doc = new Document({
    title: 'SIGGAN - Herramientas CASE',
    description: 'Documentación de herramientas de apoyo al desarrollo del sistema SIGGAN',
    creator: 'SIGGAN - Union Ganadera',
    styles: {
      default: {
        document: {
          run: { font: 'Calibri', size: 20, color: '2c3e50' },
        },
      },
    },
    sections: [
      {
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: 'SIGGAN — Sistema Integral de Gestión Ganadera',
                    color: '888888',
                    size: 16,
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: 'Página ', size: 16, color: '888888' }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '888888' }),
                  new TextRun({ text: ' de ', size: 16, color: '888888' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: '888888' }),
                ],
              }),
            ],
          }),
        },
        children: [
          // =========================================================
          // PORTADA
          // =========================================================
          new Paragraph({
            spacing: { before: 800, after: 400 },
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: 'SIGGAN',
                bold: true,
                size: 72,
                color: TITULO_COLOR,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: 'Sistema Integral de Gestión Ganadera',
                size: 32,
                color: ACENTO_COLOR,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 600 },
            children: [
              new TextRun({
                text: 'Documentación de Herramientas CASE',
                bold: true,
                size: 28,
                color: '555555',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: 'Union Ganadera de Durango', size: 22, color: '777777' })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 800 },
            children: [new TextRun({ text: 'Junio 2026', size: 22, color: '777777' })],
          }),
          separador(),

          // =========================================================
          // ÍNDICE DE HERRAMIENTAS
          // =========================================================
          titulo('1. Resumen de Herramientas Implementadas'),
          p('El proyecto SIGGAN incorpora las siguientes herramientas CASE para apoyar el ciclo de vida del software:'),
          new Paragraph({ spacing: { before: 200, after: 200 }, children: [] }),
          tablaHerramientas([
            ['Swagger UI', 'API / Backend', '✅ Implementado'],
            ['Prisma Studio', 'Base de datos', '✅ Implementado'],
            ['PlantUML', 'Modelado / Diagramas', '✅ Implementado'],
            ['Mermaid', 'Modelado / Diagramas', '✅ Implementado'],
            ['Postman', 'Pruebas de API', '✅ Implementado'],
            ['ESLint', 'Calidad de código', '✅ Implementado'],
            ['Prettier', 'Calidad de código', '✅ Implementado'],
            ['Jest + Supertest', 'Pruebas unitarias', '✅ Implementado'],
            ['Playwright', 'Pruebas E2E', '✅ Implementado'],
            ['GitHub Actions', 'CI/CD', '✅ Implementado'],
            ['SonarCloud', 'Análisis estático', '⚙️ Configurado'],
          ]),
          separador(),

          // =========================================================
          // SECCIÓN 1: MODELADO Y DIAGRAMAS
          // =========================================================
          titulo('2. Modelado y Diagramas'),

          subtitulo('2.1 PlantUML — Diagrama ER'),
          p('PlantUML genera diagramas a partir de texto plano. El diagrama Entidad-Relación del proyecto se encuentra en:'),
          codigo('docs/diagrams/ER.puml'),
          p('Para renderizarlo:'),
          bullet('Online: https://www.plantuml.com/plantuml/uml/'),
          bullet('VSCode: extensión "PlantUML" de jebbs'),
          bullet('IntelliJ: plugin oficial PlantUML Integration'),
          bullet('CLI: java -jar plantuml.jar docs/diagrams/ER.puml'),
          p('El diagrama incluye los 13 modelos del schema Prisma: Usuario, Propietario, UPP, Animal, EventoSanitario, HistorialArete, LecturaIoT, NodoIoT, AlertaIoT, Formulario, OfertaMarketplace, BlockchainSimulada, LogIntegridad.'),

          subtitulo('2.2 Mermaid — Diagramas en Markdown'),
          p('Los diagramas Mermaid están en archivos .md que se renderizan directamente en GitHub, GitLab, Notion y VSCode:'),
          bullet('docs/diagrams/ER.md — Diagrama Entidad-Relación completo'),
          bullet('docs/diagrams/arquitectura.md — Arquitectura del sistema + despliegue Docker'),
          bullet('docs/diagrams/flujo-autenticacion.md — Flujo JWT, registro de animal, generación de documentos, jerarquía de roles'),
          p('Para usar en Notion: copia el bloque ```mermaid y Notion lo renderizará automáticamente.'),
          p('Para usar en GitHub: cualquier archivo .md con bloques mermaid se renderiza en el visor web.'),
          separador(),

          // =========================================================
          // SECCIÓN 2: API Y BACKEND
          // =========================================================
          titulo('3. API y Backend'),

          subtitulo('3.1 Swagger UI — Documentación de API'),
          p('Ya implementado. Disponible en:'),
          codigo('http://localhost:3001/api/docs'),
          p('El archivo Backend/src/routes/swagger.ts contiene el spec OpenAPI 3.0 completo con:'),
          bullet('Todos los endpoints documentados (auth, animales, propietarios, UPPs, eventos, aretes, búsqueda, dashboard)'),
          bullet('Schemas de los modelos principales'),
          bullet('Autenticación Bearer JWT configurada'),
          bullet('Swagger UI servido sin dependencias npm — usa CDN unpkg'),
          p('El JSON raw del spec está disponible en:'),
          codigo('http://localhost:3001/api/docs/json'),

          subtitulo('3.2 Postman — Colección de pruebas'),
          p('La colección Postman importable se encuentra en:'),
          codigo('docs/SIGGAN_Postman_Collection.json'),
          p('Para importar: Postman → Import → subir el archivo JSON.'),
          p('La colección incluye:'),
          bullet('Variables de entorno: base_url, token, animalId, propietarioId, uppId'),
          bullet('Script automático en Login para guardar el token JWT'),
          bullet('Scripts que guardan IDs de los primeros registros para encadenar requests'),
          bullet('Grupos: Autenticación, Animales, Propietarios, UPPs, Eventos, Aretes, Generar Documentos, IoT, Blockchain, Dashboard, Admin'),
          p('Flujo de uso recomendado:'),
          bullet('1. Ejecutar "Login" → guarda token automáticamente'),
          bullet('2. Ejecutar "Listar propietarios" → guarda propietarioId'),
          bullet('3. Ejecutar "Listar UPPs" → guarda uppId'),
          bullet('4. Ejecutar "Listar animales" → guarda animalId'),
          bullet('5. Probar cualquier endpoint del módulo Generar Documentos'),

          subtitulo('3.3 Prisma Studio'),
          p('Interfaz visual para gestionar la base de datos PostgreSQL directamente. Ya configurado como script npm:'),
          codigo('cd Backend && npm run db:studio'),
          p('Se abre en http://localhost:5555. Permite:'),
          bullet('Ver y editar registros de todas las tablas'),
          bullet('Filtrar, ordenar y paginar datos'),
          bullet('Crear y eliminar registros sin escribir SQL'),
          separador(),

          // =========================================================
          // SECCIÓN 3: CALIDAD DE CÓDIGO
          // =========================================================
          titulo('4. Calidad de Código'),

          subtitulo('4.1 ESLint — Análisis estático TypeScript'),
          p('Configurado en Backend/.eslintrc.json con:'),
          bullet('@typescript-eslint/eslint-plugin — reglas específicas para TypeScript'),
          bullet('@typescript-eslint/recommended-requiring-type-checking — chequeo de tipos en tiempo de análisis'),
          bullet('eslint-config-prettier — desactiva reglas que conflictúan con Prettier'),
          p('Comandos:'),
          codigo('npm run lint          # Analiza src/ y reporta errores'),
          codigo('npm run lint:fix      # Corrige automáticamente errores reparables'),
          p('Reglas principales activadas:'),
          bullet('@typescript-eslint/no-floating-promises: error — fuerza await en todas las promesas'),
          bullet('@typescript-eslint/no-misused-promises: error — previene promises en callbacks sync'),
          bullet('@typescript-eslint/no-unused-vars: error — elimina variables no usadas'),
          bullet('eqeqeq: error — obliga === en lugar de =='),

          subtitulo('4.2 Prettier — Formato de código'),
          p('Configurado en Backend/.prettierrc con estilo consistente:'),
          bullet("singleQuote: true — comillas simples en todo el proyecto"),
          bullet('printWidth: 100 — líneas máximo de 100 caracteres'),
          bullet('trailingComma: es5 — comas al final donde ES5 lo permite'),
          bullet('semi: true — punto y coma obligatorio'),
          p('Comandos:'),
          codigo('npm run format        # Formatea todos los archivos .ts en src/'),
          codigo('npm run format:check  # Verifica formato sin modificar (usado en CI)'),

          subtitulo('4.3 SonarCloud — Análisis continuo'),
          p('Configurado en .sonarcloud.properties. Para activar:'),
          bullet('1. Crear cuenta en https://sonarcloud.io con tu GitHub'),
          bullet('2. Importar el repositorio siggan-proyecto'),
          bullet('3. Obtener el SONAR_TOKEN del proyecto en SonarCloud'),
          bullet('4. Ir a GitHub → Settings → Secrets → Actions → New secret: SONAR_TOKEN'),
          bullet('5. El pipeline de GitHub Actions lo ejecutará automáticamente en cada push a main'),
          p('SonarCloud detectará:'),
          bullet('Bugs de TypeScript (los string | string[] en queries Prisma)'),
          bullet('Code smells y duplicados'),
          bullet('Vulnerabilidades de seguridad'),
          bullet('Cobertura de código de los tests Jest'),
          separador(),

          // =========================================================
          // SECCIÓN 4: PRUEBAS
          // =========================================================
          titulo('5. Pruebas'),

          subtitulo('5.1 Jest + Supertest — Tests del Backend'),
          p('Instalado y configurado en Backend/jest.config.ts. Los tests están en Backend/src/__tests__/:'),
          bullet('auth.test.ts — Login, registro, health check, rutas no existentes'),
          bullet('animales.test.ts — Listado, detalle, creación, autenticación requerida'),
          bullet('dashboard.test.ts — Estadísticas, búsqueda global'),
          p('Comandos:'),
          codigo('npm test                  # Ejecuta todos los tests'),
          codigo('npm run test:watch        # Modo watch (re-ejecuta al guardar)'),
          codigo('npm run test:coverage     # Con reporte de cobertura HTML'),
          p('Supertest permite hacer peticiones HTTP reales a la app sin levantar un servidor externo. Los tests verifican:'),
          bullet('Autenticación JWT obligatoria en endpoints protegidos'),
          bullet('Validaciones de campos requeridos'),
          bullet('Códigos de respuesta correctos (200, 201, 400, 401, 404)'),
          bullet('Estructura de la respuesta JSON'),

          subtitulo('5.2 Playwright — Tests E2E del Frontend'),
          p('Instalado y configurado en Frontend/siggan-web/playwright.config.ts. Los tests están en tests/e2e/:'),
          bullet('login.spec.ts — Formulario visible, error con credenciales malas, redirección al dashboard, logout'),
          bullet('animales.spec.ts — Listado de animales, filtros, búsqueda, navegación al detalle'),
          p('Comandos:'),
          codigo('npm run test:e2e         # Ejecuta tests en modo headless'),
          codigo('npm run test:e2e:ui      # Abre el UI visual de Playwright'),
          codigo('npm run test:e2e:report  # Abre reporte HTML de la última ejecución'),
          p('Playwright levanta el frontend automáticamente (si no está corriendo) y simula un usuario real en Chrome.'),
          p('Pre-requisito para correr los tests E2E: el backend debe estar corriendo en localhost:3001.'),
          separador(),

          // =========================================================
          // SECCIÓN 5: CI/CD
          // =========================================================
          titulo('6. CI/CD — GitHub Actions'),

          subtitulo('6.1 Pipeline principal (.github/workflows/ci.yml)'),
          p('Se ejecuta automáticamente en cada push o pull request a main o develop. El pipeline tiene 3 jobs en secuencia:'),

          h3('Job 1: backend'),
          bullet('Levanta PostgreSQL 15 como servicio en el runner'),
          bullet('Instala dependencias npm'),
          bullet('Ejecuta npm run lint — falla el pipeline si hay errores ESLint'),
          bullet('Genera el cliente Prisma y aplica migraciones a la BD de test'),
          bullet('Ejecuta npm test con cobertura'),
          bullet('Compila TypeScript (npm run build)'),
          bullet('En push a main: ejecuta SonarCloud análisis'),

          h3('Job 2: frontend (depende de backend)'),
          bullet('Instala dependencias npm'),
          bullet('Ejecuta npm run build — verifica que compila sin errores'),
          bullet('Instala browsers de Playwright'),
          bullet('Ejecuta npm run test:e2e'),

          h3('Job 3: docker (solo en main)'),
          bullet('Ejecuta docker compose build para verificar que las imágenes construyen correctamente'),

          p('Variables de entorno que se deben configurar en GitHub Secrets:'),
          bullet('SONAR_TOKEN — token de SonarCloud para el análisis'),
          bullet('GITHUB_TOKEN — se provee automáticamente por GitHub Actions'),
          separador(),

          // =========================================================
          // SECCIÓN 6: ESTRUCTURA DE ARCHIVOS GENERADOS
          // =========================================================
          titulo('7. Archivos Generados'),

          p('El proyecto quedó con la siguiente estructura de archivos nuevos:'),
          codigo('siggan-proyecto/'),
          codigo('├── .github/'),
          codigo('│   └── workflows/'),
          codigo('│       └── ci.yml                  # Pipeline GitHub Actions'),
          codigo('├── .sonarcloud.properties          # Config SonarCloud'),
          codigo('├── docs/'),
          codigo('│   ├── diagrams/'),
          codigo('│   │   ├── ER.md                   # ER Mermaid'),
          codigo('│   │   ├── ER.puml                 # ER PlantUML'),
          codigo('│   │   ├── arquitectura.md         # Arq. sistema + Docker'),
          codigo('│   │   └── flujo-autenticacion.md  # Flujos + roles'),
          codigo('│   ├── SIGGAN_Postman_Collection.json'),
          codigo('│   └── generar-docx.ts             # Este script'),
          codigo('├── Backend/'),
          codigo('│   ├── .eslintrc.json              # Config ESLint TypeScript'),
          codigo('│   ├── .prettierrc                 # Config Prettier'),
          codigo('│   ├── .prettierignore'),
          codigo('│   ├── jest.config.ts              # Config Jest + ts-jest'),
          codigo('│   └── src/__tests__/'),
          codigo('│       ├── auth.test.ts'),
          codigo('│       ├── animales.test.ts'),
          codigo('│       └── dashboard.test.ts'),
          codigo('└── Frontend/siggan-web/'),
          codigo('    ├── playwright.config.ts        # Config Playwright'),
          codigo('    └── tests/e2e/'),
          codigo('        ├── login.spec.ts'),
          codigo('        └── animales.spec.ts'),
          separador(),

          // =========================================================
          // SECCIÓN 7: COMANDOS RÁPIDOS
          // =========================================================
          titulo('8. Comandos de Referencia Rápida'),

          subtitulo('Backend'),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                tableHeader: true,
                children: ['Comando', 'Descripción'].map(
                  h =>
                    new TableCell({
                      shading: { type: ShadingType.CLEAR, fill: TITULO_COLOR },
                      children: [
                        new Paragraph({
                          children: [new TextRun({ text: h, bold: true, color: 'FFFFFF', size: 18 })],
                        }),
                      ],
                    })
                ),
              }),
              ...[
                ['npm run dev', 'Servidor de desarrollo con hot-reload'],
                ['npm test', 'Ejecutar todos los tests'],
                ['npm run test:coverage', 'Tests + reporte de cobertura HTML'],
                ['npm run lint', 'Análisis ESLint'],
                ['npm run lint:fix', 'Corregir errores ESLint automáticamente'],
                ['npm run format', 'Formatear código con Prettier'],
                ['npm run db:studio', 'Abrir Prisma Studio en localhost:5555'],
                ['npm run db:migrate', 'Aplicar migraciones Prisma'],
                ['npm run build', 'Compilar TypeScript a JavaScript'],
              ].map(
                ([cmd, desc]) =>
                  new TableRow({
                    children: [cmd, desc].map(
                      cell =>
                        new TableCell({
                          children: [
                            new Paragraph({
                              children: [
                                new TextRun({
                                  text: cell,
                                  font: cell.startsWith('npm') ? 'Courier New' : 'Calibri',
                                  size: 18,
                                }),
                              ],
                            }),
                          ],
                        })
                    ),
                  })
              ),
            ],
          }),
          new Paragraph({ spacing: { before: 200 }, children: [] }),

          subtitulo('Frontend'),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                tableHeader: true,
                children: ['Comando', 'Descripción'].map(
                  h =>
                    new TableCell({
                      shading: { type: ShadingType.CLEAR, fill: TITULO_COLOR },
                      children: [
                        new Paragraph({
                          children: [new TextRun({ text: h, bold: true, color: 'FFFFFF', size: 18 })],
                        }),
                      ],
                    })
                ),
              }),
              ...[
                ['npm start', 'Servidor de desarrollo en localhost:3000'],
                ['npm test', 'Tests unitarios con React Testing Library'],
                ['npm run test:e2e', 'Tests E2E con Playwright (headless)'],
                ['npm run test:e2e:ui', 'Tests E2E con UI visual de Playwright'],
                ['npm run build', 'Build de producción optimizado'],
              ].map(
                ([cmd, desc]) =>
                  new TableRow({
                    children: [cmd, desc].map(
                      cell =>
                        new TableCell({
                          children: [
                            new Paragraph({
                              children: [
                                new TextRun({
                                  text: cell,
                                  font: cell.startsWith('npm') ? 'Courier New' : 'Calibri',
                                  size: 18,
                                }),
                              ],
                            }),
                          ],
                        })
                    ),
                  })
              ),
            ],
          }),
          separador(),

          // FIN
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 400 },
            children: [
              new TextRun({
                text: 'SIGGAN — Union Ganadera de Durango — 2026',
                color: '888888',
                size: 16,
              }),
            ],
          }),
        ],
      },
    ],
  });

  const outPath = path.join(__dirname, 'SIGGAN_Herramientas_CASE.docx');
  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(outPath, buffer);
  console.log(`\n✅ Documento generado: ${outPath}\n`);
}

generarDocumento().catch(console.error);
