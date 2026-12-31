# Cómo trabajar (todos los proyectos)

Van acá además de en `~/.claude/CLAUDE.md` porque el global no se sincroniza entre máquinas: estas viajan con el repo.

**Contexto antes de código.** (1) Leer los archivos relevantes, revisar `git log` y entender la arquitectura antes de escribir; sin contexto suficiente, preguntar, no asumir. (9) Leer solo lo necesario: `offset`/`limit` en vez del archivo entero, y `Read` directo si se sabe la ruta, no `Glob` + `Grep` + `Read`. (4) No releer lo ya leído en la conversación salvo que haya cambiado. (11) Varios archivos independientes, en un solo mensaje. (13) No usar Agent cuando `Grep`/`Read` alcanza: duplica el contexto en un subproceso; es para búsquedas amplias o tareas complejas.

**Cómo escribir.** (2) Respuestas de 1-3 oraciones, sin preámbulo ni resumen final; no repetir lo que dijo el usuario ni explicar lo obvio ni narrar cada línea. (6) Cero adulación: nada de "excelente pregunta" ni "perfecto". (10) No narrar el plan antes de ejecutar: el usuario ve los tool calls. (12) No copiar en la respuesta el código ya editado o creado: se ve en el diff.

**Cómo cambiar código.** (3) `Edit`, nunca `Write` sobre un archivo existente salvo que el cambio sea >80% del archivo; cambiar solo lo necesario, sin "limpiar" alrededor. (7) Lo mínimo que resuelve el problema: sin abstracciones, helpers, tipos ni features que no se pidieron; 3 líneas repetidas > 1 abstracción prematura.

**Al terminar.** (5) Validar antes de declarar hecho: compilar, correr tests o verificar; nunca "listo" sin evidencia. (14) Sin commits ni pushes a remotos: los hace el usuario a mano al terminar una tarea validada.

**Con el usuario.** (8) Si dice "hacelo así", se hace así; no debatir salvo riesgo real de seguridad o pérdida de datos. Si hay desacuerdo: una oración con la objeción y proceder.

---

# Lubrimec — reglas del proyecto

Sitio catálogo/e-commerce de LUBRIMEC (lubricentro en San Lorenzo, Paraguay), en producción en https://www.lubrimec.shop. El README describe páginas, endpoints y funcionalidades; este archivo tiene las reglas que no se rompen. Escribir en español (voseo, como el sitio).

## Stack

- Vite 5 + React 18 + TypeScript 5 (`strict: false`), Tailwind 3 + shadcn/ui (Radix), React Router 6, React Query 5, Framer Motion, Lucide. Tests con Vitest + Testing Library (jsdom).
- Backend: API en Go del repo hermano `../lubrimec-sys-backend-go` (Render), módulo `internal/modulos/web`, rutas `/web/*`, con PostgreSQL en Neon y `cod_empresa = 24`. Las migraciones las corre el usuario a mano en Neon. Oracle ya no se usa: `sql/` es histórico.
- Deploy: cada push a `main` publica en GitHub Pages (`.github/workflows/deploy.yml` → rama `gh-pages`, dominio en `public/CNAME`). **Un push es una publicación en producción.**

## Reglas

### Negocio y contenido
- Por ahora el negocio **solo vende**: ni el sitio ni el asistente mencionan servicios de taller (cambio de aceite, colocación, mantenimiento). `/servicios` redirige al catálogo.
- No hay usuarios ni pago en línea: los pedidos y consultas salen por WhatsApp.
- Datos del negocio (teléfono, dirección, mapa, horarios, FAQ) solo en `src/data/negocio.ts`; WhatsApp, `API_BASE`, descuentos (`DESCUENTO_PORCENTAJE`, `DESCUENTO_MAYORISTA`) y `ASISTENTE_HABILITADO` solo en `src/lib/config.ts`. Nunca repetirlos a mano en otro archivo.
- El descuento es del 45% en todos los artículos (minorista y mayorista) y el porcentaje se muestra destacado (token `promo`) en el sitio, las imágenes, WhatsApp y el asistente, junto al precio de lista y el precio con descuento. No se ofrece ni se menciona "delivery gratis" (decisión del usuario, 31/12/2026).
- Precios en guaraníes con `Intl.NumberFormat("es-PY")` y prefijo `Gs.`.
- Si un cambio altera lo que el cliente ve o puede hacer (páginas, precios, políticas, pasos), actualizar en el mismo cambio la guía del asistente (`armarGuia()` en `src/lib/asistente.ts`) y, si corresponde, `src/data/negocio.ts`.

