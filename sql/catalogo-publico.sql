-- =============================================================================
-- Catálogo público en un solo JSON (para generar contenido de redes)
-- -----------------------------------------------------------------------------
-- Ejecutar en APEX > SQL Workshop > SQL Scripts, conectado al esquema
-- JOSEGALVEZ. Requiere el módulo ORDS "paginaweb" y las vistas
-- V_PW_IA_RUBROS / V_PW_IA_VISCOSIDADES (sql/asistente-vistas.sql).
--
-- Para qué: el catálogo del sitio es una SPA; un cliente que no ejecuta JS
-- (un artifact de Claude, una herramienta de diseño) no puede leerlo. Este
-- endpoint devuelve TODO el catálogo en una sola respuesta, con la URL de la
-- imagen de cada producto ya armada.
--
-- QUIÉN LO CONSUME (importante, para no confundirse):
--   Solo `scripts/bajar-imagenes.mjs`, que se corre a mano desde la red del
--   negocio y guarda el resultado en `public/catalogo.json`. Con el deploy
--   ese archivo queda en https://www.lubrimec.shop/catalogo.json, y ESA es la
--   URL que leen el artifact y cualquier herramienta externa.
--   Este endpoint NO lo consume nadie de afuera, y no podría: ORDS responde
--   403 a clientes remotos (verificado: Canva falló 5/5, un sandbox externo
--   también; desde la red del negocio devuelve 200). Es la fuente interna del
--   archivo, no la API pública del catálogo.
--   `scripts/bajar-imagenes.mjs` agrega al archivo estático los campos
--   `imagen_local`, `publicable` e `imagen_publicable`. El artifact diario
--   usa solo productos disponibles con foto propia local, excluye los IDs de
--   su historial y no trata el logo de respaldo como foto de producto.
--
-- Endpoint que queda publicado:
--   GET /ords/josegalvez/paginaweb/catalogopublico
--   GET /ords/josegalvez/paginaweb/catalogopublico?rubro=Aceites&limite=50
--   GET /ords/josegalvez/paginaweb/catalogopublico?marca=Shell
--   GET /ords/josegalvez/paginaweb/catalogopublico?publicables=1&limite=20
--       (solo lo publicable: con existencia Y con foto)
--
-- Respuesta:
--   {"generado":"2026-12-01T12:00:00Z","sitio":"https://www.lubrimec.shop",
--    "descuento":40,"moneda":"PYG",
--    "productos":[{"id":1,"codigo":"AC-1234","nombre":"...","marca":"...",
--                  "rubro":"...","viscosidad":"...",
--                  "precio_lista":100000,"precio_web":60000,
--                  "imagen":"https://.../articulosimg/1",
--                  "ficha":"https://www.lubrimec.shop/catalogo?q=..."}],
--    "total":123}
--
-- DECISIONES (1/12/2026, pedidas por el usuario):
--   - Todo el catálogo activo, con o sin imagen. El campo "imagen" queda null
--     cuando el producto no tiene foto, así el cliente no pide un 404.
--   - Precio de lista Y precio web (el de lista con el descuento aplicado):
--     la publicación muestra el precio anterior y el actual.
--   - `disponible` true/false (1/12/2026): el cliente que arma las
--     publicaciones necesita filtrar y publicar solo lo que hay. Es un sí/no,
--     NUNCA la cantidad: el número exacto es dato de inventario y el endpoint
--     es público y sin autenticación, como todo paginaweb.
--     (Historial: primero se puso, después se sacó para no mostrar
--     disponibilidad en una publicidad, y ahora vuelve como filtro. Que esté
--     en el JSON no significa que el texto publicado lo mencione.)
--   - Incluye el código del producto, para identificarlo en la publicación.
--   - Orden AL AZAR, distinto en cada llamada, para que las publicaciones no
--     repitan siempre los mismos productos. Sin repetidos (DISTINCT): un id
--     no sale dos veces. Dos artículos con el mismo código de pieza pero
--     marcas distintas SÍ salen los dos: son productos reales distintos.
--   - Precio: `precio_venta` tal cual; sin precio queda null. Diferencia a
--     propósito con el sitio, que muestra "Gs. 1" porque el endpoint
--     `articulossinimg` devuelve 1 cuando el artículo no tiene precio.
--   - Trae el catálogo activo completo, con y sin existencia: el sitio arranca
--     filtrando por stock, así que una publicación puede incluir un producto
--     sin existencia. El pedido se confirma por WhatsApp.
--
-- OJO con el descuento: hoy el 40% vive en el front (DESCUENTO_PORCENTAJE en
-- src/lib/config.ts, aplicado por conPrecioWeb en src/hooks/useArticulos.tsx).
-- Acá se guarda en PW_CATALOGO_CONFIG para no repetir el número dentro del
-- SQL. Si cambia uno, hay que cambiar el otro:
--   UPDATE pw_catalogo_config SET valor = '35' WHERE clave = 'DESCUENTO'; COMMIT;
--
-- Los handlers NO emiten Access-Control-Allow-Origin: lo pone ORDS, y
-- duplicado el navegador rechaza la respuesta.
--
-- Idempotente: se puede volver a correr sin perder datos; crea solo lo que
-- falta y redefine el handler.
-- =============================================================================

