---
name: plsql-ords
description: HISTÓRICO, no usar para cambios nuevos. Cómo eran los scripts Oracle de Lubrimec en sql/ (backend anterior). Hoy el backend es la API en Go de ../lubrimec-sys-backend-go con Neon. Consultar solo para entender un script viejo de sql/.
---

# Scripts PL/SQL y endpoints ORDS (histórico)

> Desde el 30/12/2026 el sitio usa la API en Go (`../lubrimec-sys-backend-go`, módulo `internal/modulos/web`) con Neon. Nada de lo que sigue aplica a cambios nuevos.

El usuario corre los scripts en **APEX > SQL Workshop > SQL Scripts**, esquema `JOSEGALVEZ`. Claude nunca los ejecuta. Referencia completa y simple: `sql/visitas.sql`. Referencia grande (paquete, configuración, llamadas a la API de Claude): `sql/asistente.sql`.

## 1. Cabecera obligatoria
```sql
-- =============================================================================
-- <Qué es>
-- Ejecutar en APEX > SQL Workshop > SQL Scripts, conectado al esquema JOSEGALVEZ
-- [DESPUÉS de <otro script>, si depende].
-- Endpoints que quedan publicados:
--   GET  /ords/josegalvez/paginaweb/<ruta>?cod_empresa=24  -> {...}
-- Idempotente: se puede volver a ejecutar sin perder datos.
-- =============================================================================
```

## 2. Tablas: crear solo si falta
```sql
DECLARE l_existe NUMBER;
BEGIN
  SELECT COUNT(*) INTO l_existe FROM user_tables WHERE table_name = 'PW_X';
  IF l_existe = 0 THEN
    EXECUTE IMMEDIATE q'[CREATE TABLE pw_x (...)]';
  END IF;
END;
/
```
- Columnas nuevas: chequear `user_tab_columns` antes del `ALTER TABLE ... ADD`.
- Datos iniciales con `MERGE ... WHEN NOT MATCHED` (no reiniciar valores al volver a correr).
- Prefijo `PW_`. Las tablas que no son `PW_*` son del sistema de gestión: solo `SELECT`.

## 3. Endpoint: nunca redefinir el módulo
```sql
DECLARE
  l_modulo user_ords_modules.name%TYPE;
  l_existe NUMBER;
BEGIN
  SELECT name INTO l_modulo FROM user_ords_modules
   WHERE TRIM(BOTH '/' FROM uri_prefix) = 'paginaweb';

  SELECT COUNT(*) INTO l_existe
    FROM user_ords_templates t JOIN user_ords_modules m ON m.id = t.module_id
   WHERE m.name = l_modulo AND t.uri_template = '<ruta>';

  IF l_existe = 0 THEN
    ORDS.DEFINE_TEMPLATE(p_module_name => l_modulo, p_pattern => '<ruta>');
  END IF;

  ORDS.DEFINE_HANDLER(...);   -- reemplaza el handler existente
  COMMIT;
END;
/
```
- **Prohibido** `ORDS.DEFINE_MODULE` / `DELETE_MODULE` sobre `paginaweb`: borra todos los endpoints del sitio (rubros, artículos, cotizador…), que no están en el repositorio.
- Lecturas: `ORDS.source_type_collection_feed` (paginado, `items` + `next`) o `source_type_query_one_row` (un objeto).
- Escrituras: `ORDS.source_type_plsql`, con `owa_util.mime_header('application/json', TRUE)` y `htp.p(...)`.

## 4. Reglas de CORS y JSON
- El front manda POST como petición simple: sin body o con JSON en un body `text/plain`. Leerlo con `:body_text` y `JSON_OBJECT_T.parse`, como el handler de `asistente` en `sql/asistente.sql`.
- No emitir `Access-Control-Allow-Origin`: ORDS ya lo agrega; duplicado, el navegador rechaza la respuesta.
- Errores: `:status_code := 400/429/502/503` y `{"message":"..."}` legible para el cliente. No devolver `SQLERRM` crudo.
- Parámetros siempre como bind variables (`:cod_empresa`), nunca concatenados en SQL dinámico. `cod_empresa` por defecto `'24'`.

## 5. Asistente
- La IA solo usa las búsquedas fijas del paquete sobre las vistas `V_PW_IA_*` (`sql/asistente-vistas.sql`). Una búsqueda nueva devuelve solo datos que el sitio ya muestra.
- Si cambia el SQL de productos, rubros, viscosidades o filtros del cotizador, actualizar las vistas y avisar que hay que volver a correr `sql/asistente-vistas.sql`.
- Configuración en `PW_IA_CONFIG` (se cambia con `UPDATE` + `COMMIT`). La clave solo con `PKG_PW_IA.fijar_clave`, nunca en el script.
- Probar sin gastar tokens: `PKG_PW_IA.probar_herramienta('<búsqueda>', '{...}')`.

## 6. Cambios con riesgo
- DDL destructivo (`DROP`, cambio de tipo, borrar datos): script de rollback al lado y aprobación explícita del usuario.
- Cambiar la forma de la respuesta de un endpoint publicado rompe el sitio apenas se corre: preferir campos nuevos opcionales o una ruta nueva, y coordinar el deploy del front.

## 7. Entrega
- Script en `sql/` + README ("Endpoints usados").
- Instrucciones para el usuario: qué script correr, en qué orden, cómo probarlo (URL de ejemplo en el navegador o `probar_herramienta`) y si el front necesita deploy antes o después.