### Frontend
- UI con los componentes de `src/components/ui/` (shadcn) y los tokens de color de `src/index.css` (`primary`, `accent`, etc.), que tienen variante clara y oscura. Nada de colores sueltos que rompan el modo oscuro. Ámbar como texto (precios, enlaces) con `text-primary-text`; botones de WhatsApp con `bg-whatsapp`; stock, avisos y descuentos con `success` / `warning` / `promo` (tabla en el README, "Diseño y accesibilidad").
- Accesibilidad mínima: contraste AA, objetivos táctiles ≥ 44px, foco visible (`focus-visible:ring-2 ring-ring ring-offset-2`), modales con `Dialog`/`Sheet` de shadcn (nunca hechos a mano) y animaciones que respeten `prefers-reduced-motion` (ya lo hace `MotionConfig` en `App.tsx`).
- Datos remotos solo con React Query, con el patrón de `src/hooks/` (`useRubros`, `useArticulos`): `fetch` a `${API_BASE}/web/...`, leer `data` de `{ success, message, data }` (sin paginar) y usar el fallback local de `src/data/` cuando existe.
- Peticiones POST a la API: **solo "simples" para CORS** (sin body o con body `text/plain` y únicamente el header `Accept`), así el navegador no manda preflight OPTIONS. Ver `useVisitas.tsx` y `asistente.ts`.
- **Sin Service Worker ni caché persistente de datos.** `public/sw.js` es un kill switch y `src/main.tsx` desregistra SW viejos: no reintroducir PWA ni caché de datos. En `localStorage` van solo las claves listadas en el README (tema, carrito, pedido mayorista, dispositivo y botón del asistente).
- En `public/catalogo.json`, cada producto contiene solo `id`, `codigo`, `nombre`, `marca`, `rubro`, `viscosidad`, `precio_lista`, `precio_web`, `stock`, `imagen`, `ficha` e `imagen_publicable`; el archivo incluye solo productos con existencia confirmada. `imagen_publicable` usa la foto propia si está descargada o el logo como respaldo (decisión del usuario, 01/12/2026: quitar los campos adicionales que confundían a las herramientas externas).
- **Fotos y datos del catálogo publicado los actualiza el usuario, no Claude.** Claude no baja fotos ni regenera `public/catalogo.json`. Ante un pedido de agregar o actualizar artículos o imágenes, Claude **pregunta y entrega el comando** según el caso (tabla "Cómo se regenera" del README): `--catalogo 2000` solo si cambió precio, nombre o stock; `bajar-faltantes.mjs` para fotos nuevas; ids sueltos para una foto que cambió; `--todas` para refrescar todo. Nunca correr los scripts ni asumir qué cambió en el sistema. `public/img/` es acumulativo: **jamás `--reset`**, porque rompe publicaciones ya programadas. Las fotos quedan en git para siempre (~337 KB cada una), así que no se re-suben por rutina.
- Imágenes exportables (cotización, pedido mayorista, producto): usar `src/lib/pngExport.ts` (`calcPixelRatio` respeta los límites de canvas de iOS/Safari), no una copia.
- Ruta nueva: `App.tsx` + `PAGE_META` en `src/lib/seo.ts` (título ≤ 60 y descripción ≤ 160 caracteres, lo controla `src/test/seo.test.ts`) + `public/sitemap.xml` + Navbar/Footer si corresponde + guía del asistente. `seo.ts` no puede importar React ni el alias `@/` (lo usa `vite.config.ts`).
- Se sirve en la raíz: `base: '/'` y `BrowserRouter` sin `basename`. Cambiar eso obliga a tocar también `public/404.html`.
- `src/pages/Index.tsx` y `PwaInstallButton.tsx` están en desuso; no se borran sin preguntar.