SET SERVEROUTPUT ON
SET DEFINE OFF


-- 1) Configuración: descuento y URLs base, para no tenerlos escritos a mano
--    dentro del SQL del handler.
DECLARE
  l_existe NUMBER;
BEGIN
  SELECT COUNT(*) INTO l_existe FROM user_tables WHERE table_name = 'PW_CATALOGO_CONFIG';

  IF l_existe = 0 THEN
    EXECUTE IMMEDIATE q'[
      CREATE TABLE pw_catalogo_config (
        clave  VARCHAR2(30) NOT NULL,
        valor  VARCHAR2(200),
        CONSTRAINT pw_catalogo_config_pk PRIMARY KEY (clave)
      )]';
    DBMS_OUTPUT.PUT_LINE('[OK]   PW_CATALOGO_CONFIG creada.');
  ELSE
    DBMS_OUTPUT.PUT_LINE('[OK]   PW_CATALOGO_CONFIG ya existía (no se toca).');
  END IF;
END;
/

COMMENT ON TABLE pw_catalogo_config IS 'Parámetros del endpoint catalogopublico (descuento y URLs base)';

-- Valores por defecto. MERGE: si ya los cambiaste, volver a correr el script
-- no los pisa.
MERGE INTO pw_catalogo_config d
USING (
  SELECT 'DESCUENTO' AS clave, '40' AS valor FROM dual
  UNION ALL SELECT 'URL_SITIO',  'https://www.lubrimec.shop' FROM dual
  UNION ALL SELECT 'URL_IMAGEN', 'https://oracleapex.com/ords/josegalvez/paginaweb/articulosimg' FROM dual
) s ON (d.clave = s.clave)
WHEN NOT MATCHED THEN INSERT (clave, valor) VALUES (s.clave, s.valor);
COMMIT;


-- 2) Vista del catálogo público.
--    Mismos filtros que usa el sitio (cod_empresa 24, es_activo N, estado A)
--    y el mismo inner join con los rubros publicados que hace
--    v_pw_ia_productos: así el JSON trae exactamente los productos que
--    muestra el catálogo.
--
--    Sobre la imagen: "tiene_imagen" NO es una columna de ARTICULOS, lo
--    calcula el endpoint articulossinimg (el front lo recibe ya resuelto).
--    Por eso el bloque averigua en el diccionario qué columna guarda la
--    imagen y arma la condición, en vez de suponer un nombre. Si no
--    encuentra ninguna, todos los productos salen con URL de imagen y lo
--    avisa, listando las columnas candidatas.
DECLARE
  l_col   VARCHAR2(128);
  l_cond  VARCHAR2(400);
  l_codig VARCHAR2(200);
  l_sql   VARCHAR2(8000);
