---
name: seguridad-app
description: Checklist de seguridad defensiva específico de Lubrimec (API pública de ORDS sin autenticación, CORS, exposición de datos, SQL dinámico, asistente con IA y su clave, límites y gasto, XSS en el renderer de Markdown, localStorage, secretos y dependencias). Usar al revisar cambios sensibles o pedir una auditoría. Complementa a la skill integrada security-review.
---

# Seguridad del sitio

Solo análisis defensivo sobre el repo. Nada de pruebas activas contra ORDS, oracleapex.com ni la
API de Claude. Nunca copiar un secreto a un informe.

## Endpoints de ORDS (`paginaweb`, públicos y sin autenticación)
- [ ] Devuelven solo lo que el sitio ya muestra (catálogo, precio, stock, cotizador). Nada de
      costos, clientes, IPs ni columnas internas.
- [ ] Los POST (visitas, asistente) no escriben fuera de las tablas `PW_*` ni permiten inflar
      contadores sin límite.
- [ ] Ningún handler emite `Access-Control-Allow-Origin` (duplicado, el navegador rechaza la
      respuesta).
- [ ] Los errores de Oracle (`SQLERRM`) no llegan al cliente.

## PL/SQL
- [ ] `EXECUTE IMMEDIATE` / `DBMS_SQL` / `OPEN ... FOR` con texto: solo binds; nombres de objeto
      validados (`DBMS_ASSERT` o lista blanca).
- [ ] Sin `GRANT`s amplios ni objetos públicos nuevos; nada escribe en tablas que no son `PW_*`.

## Asistente (`sql/asistente.sql`, `PKG_PW_IA`, `src/lib/asistente.ts`, `src/components/Asistente.tsx`)
- [ ] La IA solo usa las búsquedas fijas sobre `V_PW_IA_*`: no ve tablas ni escribe SQL.
- [ ] El texto `guia` que manda el front no puede ampliar herramientas ni saltear límites.
- [ ] Prompt injection desde el mensaje del usuario o desde datos de la base: no puede darle
      herramientas nuevas ni hacerle revelar la clave o la configuración.
- [ ] Límite por dispositivo (id anónimo en `localStorage`) y tope total diario vigentes; el front
      maneja las respuestas 429/503.
- [ ] Clave de la API solo en `PW_IA_CONFIG` (`PKG_PW_IA.fijar_clave`). Buscar en el repo y el
      historial (`git log -p -S "sk-ant"`) sin copiar nada.

## Front
- [ ] `src/components/Markdown.tsx` no renderiza HTML crudo ni enlaces `javascript:` que vengan de
      la IA.
- [ ] Sin `dangerouslySetInnerHTML` con datos (el de `src/components/ui/chart.tsx` es de shadcn y
      solo inyecta CSS).
- [ ] Enlaces externos con `rel="noopener noreferrer"`.
- [ ] `localStorage` solo con las claves listadas en el README; nada sensible.

## Infraestructura y secretos
- [ ] `.env*` solo con `VITE_API_BASE` (pública: termina en el JS). Nada secreto en `VITE_*`.
- [ ] `.github/workflows/deploy.yml`: sin `${{ }}` interpolado en `run` con datos controlables.
- [ ] `.claude/settings*.json`: reglas `allow` que permitan comandos destructivos.
- [ ] Dependencias: `npm audit --omit=dev` (solo lectura); reportar, no actualizar sin aprobación.

## Decisiones deliberadas (no reportarlas como nuevas)
API pública sin autenticación; POST como `text/plain` para evitar preflight; id anónimo del
asistente, carrito y pedido mayorista en `localStorage`. Sí señalar si un cambio las **empeora**.

## Formato del hallazgo
Severidad · archivo:línea · entrada que controla el atacante · qué obtiene · mitigación ·
¿nuevo o preexistente?
