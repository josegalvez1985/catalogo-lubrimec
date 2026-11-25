---
name: registrar-decision
description: Procedimiento para dejar por escrito una decisión del usuario o una regla nueva en CLAUDE.md y mantener sincronizados los agentes y skills que la repiten. Usar cuando el usuario elige entre alternativas, acepta una excepción a una regla, cambia una política del negocio (descuentos, servicios, horarios), o un error revela una regla que hay que respetar.
---

# Registrar una decisión

1. **Redactar la regla** en una o dos oraciones, en el tono de `CLAUDE.md`, con fecha y motivo: "(decisión del usuario, DD/MM/AAAA: <motivo>)".
2. **Ubicarla** en `CLAUDE.md`, en la sección que corresponde (Negocio y contenido, Frontend, Backend, Validación, Git), junto a la regla que afecta.
3. **Si contradice una regla existente**, reemplazarla; no dejar las dos.
4. **Sincronizar** en el mismo cambio:
   - `grep -rn "<palabra clave>" .claude/agents .claude/skills README.md` y actualizar cada agente o skill que diga lo contrario.
   - Si es una política del negocio: `src/data/negocio.ts`, `armarGuia()` en `src/lib/asistente.ts` y, si cambia un número, `src/lib/config.ts`.
   - Si la regla nace de un error: agregar la fila a la tabla de `depuracion-sistematica`.
5. **Mostrar** al usuario el texto agregado y la lista de archivos sincronizados.

`CLAUDE.md` prevalece sobre agentes y skills cuando no coinciden.