BEGIN
  -- Columna candidata: primero un BLOB con nombre de imagen, luego un
  -- indicador numérico.
  BEGIN
    SELECT column_name
      INTO l_col
      FROM (SELECT column_name
              FROM user_tab_columns
             WHERE table_name = 'ARTICULOS'
               AND (  (data_type = 'BLOB' AND REGEXP_LIKE(column_name, 'IMG|IMAGE|IMAGEN|FOTO|PHOTO'))
                   OR column_name IN ('TIENE_IMAGEN', 'CON_IMAGEN', 'HAY_IMAGEN'))
             ORDER BY CASE WHEN data_type = 'BLOB' THEN 1 ELSE 2 END, column_name)
     WHERE ROWNUM = 1;
  EXCEPTION
    WHEN NO_DATA_FOUND THEN l_col := NULL;
  END;

  IF l_col IS NULL THEN
    l_cond := '1 = 1';
    DBMS_OUTPUT.PUT_LINE('[AVISO] ARTICULOS no tiene columna de imagen reconocible.');
    DBMS_OUTPUT.PUT_LINE('        Todos los productos saldrán con URL de imagen.');
    DBMS_OUTPUT.PUT_LINE('        Columnas que podrían servir (pasámelas y ajusto):');
    FOR c IN (SELECT column_name, data_type
                FROM user_tab_columns
               WHERE table_name = 'ARTICULOS'
                 AND (data_type = 'BLOB' OR REGEXP_LIKE(column_name, 'IMG|IMAGE|IMAGEN|FOTO'))
               ORDER BY column_name) LOOP
      DBMS_OUTPUT.PUT_LINE('          ' || RPAD(c.column_name, 30) || c.data_type);
    END LOOP;
  ELSIF l_col IN ('TIENE_IMAGEN', 'CON_IMAGEN', 'HAY_IMAGEN') THEN
    l_cond := 'NVL(a.' || l_col || ', 0) > 0';
    DBMS_OUTPUT.PUT_LINE('[OK]   Imagen por el indicador ARTICULOS.' || l_col);
  ELSE
    -- BLOB: basta con que no sea nulo. DBMS_LOB.GETLENGTH abriría el LOB de
    -- cada fila del catálogo en cada petición, y es lo más caro del endpoint.
    l_cond := 'a.' || l_col || ' IS NOT NULL';
    DBMS_OUTPUT.PUT_LINE('[OK]   Imagen por el BLOB ARTICULOS.' || l_col);
  END IF;

  -- Código del producto (lo pidió el cliente que arma las publicaciones).
  -- Tampoco se supone el nombre: en sql/ solo aparece codigo_oem, que sirve
  -- para cruzar filtros con vehículos y no es el código de catálogo. Se busca
  -- la columna más parecida y, si no hay ninguna, el campo sale null.
  BEGIN
    SELECT column_name
      INTO l_col
      FROM (SELECT column_name
              FROM user_tab_columns
             WHERE table_name = 'ARTICULOS'
               AND column_name IN ('CODIGO', 'COD_ARTICULO', 'CODIGO_ARTICULO',
                                   'COD_BARRA', 'CODIGO_BARRA', 'CODIGO_INTERNO',
                                   'REFERENCIA', 'CODIGO_OEM')
             ORDER BY CASE column_name
                        WHEN 'CODIGO'          THEN 1
                        WHEN 'COD_ARTICULO'    THEN 2
                        WHEN 'CODIGO_ARTICULO' THEN 3
                        WHEN 'CODIGO_INTERNO'  THEN 4
                        WHEN 'REFERENCIA'      THEN 5
                        WHEN 'CODIGO_BARRA'    THEN 6
                        WHEN 'COD_BARRA'       THEN 7
                        ELSE 8
                      END)
     WHERE ROWNUM = 1;
    l_codig := 'a.' || l_col;
    DBMS_OUTPUT.PUT_LINE('[OK]   Código por ARTICULOS.' || l_col);
  EXCEPTION
    WHEN NO_DATA_FOUND THEN
      l_codig := 'CAST(NULL AS VARCHAR2(60))';
      DBMS_OUTPUT.PUT_LINE('[AVISO] ARTICULOS no tiene columna de código reconocible:');
      DBMS_OUTPUT.PUT_LINE('        el campo "codigo" saldrá null. Columnas candidatas:');
      FOR c IN (SELECT column_name, data_type
                  FROM user_tab_columns
                 WHERE table_name = 'ARTICULOS'
                   AND REGEXP_LIKE(column_name, 'COD|REF|SKU|BARRA')
                 ORDER BY column_name) LOOP
        DBMS_OUTPUT.PUT_LINE('          ' || RPAD(c.column_name, 30) || c.data_type);
      END LOOP;
  END;

  l_sql := q'{