### Backend (API en Go / Neon)
- Vive en `../lubrimec-sys-backend-go`, con su propio `CLAUDE.md`, que manda allá. Las rutas del sitio son las de `internal/modulos/web`; su contrato está en `docs/ENDPOINTS.md` de ese repo.
- Las rutas `/web/*` son públicas: devuelven solo lo que el sitio ya muestra. Nada de costos, clientes ni datos internos.
- El esquema es el del sistema de gestión: este módulo solo escribe en las tablas `web_*` (`web_visitas`, `web_ia_consultas`).
- Cambios de base: migración numerada nueva en `migrations/`. Claude no escribe en Neon: entrega el script y dice qué correr y en qué orden (migración → push de la API → push del sitio).
- La clave de la API de Claude vive en la variable `ANTHROPIC_API_KEY` de Render. **Nunca** en un archivo del repositorio, ni en el front, ni en un informe.
- La API acepta al sitio por `CORS_ORIGENES` (Render): un dominio nuevo se agrega ahí.

### Validación
- Siempre: `npx tsc --noEmit -p tsconfig.app.json`, `npx eslint <archivos cambiados>` y `npm run test` (~10 s). `npm run build` si se tocó `vite.config.ts`, `seo.ts`, `index.html` o `public/`.
- `npm run lint` completo tiene errores preexistentes: juzgar solo los archivos tocados. Distinguir siempre falla nueva de preexistente.
- Tests nuevos: cuando el cambio agrega lógica que se puede aislar (como `seo.test.ts`, `visitas.test.tsx`, `mayorista.test.tsx`) o cuando el usuario los pide. Los hooks de datos se mockean con `vi.mock`: los tests nunca pegan a la API real.
- Nunca afirmar que algo pasa si no se ejecutó.

### Git
- Sin commit ni push salvo pedido explícito (push = producción). Revisar `git status` antes y después; no pisar cambios locales.
- Equipo de Claude Code (25/11/2026): los subagentes viven en `.claude/agents/` y los procedimientos (skills) en `.claude/skills/`, versionados (el resto de `.claude/` lo ignora `.gitignore`). Varios repiten reglas de este archivo: cuando una regla cambia (skill `registrar-decision`), actualizar en el mismo cambio cada agente y skill que la mencione. Si no coinciden, prevalece este archivo.

---

# Coordinación del equipo de agentes

Las reglas de arriba prevalecen sobre esta sección cuando haya conflicto.

La sesión principal es el **coordinador**: analiza la solicitud, elige el mínimo equipo necesario, delega, integra y le informa al usuario. Los subagentes no ven la conversación ni se comunican entre sí; el coordinador les pasa el contexto (archivos, lo ya sabido, si el usuario aprobó algo o pidió tests). Las tareas chicas o mecánicas se resuelven directamente, sin delegar.

## Agentes (`.claude/agents/`)

| Agente | Modelo | Modo | Para qué |
|---|---|---|---|
| ux-ui-designer | opus | solo lectura | Auditoría y propuesta UX/UI antes de programar una página o flujo |
| frontend-developer | sonnet | edita | Páginas, componentes, hooks y estilos en React/Tailwind/shadcn |
| backend-developer | sonnet | edita la API | Rutas `/web/*` en Go y migraciones, en `../lubrimec-sys-backend-go` |
| database-architect | opus | solo lectura | Tablas, vistas, índices y consultas en Neon; scripts con rollback |
| api-specialist | sonnet | edita docs y tipos | Contratos de los endpoints `/web/*` y su consumo en los hooks |
| qa-engineer | sonnet | edita tests | Reproducir errores, verificar criterios, correr y escribir tests |
| security-engineer | opus | solo lectura | CORS, exposición de datos, clave de la IA, abuso del asistente, dependencias |
| devops-engineer | sonnet | edita config | Build de Vite, workflow de GitHub Pages, dominio, 404/SEO de rutas |
| code-reviewer | opus | solo lectura | Revisión independiente de cambios antes de commitear |
| technical-writer | haiku | edita docs | README y documentación para desarrolladores |
| content-writer | sonnet | edita textos | Textos para clientes, SEO, FAQ y guía del asistente |

