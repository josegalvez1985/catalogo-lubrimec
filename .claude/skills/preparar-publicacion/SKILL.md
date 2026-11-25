---
name: preparar-publicacion
description: Checklist antes de publicar el sitio Lubrimec (un push a main despliega en producción vía GitHub Pages). Usar antes de commitear para publicar, cuando el usuario pide subir cambios, o para verificar el resultado del deploy y planear un rollback.
---

# Preparar publicación

Un push a `main` dispara `.github/workflows/deploy.yml` y publica en https://www.lubrimec.shop en pocos minutos.

## 1. Estado
- `git status`: sin archivos inesperados; nada de `.env` con secretos, claves `sk-ant-`, ni `.claude/settings*.json`.
- `git log origin/main..HEAD` y `git diff origin/main --stat`: qué se va a publicar.

## 2. Calidad
- `npx tsc --noEmit -p tsconfig.app.json`
- `npx eslint <archivos cambiados>` (el lint completo tiene errores preexistentes)
- `npm run test`
- `npm run build` y revisar que existan `dist/index.html`, `dist/404.html`, `dist/CNAME` y un `dist/<ruta>.html` por cada ruta de `PAGE_META`.

## 3. Dependencias externas
- ¿El cambio necesita un script de `sql/` corrido antes? (endpoint nuevo: primero Oracle, después el front; endpoint que cambia de forma: coordinar el orden con el usuario).
- ¿Hay que volver a correr `sql/asistente-vistas.sql`?
- ¿Cambió algo que el cliente ve? Verificar `armarGuia()`, `src/data/negocio.ts`, `PAGE_META` y `public/sitemap.xml`.

## 4. Lo que no se toca
`public/CNAME`, `public/googled2cf06541ff338e8.html`, `public/sw.js` (kill switch), `pathSegmentsToKeep = 0` en `public/404.html`, `base: '/'`.

## 5. Dependencias
`npm audit --omit=dev` como información; no actualizar nada sin aprobación.

## 6. Entrega
- Resumen para el usuario: qué cambia para el cliente, pasos previos en APEX, riesgos.
- Preguntar explícitamente: **"¿Hago commit y push a main?"** No hacerlo sin un sí.

## 7. Después del push
- `gh run list --limit 3` y `gh run watch <id>` (o `gh run view <id> --log-failed`): informar el resultado real.
- Probar en https://www.lubrimec.shop la página cambiada (recarga forzada).

## 8. Rollback
`git revert <commit>` y push a `main` (con aprobación). Si hubo un script de Oracle, el rollback de la base es aparte y lo corre el usuario.
