---
name: documentar-cambios
description: Dónde y cómo se documenta cada tipo de cambio en Lubrimec (secciones del README.md, cabeceras de las migraciones, comentarios en el código, CLAUDE.md para reglas) y con qué estilo. Usar al terminar una página, endpoint o decisión, o al redactar notas de cambio. Los textos para clientes (páginas, FAQ, SEO, guía del asistente) son de content-writer.
---

# Documentar cambios

## Dónde va cada cosa

| Cambio | Dónde |
| --- | --- |
| Página o ruta nueva | `README.md` → *Páginas y rutas* y *Estructura principal* |
| Cambio de comportamiento de una página | `README.md` → *Funcionalidades destacadas* (su subsección) |
| Endpoint nuevo o cambiado | `README.md` → *Endpoints usados*, con ejemplo |
| Clave de `localStorage`/`sessionStorage` o caché | `README.md` → *Datos y caché* |
| Build, Pages, dominio, 404 | `README.md` → *Despliegue* |
| Agentes, skills, forma de trabajar con Claude Code | `README.md` → *Trabajar con Claude Code* y `CLAUDE.md` |
| Regla que no se rompe | `CLAUDE.md` (skill `registrar-decision`), no el README |
| Qué hace una migración | Su cabecera, en `migrations/` de `../lubrimec-sys-backend-go` |
| Por qué un archivo es como es | Comentario junto al código |
| Lo que ve el cliente (FAQ, SEO, guía del asistente) | No es documentación técnica: content-writer en `src/data/negocio.ts`, `src/lib/seo.ts` y `armarGuia()` |

No crear archivos de documentación nuevos (ni carpeta `docs/`) sin pedido.

## Estilo

- Español con voseo, directo, como el resto del README.
- **El porqué** de cada decisión y la alternativa descartada si alguien podría "arreglarla" sin
  querer (por ejemplo, por qué los POST van como `text/plain`).
- Fechas absolutas `dd/mm/aaaa` cuando se registra cuándo o quién pidió algo.
- Código, rutas y objetos entre backticks; enlaces relativos a archivos del repo.
- Cambios puntuales con Edit; no reescribir secciones enteras ni borrar la explicación de por qué
  algo es así.

## Verificación

- Cada ruta, comando, endpoint, clave y archivo existe (`Glob`/`Grep`). Lo que no se puede
  verificar (variables cargadas en Render) se marca como pendiente.
- Nada de valores secretos: solo el nombre de la variable y para qué sirve.
- Fin de línea: con `core.autocrlf=true` el disco tiene CRLF; respetar el de la copia de trabajo.
- Si cambia una convención que resume una skill o un agente de `.claude/`, actualizarlo también.
