---
name: validar-cambios
description: Qué validaciones existen en Lubrimec y cómo correrlas (type-check, ESLint sobre los archivos tocados, Vitest, build), qué no se puede verificar desde acá (los scripts de sql/, el flujo contra ORDS real, el deploy) y cómo reportarlo con honestidad. Usar al terminar cualquier cambio de código, antes de entregar o de pedir un push.
---

# Validar un cambio

Correr **en primer plano** y reportar el resultado real. Nunca decir "pasó" sin haber visto la
salida.

## Validación automática

| Paso | Comando | Cuándo |
| --- | --- | --- |
| Type-check | `npx tsc --noEmit -p tsconfig.app.json` | Si se tocó `.ts`/`.tsx`; sin salida = OK |
| Lint | `npx eslint <archivos cambiados>` | Siempre; `npm run lint` completo tiene errores preexistentes: juzgar solo lo tocado |
| Tests | `npm run test` (~10 s) | Siempre; para iterar, `npx vitest run src/test/<archivo>` |
| Build | `npm run build` | Si se tocó `vite.config.ts`, `src/lib/seo.ts`, `index.html` o `public/` |

Archivos cambiados: `git diff --name-only` y `git ls-files --others --exclude-standard`.

Si algo falla, distinguir **nuevo** (en lo que tocó el cambio) de **preexistente**. Para comparar
con la versión anterior, `git show HEAD:<archivo>`; no usar `git stash` ni `git checkout` (se
pueden perder cambios locales).

## Lo que NO se puede verificar desde acá — decirlo siempre

- **Que un script de `sql/` compile y funcione**: lo corre el usuario en SQL Workshop. Revisarlo
  leyendo y dejarle qué mirar (errores de compilación, consulta de verificación antes/después, y si
  hay que volver a correr `sql/asistente-vistas.sql`).
- **El flujo real contra ORDS**: los tests nunca pegan a la API real; `npm run dev` usa el proxy de
  Vite hacia producción.
- **El deploy**: un push a `main` publica; se verifica después con `gh run list` y en
  https://www.lubrimec.shop.

## Pruebas manuales para la entrega

Para cambios de interfaz, una lista concreta para el usuario:
- Página (ruta) y pasos, con el resultado esperado.
- Celular y escritorio; modo claro y oscuro.
- Estados de carga, vacío, sin stock y API caída (fallback de `src/data/`).
- Imagen exportada o mensaje de WhatsApp, cuando aplique.

## Formato del reporte

| Verificación | Resultado |
| --- | --- |
| `npx tsc --noEmit -p tsconfig.app.json` | ✅ sin errores / ❌ N errores (nuevos: …) |
| ESLint (archivos tocados) | … |
| `npm run test` | ✅ N tests / ❌ … |
| `npm run build` | … / no corrido (motivo) |
| `sql/` | no verificable acá: correr en APEX y revisar … |
| Manual | pendiente para el usuario: … |

"No verificado" es una respuesta válida.