CREATE OR REPLACE VIEW v_pw_catalogo_publico AS
WITH cfg AS (
  SELECT MAX(CASE clave WHEN 'DESCUENTO'  THEN valor END) AS descuento,
         MAX(CASE clave WHEN 'URL_SITIO'  THEN valor END) AS url_sitio,
         MAX(CASE clave WHEN 'URL_IMAGEN' THEN valor END) AS url_imagen
    FROM pw_catalogo_config
)
SELECT a.id_articulo       AS id,
       #CODIGO#            AS codigo,
       a.descripcion       AS nombre,
       m.descripcion       AS marca,
       r.descripcion_rubro AS rubro,
       v.descripcion       AS viscosidad,
       a.precio_venta      AS precio_lista,
       CASE
         WHEN a.precio_venta IS NULL THEN NULL
         ELSE ROUND(a.precio_venta * (1 - TO_NUMBER(c.descuento) / 100))
       END                 AS precio_web,
       -- Existencia: para que el cliente filtre y publique solo lo que hay.
       -- Es un sí/no, no la cantidad: el número es dato de inventario y una
       -- publicidad no lo muestra.
       CASE WHEN NVL(a.existencia, 0) > 0 THEN 'true' ELSE 'false' END AS disponible,
       CASE WHEN #COND_IMAGEN#
            THEN c.url_imagen || '/' || a.id_articulo
       END                 AS imagen,
       c.url_sitio || '/catalogo?q=' || UTL_URL.ESCAPE(a.descripcion, TRUE) AS ficha,
       -- Solo para ordenar en el bloque de verificación; NO se publica en el
       -- JSON (el volumen de ventas es dato de negocio). Si alguna vez se
       -- cambia el handler a source_type_collection_feed, se publicaría solo.
       NVL(a.cantidad_vendida, 0) AS vendidos
  FROM articulos a
  CROSS JOIN cfg c
  JOIN marcas m
    ON m.cod_empresa = a.cod_empresa
   AND m.id_marca = a.id_marca
  JOIN v_pw_ia_rubros r
    ON r.id_rubro = a.id_rubro
  LEFT JOIN v_pw_ia_viscosidades v
    ON v.id_viscosidad = a.id_viscosidad
 WHERE a.cod_empresa = '24'
   AND a.es_activo = 'N'
   AND NVL(a.estado, 'I') = 'A'
}';

  l_sql := REPLACE(l_sql, '#COND_IMAGEN#', l_cond);
  l_sql := REPLACE(l_sql, '#CODIGO#', l_codig);
  EXECUTE IMMEDIATE l_sql;
  DBMS_OUTPUT.PUT_LINE('[OK]   V_PW_CATALOGO_PUBLICO creada.');
END;
/

COMMENT ON TABLE v_pw_catalogo_publico IS 'Catálogo que publica el endpoint catalogopublico (sin stock exacto)';


-- 3) Endpoint ORDS. El JSON se arma con htp.prn para devolver todo el
--    catálogo en una sola respuesta, sin la paginación de ORDS (el cliente
--    que genera contenido necesita el catálogo completo de una).
DECLARE
  l_modulo user_ords_modules.name%TYPE;
  l_existe NUMBER;