"Software Architect" no es un agente: es la sesión principal (o el agente integrado `Plan`). `fable` solo con justificación explícita.

## Skills (`.claude/skills/`)

| Skill | Cuándo |
|---|---|
| pagina-react | Crear o modificar una página, componente o hook del sitio |
| plsql-ords | Histórico: scripts del backend anterior en Oracle. No usar para cambios nuevos |
| analisis-requisitos | Convertir un pedido en requisitos, criterios y tareas antes de implementar |
| depuracion-sistematica | Investigar un error; tiene la tabla de fallas conocidas del proyecto |
| registrar-decision | El usuario elige una alternativa o un error enseña una regla nueva |
| preparar-publicacion | Antes de un push a `main` (que publica en producción) |
| validar-cambios | Al terminar un cambio: qué correr, qué no se puede verificar y cómo reportarlo |
| seguridad-app | Checklist de seguridad del sitio (API pública, asistente y su clave, front, secretos) |
| documentar-cambios | Dónde y cómo documentar un cambio ya verificado |

Además: `/code-review`, `/security-review`, `/simplify`, `skill-creator`, `claude-api`.

## Qué agentes usar

| Solicitud | Agentes |
|---|---|
| Rediseñar o mejorar una página | ux-ui-designer → **aprobación** → frontend-developer → qa-engineer → code-reviewer |
| Página nueva | ux-ui-designer + frontend-developer (+ content-writer para textos y SEO) |
| Endpoint nuevo o cambiado | api-specialist + backend-developer + frontend-developer según impacto |
| Tabla o vista nueva | database-architect → backend-developer → qa-engineer |
| Cambios en el asistente | backend-developer (`internal/modulos/web/asistente.go`) y/o frontend-developer (`asistente.ts`, `Asistente.tsx`) + security-engineer si cambian herramientas o límites |
| Corregir un error | qa-engineer o Explore → especialista → code-reviewer |
| Revisar seguridad | security-engineer + code-reviewer |
| Preparar publicación | devops-engineer; qa y security según riesgo |
| Documentar | technical-writer (desarrolladores) / content-writer (clientes) |
| Cambio que altera lo que ve el cliente | además, content-writer (guía del asistente, FAQ, SEO) |

## Coordinación
- Análisis independientes en paralelo; dos agentes nunca editan los mismos archivos a la vez.
- En tareas dependientes, esperar el resultado anterior.
- Desacuerdo técnico: alternativas, impacto y recomendación.

## Política de optimización de consumo
- Ejecución directa primero: lo simple o mecánico lo resuelve la sesión principal.
- Delegar solo cuando aporta valor: especialización, contexto independiente o paralelo justificado.
- Sin agentes duplicados ni análisis repetidos: lo ya analizado se reutiliza.
- Modelo según la tarea: haiku/sonnet para lo rutinario; opus para decisiones complejas y auditorías.
- Contexto mínimo: el pedido al subagente nombra archivos y lo ya sabido; no cargar skills innecesarios.
- Resultados resumidos: hallazgos, cambios y pendientes; nunca copiar los archivos analizados.
- Para corregir lo que encontró una revisión, retomar al mismo agente (SendMessage) en vez de lanzar uno nuevo.

## Protocolo
1. Descubrimiento: `git status`, leer documentación y código afectados, separar hechos de supuestos.
2. Plan (esperar aprobación si es amplio, sensible o destructivo).
3. Implementación en cambios chicos, sin tocar archivos ajenos ni eliminar funciones.
4. Validación: la de la sección "Validación". Nunca afirmar que algo pasó si no se ejecutó.
5. Entrega: resumen, archivos, agentes usados, validaciones, pendientes del usuario (migraciones a correr en Neon, push), prueba manual.

## Seguridad y permisos
- Sin push, escrituras en Neon, cambios de dependencias mayores ni comandos destructivos sin aprobación explícita.
- No sobrescribir cambios locales; revisar `git status` antes y después.
- Los permisos y confirmaciones de Claude Code siguen vigentes.