BEGIN
  SELECT name
    INTO l_modulo
    FROM user_ords_modules
   WHERE TRIM(BOTH '/' FROM uri_prefix) = 'paginaweb';

  SELECT COUNT(*)
    INTO l_existe
    FROM user_ords_templates t
    JOIN user_ords_modules m ON m.id = t.module_id
   WHERE m.name = l_modulo
     AND t.uri_template = 'catalogopublico';

  IF l_existe = 0 THEN
    ORDS.DEFINE_TEMPLATE(
      p_module_name => l_modulo,
      p_pattern     => 'catalogopublico',
      p_etag_type   => 'NONE',
      p_comments    => 'Catálogo completo en un JSON, para generar contenido'
    );
    DBMS_OUTPUT.PUT_LINE('[OK]   Plantilla catalogopublico creada.');
  ELSE
    DBMS_OUTPUT.PUT_LINE('[OK]   Plantilla catalogopublico ya existía.');
  END IF;

  ORDS.DEFINE_HANDLER(
    p_module_name    => l_modulo,
    p_pattern        => 'catalogopublico',
    p_method         => 'GET',
    p_source_type    => ORDS.source_type_plsql,
    p_items_per_page => 0,
    -- Delimitador q'~...~': el cuerpo contiene ]' y }' (al cerrar el JSON),
    -- que terminarían una cadena q'[...]' o q'{...}' en la mitad.
    p_source         => q'~
DECLARE
  -- SUBSTR y no asignación directa: con un ?rubro= de más de 200 caracteres,
  -- la asignación levantaría VALUE_ERROR y ORDS devolvería un 500 con el
  -- error de Oracle. El cliente nunca ve errores de la base.
  l_rubro  VARCHAR2(200) := SUBSTR(:rubro, 1, 200);
  l_marca  VARCHAR2(200) := SUBSTR(:marca, 1, 200);
  -- Solo dígitos: cualquier otra cosa cae al valor por defecto. LEAST/GREATEST
  -- acotan el trabajo por petición (?limite=0 devolvía un catálogo vacío).
  l_limite NUMBER := LEAST(GREATEST(NVL(TO_NUMBER(REGEXP_SUBSTR(:limite, '^[0-9]{1,6}$')), 2000), 1), 2000);
  -- ?publicables=1 deja solo los que tienen existencia Y foto.
  l_public NUMBER := CASE WHEN :publicables IN ('1', 'true', 'si', 'S') THEN 1 ELSE 0 END;
  l_total  NUMBER := 0;
  l_desc   NUMBER;
  l_sitio  VARCHAR2(200);

  -- Escape de los textos que van dentro del JSON.
  FUNCTION j(p IN VARCHAR2) RETURN VARCHAR2 IS
    l VARCHAR2(32767) := p;
  BEGIN
    IF p IS NULL THEN RETURN 'null'; END IF;
    l := REPLACE(l, '\', '\\');
    l := REPLACE(l, '"', '\"');
    l := REPLACE(l, CHR(13), ' ');
    l := REPLACE(l, CHR(10), ' ');
    l := REPLACE(l, CHR(9),  ' ');
    -- Los demás caracteres de control: sin escapar, uno solo (un CHR(0) que
    -- entró por el sistema de gestión) invalida TODO el JSON para el cliente.
    l := TRANSLATE(l,
           CHR(1)||CHR(2)||CHR(3)||CHR(4)||CHR(5)||CHR(6)||CHR(7)||CHR(8)||
           CHR(11)||CHR(12)||CHR(14)||CHR(15)||CHR(16)||CHR(17)||CHR(18)||
           CHR(19)||CHR(20)||CHR(21)||CHR(22)||CHR(23)||CHR(24)||CHR(25)||
           CHR(26)||CHR(27)||CHR(28)||CHR(29)||CHR(30)||CHR(31),
           '                            ');
    RETURN '"' || l || '"';
  END j;
BEGIN
  SELECT MAX(TO_NUMBER(CASE clave WHEN 'DESCUENTO' THEN valor END)),
         MAX(CASE clave WHEN 'URL_SITIO' THEN valor END)
    INTO l_desc, l_sitio
    FROM pw_catalogo_config;

  owa_util.mime_header('application/json', FALSE);
  owa_util.http_header_close;

  htp.prn('{"generado":"' || TO_CHAR(SYSTIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') || '"');
  htp.prn(',"sitio":' || j(l_sitio));
  htp.prn(',"descuento":' || TO_CHAR(l_desc));
  htp.prn(',"moneda":"PYG"');
  htp.prn(',"productos":[');

  -- Orden AL AZAR y distinto en cada llamada (DBMS_RANDOM.VALUE), para que
  -- las publicaciones no repitan siempre los mismos productos.
  -- DISTINCT sobre los campos que se publican: un id no puede salir dos veces
  -- aunque un join traiga la fila repetida. Dos artículos distintos con el
  -- mismo código (dos marcas del mismo filtro) SÍ salen los dos: son
  -- productos reales distintos, con su precio.
  FOR p IN (
    SELECT id, codigo, nombre, marca, rubro, viscosidad,
           precio_lista, precio_web, disponible, imagen, ficha
      FROM (
        SELECT DISTINCT id, codigo, nombre, marca, rubro, viscosidad,
               precio_lista, precio_web, disponible, imagen, ficha
          FROM v_pw_catalogo_publico
         WHERE (l_rubro IS NULL OR UPPER(rubro) = UPPER(l_rubro))
           AND (l_marca IS NULL OR UPPER(marca) = UPPER(l_marca))
           -- ?publicables=1: solo lo que se puede publicar (hay existencia y
           -- tiene foto). Filtrar acá es más barato que mandar todo el
           -- catálogo para que el cliente descarte la mayoría.
           AND (l_public = 0 OR (disponible = 'true' AND imagen IS NOT NULL))
      )
     ORDER BY DBMS_RANDOM.VALUE
     FETCH FIRST l_limite ROWS ONLY
  ) LOOP
    IF l_total > 0 THEN htp.prn(','); END IF;
    l_total := l_total + 1;

    -- `disponible` es sí/no, nunca la cantidad en stock.
    htp.prn('{"id":' || p.id);
    htp.prn(',"codigo":'       || j(p.codigo));
    htp.prn(',"nombre":'       || j(p.nombre));
    htp.prn(',"marca":'        || j(p.marca));
    htp.prn(',"rubro":'        || j(p.rubro));
    htp.prn(',"viscosidad":'   || j(p.viscosidad));
    htp.prn(',"precio_lista":' || NVL(TO_CHAR(p.precio_lista), 'null'));
    htp.prn(',"precio_web":'   || NVL(TO_CHAR(p.precio_web),   'null'));
    htp.prn(',"disponible":'   || p.disponible);
    htp.prn(',"imagen":'       || j(p.imagen));
    htp.prn(',"ficha":'        || j(p.ficha));
    htp.prn('}');
  END LOOP;

  htp.prn('],"total":' || l_total || '}');
END;
~'
  );

  COMMIT;
  DBMS_OUTPUT.PUT_LINE('[OK]   Handler GET catalogopublico definido.');
END;
/


-- 4) Verificación: cuántos productos saldrían y un ejemplo real.
DECLARE
  l_total NUMBER;
  l_img   NUMBER;
  l_sin   NUMBER;
BEGIN
  SELECT COUNT(*), COUNT(imagen), COUNT(CASE WHEN precio_lista IS NULL THEN 1 END)
    INTO l_total, l_img, l_sin
    FROM v_pw_catalogo_publico;

  DBMS_OUTPUT.PUT_LINE('[OK]   Productos en el catálogo público: ' || l_total);
  DBMS_OUTPUT.PUT_LINE('       Con imagen: ' || l_img || '  |  sin precio: ' || l_sin);

  FOR p IN (SELECT codigo, nombre, marca, precio_lista, precio_web, imagen
              FROM v_pw_catalogo_publico
             WHERE imagen IS NOT NULL
             ORDER BY vendidos DESC NULLS LAST
             FETCH FIRST 3 ROWS ONLY) LOOP
    DBMS_OUTPUT.PUT_LINE('       - [' || NVL(p.codigo, 's/cod') || '] '
      || p.nombre || ' (' || p.marca || ') '
      || p.precio_lista || ' -> ' || p.precio_web);
    DBMS_OUTPUT.PUT_LINE('         ' || p.imagen);
  END LOOP;
EXCEPTION
  WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE('[ERROR] ' || SQLERRM);
END;
/


-- Probar desde el navegador (es público, se abre y listo):
--   https://oracleapex.com/ords/josegalvez/paginaweb/catalogopublico?limite=5
--
-- Cambiar el descuento (tiene que coincidir con DESCUENTO_PORCENTAJE del front):
--   UPDATE pw_catalogo_config SET valor = '40' WHERE clave = 'DESCUENTO';
--   COMMIT;
