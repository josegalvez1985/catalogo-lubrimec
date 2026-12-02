# Lubrimec — Sitio Web

Sitio web e-commerce/catálogo de **LUBRIMEC**, lubricentro ubicado en San Lorenzo, Paraguay. Construido como Single Page Application (SPA) con React.

**Producción:** [https://www.lubrimec.shop](https://www.lubrimec.shop)

## Descripción

Sitio web multi-página con landing, información institucional, catálogo de productos con búsqueda y filtros, carrito, armador de pedidos mayoristas, cotizador de aceite y filtros, formulario de contacto y un asistente con chat. Por el momento el negocio solo vende: no hay servicios de taller (cambio de aceite, mantenimiento) y el sitio no los menciona. Consume datos remotos desde una API de Oracle APEX (ORDS) y usa un fallback local de rubros, marcas y viscosidades cuando la API no está disponible; los productos no tienen fallback (mostraría precios viejos): si no cargan, la página lo dice y ofrece "Reintentar" y WhatsApp. Los pedidos y consultas se envían por WhatsApp: no hay pago en línea ni usuarios.

## Tecnologías

- **Vite** + **React 18** + **TypeScript**
- **Tailwind CSS** + **shadcn/ui** (Radix UI primitives)
- **React Router v6** (navegación multi-página)
- **React Query** (server state, caché de 5 minutos)
- **Framer Motion** (animaciones)
- **Lucide Icons**
- **Oracle APEX / ORDS** de backend (scripts en `sql/`)

## Páginas y rutas

| Ruta | Página | Descripción |
|------|--------|-------------|
| `/` | **Inicio** | Landing con hero animado, accesos rápidos (viscosidades y pedido mayorista), productos, CTAs y mapa |
| `/nosotros` | **Nosotros** | Historia, misión/visión/valores, stats, equipo |
| `/catalogo` | **Catálogo** | Listado de productos con búsqueda y filtros (rubro, marca, viscosidad) |
| `/cotizador` | **Cotizador** | Formulario multi-paso para cotizar el aceite y los filtros de un vehículo (envía a WhatsApp) |
| `/mayorista` | **Pedido mayorista** | Armador de pedidos por volumen con imagen exportable |
| `/carrito` | **Carrito** | Pedido minorista armado desde el catálogo (envía a WhatsApp) |
| `/contacto` | **Contacto** | Formulario, métodos de contacto, mapa embed, horarios y FAQ |
| `*` | **404** | Página no encontrada |

El **asistente** no es una ruta: es un botón flotante ("Consultá") en todas las páginas (ver más abajo).

## Estructura principal

```
src/
├── App.tsx                      # Router + Layout (Navbar + Footer + Asistente compartidos, MotionConfig)
├── index.css                    # Tokens de color claro/oscuro (ver "Diseño y accesibilidad")
├── components/
│   ├── Navbar.tsx               # Navegación; en el celular, menú en panel lateral (Sheet) y WhatsApp en la cabecera
│   ├── Footer.tsx               # Footer compartido (horarios y contador de visitas)
│   ├── ArticleCard.tsx          # Card de producto en el catálogo (botón "Agregar" con aviso)
│   ├── FilterSidebar.tsx        # Filtros del catálogo (panel lateral / hoja en móvil)
│   ├── ProductModal.tsx         # Detalle de producto (Dialog): cantidad, viscosidad, copiar imagen
│   ├── QuotationModal.tsx       # Cotización (Dialog): pedir por WhatsApp, compartir / descargar / copiar imagen
│   ├── PedidoMayoristaModal.tsx # Documento del pedido mayorista (Dialog: descargar / copiar / WhatsApp)
│   ├── ThemeToggle.tsx          # Botón de tema claro/oscuro
│   ├── Asistente.tsx            # Botón flotante y chat del asistente
│   ├── Markdown.tsx             # Renderer de las respuestas del asistente
│   ├── SeoMeta.tsx              # Título y descripción por ruta al navegar
│   └── PwaInstallButton.tsx     # Botón de instalación (en desuso: ya no hay Service Worker)
├── pages/
│   ├── Home.tsx                 # Landing
│   ├── Nosotros.tsx             # Acerca de la empresa
│   ├── Catalogo.tsx             # Catálogo de productos (búsqueda + filtros)
│   ├── Cotizador.tsx            # Cotizador de aceite y filtros (multi-paso)
│   ├── Mayorista.tsx            # Armador de pedidos mayoristas
│   ├── Carrito.tsx              # Carrito minorista
│   ├── Contacto.tsx             # Contacto + FAQ
│   └── NotFound.tsx
├── hooks/
│   ├── useArticulos.tsx         # Fetch de productos (sin fallback) + conPrecioWeb y normalizarViscosidad
│   ├── useRubros.tsx            # Fetch de rubros (con fallback local)
│   ├── useMarcas.tsx            # Fetch de marcas (con fallback local)
│   ├── useViscosidades.tsx      # Fetch de viscosidades (con fallback local)
│   ├── useCart.tsx              # Carrito minorista (localStorage)
│   ├── useListaMayorista.tsx    # Pedido mayorista (localStorage)
│   ├── useVisitas.tsx           # Contador de visitas del footer
│   └── useTheme.tsx             # Tema claro/oscuro (persiste en localStorage)
├── lib/
│   ├── config.ts                # API_BASE, WHATSAPP_NUMBER, descuentos y ASISTENTE_HABILITADO
│   ├── asistente.ts             # Conversación del asistente, pedido al backend y guía del sitio
│   ├── seo.ts                   # Título y descripción de cada página (build + SeoMeta)
│   ├── salesRanking.ts          # Badges de "más vendidos" del catálogo
│   ├── productCanvas.ts         # Genera imagen para compartir productos
│   ├── quotationCanvas.ts       # Tipos/utilidades de la imagen de cotización
│   ├── pngExport.ts             # Captura de un nodo del DOM a PNG (pedido mayorista y cotización)
│   ├── imageCache.ts            # Caché en memoria de imágenes, solo para la pestaña abierta
│   └── utils.ts
└── data/
    ├── negocio.ts               # Dirección, horarios y preguntas frecuentes (páginas + asistente)
    ├── rubros.ts                # Fallback local de rubros
    ├── marcas.ts                # Fallback local de marcas
    ├── viscosidades.ts          # Fallback local de viscosidades
    └── products.ts              # Datos de ejemplo de productos

sql/                             # Scripts de Oracle (SQL Workshop > SQL Scripts)
├── visitas.sql                  # Contador de visitas
├── asistente-vistas.sql         # Vistas que lee el asistente
├── asistente.sql                # Paquete, tablas y endpoint del asistente
└── catalogo-publico.sql         # Endpoint catalogopublico y tabla PW_CATALOGO_CONFIG

scripts/                         # Node sin dependencias, se corre a mano desde la red del negocio
├── bajar-imagenes.mjs           # Baja fotos a public/img/ y genera public/catalogo.json
└── bajar-faltantes.mjs          # Corre el anterior en tandas de 50 hasta completar el catálogo

public/                          # Estáticos: Vite los copia a dist/ sin configuración
├── catalogo.json                # Foto del catálogo para herramientas externas (no se actualiza sola)
└── img/                         # Fotos de productos bajadas por el script (tanda temporal)

CLAUDE.md                        # Reglas del proyecto + coordinación del equipo de Claude Code
.claude/
├── agents/                      # Subagentes de Claude Code (versionados)
└── skills/                      # Procedimientos del proyecto (versionados)
```

### Datos del negocio

Dirección, horarios y preguntas frecuentes están en `src/data/negocio.ts`. Los usan Contacto, el Footer y el asistente: un cambio ahí se ve en todos lados con el próximo deploy.

La página `/servicios` se sacó mientras el negocio solo vende: la ruta redirige al catálogo para no romper enlaces viejos. Si vuelven los servicios, la página y sus datos están en el historial de git (commit `484686f`).

## Cómo ejecutar el proyecto

Instalar dependencias:

```sh
npm install
```

Iniciar el servidor de desarrollo:

```sh
npm run dev
```

Compilar para producción:

```sh
npm run build
```

Lanzar una vista previa del build:

```sh
npm run preview
```

Ejecutar tests:

```sh
npm run test
```

Lint:

```sh
npm run lint
```

## Configuración de la API

La base URL de la API se define en `src/lib/config.ts` con la constante `API_BASE`, que toma la variable de entorno `VITE_API_BASE`:

| Archivo | Cuándo | Valor |
|---------|--------|-------|
| `.env.development` | `npm run dev` | `/ords` (proxy de Vite a oracleapex.com, para evitar CORS) |
| `.env` | build de producción | `https://oracleapex.com/ords` |

Sin la variable, `config.ts` usa los mismos valores por defecto.

### Endpoints usados

Todos bajo `${API_BASE}/josegalvez/paginaweb/`:

- `GET rubros`, `GET marcas`, `GET viscosidades` — Filtros del catálogo.
- `GET articulossinimg?cod_empresa=24&es_activo=N` — Productos (paginado con `next.$ref`).
- `GET articulosimg/{id}` — Imagen binaria del producto.
- `GET cotizaModelos`, `cotizaMarcas`, `aceites`, `filtroaceite/{modelo}`, `filtroaire/{modelo}`, `filtrocombustible/{modelo}`, `filtrocaja/{modelo}`, `cotizacion/...` — Cotizador. Las listas se cargan con React Query siguiendo `next.$ref` (antes se leía solo la primera página); `cotizacion/...` es un `fetch` al pedir la cotización. "No lo necesito" en un filtro manda `0` como marca de ese filtro.
- `GET|POST visitas?cod_empresa=24` — Contador de visitas del footer, único y acumulado (`{"total"}`, arranca en 1865). El POST suma una visita y se hace una vez por sesión del navegador. Tabla y handlers en `sql/visitas.sql`.
- `POST asistente` — Asistente del sitio (body JSON como `text/plain`, sin preflight). Ver [Asistente](#asistente-botón-flotante-todas-las-páginas).
- `GET catalogopublico?limite=N&rubro=&marca=&publicables=1` — Catálogo completo en una sola respuesta, sin paginar y en orden al azar. Lo llama solo `scripts/bajar-imagenes.mjs`: el sitio no lo usa y las herramientas externas no pueden leerlo (ORDS responde 403 a clientes remotos). Ver [Catálogo para herramientas externas](#catálogo-para-herramientas-externas).

## Funcionalidades destacadas

### Catálogo (`/catalogo`)
- Búsqueda con debounce (300ms) por descripción, marca, rubro y viscosidad. La viscosidad se normaliza (`normalizarViscosidad`: "20W50", "20w-50" y "20 w 50" son lo mismo) y se compara exacta, para que "5W40" no traiga 15W40.
- Filtros cruzados: al seleccionar un rubro, sólo se muestran las marcas y viscosidades aplicables; ídem para viscosidad y marca.
- Fila de chips de viscosidad deslizable arriba de la grilla; en escritorio, el botón "Filtros" muestra u oculta el panel lateral; en el celular, abre los filtros y la grilla tiene 2 columnas.
- Paginación local con 16 artículos por carga ("Cargar más").
- Chips de filtros activos (se toca el chip entero para quitarlo) y "Limpiar todo".
- Cada tarjeta tiene el botón **"Agregar"** (44px, a todo el ancho) que avisa "Agregado al carrito" con la acción "Ver carrito" y, si ya está, muestra "En el carrito (n)". El nombre abre el detalle (no hay elementos interactivos anidados).
- Detalle de producto en un `Dialog` (foco atrapado, Escape), con navegación por teclado, swipe móvil, selector de cantidad, viscosidad y "Copiar imagen del producto" (PNG con marca, precio y stock; solo en el detalle).
- Si los productos no cargan: "No pudimos cargar los productos" con **Reintentar** y "Consultá por WhatsApp", nunca "sin resultados".
- Badges de "más vendidos" (`src/lib/salesRanking.ts`).
- **Descuento fijo del 40%** sobre el precio de lista (`DESCUENTO_PORCENTAJE` en `src/lib/config.ts`): se muestran los dos precios. `conPrecioWeb` (`useArticulos.tsx`) es el único cálculo; lo usan catálogo y carrito.
- Sincronización de filtros con URL (`?q=&rubro=&marca=&viscosidad=`). `viscosidad` acepta el id o el texto (`/catalogo?viscosidad=20W50`, como los accesos rápidos de Inicio).

### Carrito (`/carrito`)
- Se arma desde el catálogo ("Agregar"); no deja pasar del stock disponible.
- Se guarda en `localStorage` (`lubrimec_cart`) y se envía por WhatsApp ("Hacer pedido por WhatsApp").
- En el celular, barra fija abajo con el total y "Hacer pedido" (el Layout deja espacio y el botón del asistente sube solo si hay productos).
- Quitar o vaciar no pide confirmación: el aviso trae **Deshacer** (al quitar, se reinserta solo ese producto en su lugar).
- Muestra el ahorro total por el descuento web.
- Cada ítem guarda el precio de lista (`precioLista`). Al abrir el carrito se compara con el catálogo actual; si cambió, se actualiza y avisa "Actualizamos el precio de N productos".

### Cotizador (`/cotizador`)
- 9 pasos, los mismos de la barra de progreso: Modelo → Tipo → Viscosidad → Existencia → Marca → Cantidad → Productos → Filtros → Cotizar. En el celular, al completar un paso baja solo al siguiente.
- Buscador de modelo accesible (combobox): flechas, Enter y Escape.
- Selector de **existencia**: "Con Stock" filtra por disponibilidad; "Todos" muestra todo sin controlar stock.
- Cada aceite muestra precio de lista, precio web y stock. Cantidad en litros o galones: si todos los aceites de la marca se venden en la misma unidad, se muestra solo esa (con la equivalencia); si no, las dos. El cálculo no cambia.
- Filtros: tocar la marca elegida la saca; "No lo necesito" lo excluye. Al cambiar de modelo se limpian los filtros del anterior.
- **Descuento fijo del 40%** (no editable), compartido con el catálogo.
- Las listas se cargan con React Query; si una falla se ve **Reintentar** y "Consultá por WhatsApp" (no "sin resultados").
- Lo elegido se guarda en `sessionStorage` (`lubrimec_cotizador`, sin precios): salir y volver en la misma pestaña no lo pierde.
- Consulta los precios y el descuento aplicado a la API de Oracle APEX.
- Modal de cotización (`Dialog`) con:
  - **"Pedí estos productos por WhatsApp"**: mensaje con vehículo, aceites, filtros y total (con varios aceites, cada opción con su total para elegir una).
  - **Compartir imagen** con Web Share (`navigator.share` con el archivo); si el navegador no lo permite, descarga.
  - **Descargar** PNG en máxima resolución (`pixelRatio` dinámico para no exceder los límites de canvas del navegador, vía `pngExport.ts`).
  - **Copiar** al portapapeles con ancho acotado (~1080px) para que WhatsApp no recomprima tan agresivamente el texto al pegar.

### Pedido mayorista (`/mayorista`)
- Armador de pedidos pensado para quien compra por volumen: lista densa de filas (foto, precio, stock) en vez de tarjetas, para elegir muchos productos rápido.
- Un toque en la fila agrega el producto; la cantidad se **escribe** en el campo del stepper (pedir 24 unidades no requiere 24 clics).
- Panel "Mi pedido" fijo a la derecha en escritorio; en móvil es una barra inferior que abre una hoja (`Sheet`) con el mismo panel. Steppers, chips de rubro y botones de 44px.
- Si los productos no cargan, el error trae **Reintentar**.
- Pedir más que el stock actual está permitido (se avisa en la fila): el stock es una referencia, el pedido se confirma por WhatsApp.
- El pedido se guarda en `localStorage` (`lubrimec_lista_mayorista`), separado del carrito minorista para que vaciar uno no borre el otro.
- "Ver mi pedido" abre un `Dialog` (pantalla completa en el celular) con el documento del pedido (tipo remito, con número y fecha) y tres salidas: **Descargar** PNG, **Copiar** al portapapeles y **Enviar** por WhatsApp.
- Descuento en `DESCUENTO_MAYORISTA` (`src/lib/config.ts`). Hoy es 40%, igual que el minorista, pero se declara aparte para poder moverlo sin tocar el catálogo.
- Entradas al armador: menú principal y footer, más un enlace en el banner de descuento del catálogo.

### Contacto (`/contacto`)
- Formulario validado que abre WhatsApp con el mensaje formateado (sin backend). El teléfono es opcional ("Solo si querés que te llamemos").
- Mapa de Google Maps embebido.
- Horarios y sección de FAQ con acordeón animado (datos de `src/data/negocio.ts`).

### Asistente (botón flotante, todas las páginas)

Chat para clientes: productos, precios, stock, filtros por vehículo, horarios y cómo usar el sitio. Se abre con el botón "Consultá" (ícono + texto, se puede arrastrar; en el celular sube en `/mayorista` y en `/carrito` con productos para no tapar la barra de abajo). En escritorio es una tarjeta abajo a la derecha que sigue abierta al navegar; en el celular, una hoja. Los enlaces de las respuestas (por ejemplo "ver en el catálogo") abren la página dentro del sitio.

**Cómo funciona**

```
Sitio (React)                      Oracle (ORDS + PL/SQL)                  API de Claude
POST paginaweb/asistente ───────►  PKG_PW_IA.preguntar
{pregunta, historial, pantalla,    límites del día + arma las
 dispositivo, descuento, guia}     instrucciones ─────────────────────►  messages (Haiku)
                                                    ◄── pide una búsqueda
                                   SELECT fijo sobre V_PW_IA_* ───────►  (hasta 5 vueltas)
                                                    ◄── texto final
◄──────────────────────────────    {respuesta, usadas_hoy, limite}
                                   registra todo en PW_IA_CONSULTAS
```

- **La clave de la API nunca llega al navegador**: vive en `PW_IA_CONFIG` y la usa Oracle con `APEX_WEB_SERVICE`.
- **La IA no ve tablas ni escribe SQL.** Solo tiene cuatro búsquedas fijas que devuelven registros del catálogo público (lo mismo que ya muestra el sitio):

  | Búsqueda | Devuelve |
  |----------|----------|
  | `buscar_productos` | Productos por texto, rubro, marca, viscosidad o stock: precio de lista, precio web y stock |
  | `ver_categorias` | Rubros, marcas y viscosidades, con cuántos productos hay |
  | `buscar_vehiculo` | Los modelos que conoce el cotizador |
  | `repuestos_para_vehiculo` | Los filtros compatibles con un modelo, con precio y stock |

  Leen de las vistas `V_PW_IA_*` (`sql/asistente-vistas.sql`), armadas con el mismo SQL de los endpoints del catálogo y del cotizador. Los errores de Oracle no se le pasan a la IA.
- **Lo que sabe del negocio** sale de `armarGuia()` (`src/lib/asistente.ts`), con los datos de `src/data/negocio.ts`: un cambio de horario o precio llega con el deploy, sin tocar Oracle.
- **No hay usuarios**: cada dispositivo (navegador) lleva un id anónimo en `localStorage` (`lubrimec_dispositivo`) y tiene **30 preguntas por día**. Además hay un tope total por día (100) que frena el gasto. Las que fallan no cuentan.
- La conversación vive solo en memoria: recargar la página la borra.
- Cada pregunta queda en `PW_IA_CONSULTAS`: dispositivo, IP, página, pregunta, respuesta, búsquedas y tokens.

**Ponerlo en marcha**

1. SQL Workshop → SQL Scripts → `sql/asistente-vistas.sql`. Al final muestra cuántas filas tiene cada vista.
2. SQL Scripts → `sql/asistente.sql` (idempotente).
3. SQL Commands → cargar la clave y probar (la clave nunca va en un archivo del repo):
   ```sql
   BEGIN PKG_PW_IA.fijar_clave('sk-ant-...'); END;
   BEGIN PKG_PW_IA.probar; END;
   ```
4. Probar las búsquedas sin gastar tokens:
   ```sql
   BEGIN PKG_PW_IA.probar_herramienta('buscar_productos', '{"texto":"20w50"}'); END;
   BEGIN PKG_PW_IA.probar_herramienta('buscar_vehiculo', '{"texto":"hilux"}'); END;
   ```
5. `ASISTENTE_HABILITADO` (`src/lib/config.ts`) está en `true`: el botón sale en producción. Para esconderlo, `false` y push.

**Configuración** (`PW_IA_CONFIG`, se cambia con `UPDATE` y `COMMIT`, sin volver a correr el script): `MODELO` (`claude-haiku-5-5`), `ESFUERZO` (`low` / `medium` / `high`), `LIMITE_DISPOSITIVO` (30), `LIMITE_TOTAL` (100).

**Costo por mes** (la cuenta de la API, US$ 5/mes, es compartida con ethos):

```sql
SELECT TRUNC(fecha, 'MM') mes, COUNT(*) preguntas,
       ROUND((SUM(tokens_entrada) * 0.10 + SUM(tokens_cache_leidos) * 0.01
            + SUM(tokens_cache_escritos) * 0.125 + SUM(tokens_salida) * 0.50) / 1e6, 2) dolares
  FROM pw_ia_consultas GROUP BY TRUNC(fecha, 'MM') ORDER BY 1;
```

Si se cambia un endpoint de `rubros` o `viscosidades`, o el SQL de productos o filtros, se vuelve a correr `sql/asistente-vistas.sql`.

### Catálogo para herramientas externas

Las herramientas externas (artifacts de Claude, Canva) no pueden leer ORDS: desde afuera, `paginaweb` responde **403** de forma intermitente. Verificado el 01/12/2026: Canva falló 5 de 5 veces al importar imágenes y un sandbox externo también. El mismo pedido dio 200 y después 403 (probablemente rate limiting del tenant compartido). Desde la red del negocio responde 200.

Por eso el catálogo se publica como archivos estáticos del propio dominio. Las herramientas leen **solo** estas URLs, nunca ORDS:

- `https://www.lubrimec.shop/catalogo.json`
- `https://www.lubrimec.shop/img/{archivo}`

**Flujo**

```
Oracle (ORDS)                      Red del negocio                     Dominio (tras el deploy)      Herramienta externa
GET paginaweb/catalogopublico ───► scripts/bajar-imagenes.mjs
                                     escribe public/catalogo.json ───► /catalogo.json ───────────────► lee el catálogo
                                     baja fotos a public/img/ ───────► /img/{id}.{ext} ──────────────► usa las fotos
```

Oracle es solo la fuente: el script la consulta desde la red del negocio y guarda el resultado en `public/`. Nadie de afuera llama al endpoint.

**Qué trae `catalogo.json`**

| Campo | Qué es |
|-------|--------|
| `productos[]` | Solo productos con existencia confirmada. Cada objeto contiene `id`, `codigo`, `nombre`, `marca`, `rubro`, `viscosidad`, `precio_lista`, `precio_web`, `stock`, `imagen`, `ficha` e `imagen_publicable` |
| `productos[].stock` | Unidades en existencia, para la placa de la publicación. `null` si el endpoint confirmó la existencia sin dar el número |
| `productos[].imagen` | Foto propia en el dominio si está descargada; de lo contrario, URL de ORDS (puede no ser accesible desde afuera) |
| `productos[].imagen_publicable` | Foto propia pública si está descargada; si no, el logo de respaldo |
| `descuento`, `moneda`, `generado`, `sitio`, `total` | Raíz del endpoint. `descuento` sale de `PW_CATALOGO_CONFIG` |
| `marca_negocio` | Nombre, logo (`/lubrimec-logo.png`), logo cuadrado (`/icon-512.png`) y sitio |
| `actualizado`, `nota` | Fecha de generación (ISO) y las reglas de publicación |

`total` cuenta los productos disponibles incluidos en el archivo; `total_catalogo` informa el total que devolvió el endpoint antes del filtro de disponibilidad. `--catalogo 2000` incluye el catálogo completo (el endpoint limita a 2000).

**Instrucciones para el artefacto diario**

- Leer `https://www.lubrimec.shop/catalogo.json` con una consulta sin caché y usar `actualizado` para comprobar la frescura. No consultar ORDS.
- Todos los productos del arreglo ya tienen existencia confirmada. Para la imagen usar `imagen_publicable`; si apunta al logo, el catálogo todavía no tiene una foto propia descargada para ese artículo.
- Excluir los IDs del historial antes de asignar productos a los slots de 17:00 y 20:00. No repetir IDs; si no quedan candidatos válidos, dejar los slots vacíos e informar que no hay productos nuevos.

**Cómo se regenera: qué correr según qué cambió**

Todo esto se corre **desde la red del negocio** (ORDS responde 403, o nada, a clientes remotos) y desde la raíz del repo. Node, sin dependencias.

| Qué cambió en Oracle | Comando | Baja fotos |
|---|---|---|
| **Precio, nombre, stock**, o entró/salió un producto | `node scripts/bajar-imagenes.mjs --catalogo 2000` | No |
| **Hay artículos nuevos sin foto** local | `node scripts/bajar-faltantes.mjs` | Sí, las que falten |
| **Cambió la foto** de un producto | `node scripts/bajar-imagenes.mjs 197 1024 --catalogo 2000` | Solo esos ids |
| **Refrescar todas** las fotos | `node scripts/bajar-faltantes.mjs --todas` | Las 400+ |

El caso frecuente es el primero y es el más barato: **precio y nombre no requieren bajar ninguna foto**, solo regenerar el JSON.

Opciones de `bajar-imagenes.mjs`:

| Opción | Qué hace |
|--------|----------|
| `ids...` | Baja esas fotos a `public/img/{id}.{ext}` (la extensión sale del Content-Type). Tope de 50 por tanda; avisa si una pasa 300 KB. Sobrescribe, y si la foto cambió de formato borra la versión vieja |
| `--azar N` | Baja N fotos de productos al azar |
| `--catalogo N` | Escribe `public/catalogo.json` con hasta N productos (el endpoint topea en 2000) |
| `--reset` | Vacía `public/img/` antes de bajar. **No usarlo**: ver el aviso de abajo |

Opciones de `bajar-faltantes.mjs` (parte en tandas de 50, reanudable: si se corta, volver a correrlo sigue donde quedó):

| Opción | Qué hace |
|--------|----------|
| *(sin opciones)* | Baja solo las fotos que faltan y regenera `catalogo.json` al final |
| `--tandas N` | Hace N tandas y para, para probar sin bajar cientos |
| `--todas` | No saltea las que ya están: refresca una foto que cambió en Oracle |

Después de correr cualquiera: revisar la consola, `git status`, `git ls-files public/img` (**tiene que listar los archivos**: si sale vacío los binarios no entraron y las URLs van a dar 404), commit y push a `main` (eso publica en producción). Al terminar el deploy, comprobar que `https://www.lubrimec.shop/catalogo.json` tenga `actualizado` de hoy y que una foto responda 200.

Verificar que el stock llegó al archivo, porque la placa de la publicación lo muestra:

```sh
node -e "const c=require('./public/catalogo.json');console.log('con stock:',c.productos.filter(p=>typeof p.stock==='number').length,'de',c.productos.length)"
```

**Atención: `catalogo.json` es una foto, no un espejo.** No se actualiza solo. Si cambia un precio, entra o sale un producto o un stock llega a cero, el archivo sigue igual hasta volver a correr el script y pushear. Regenerarlo **antes de cada tanda de publicaciones**. Caso real: el id 334 tenía stock 0 y estaba por programarse una publicación.

**`public/img/` es acumulativo: nunca correr `--reset`.** Una publicación ya programada apunta a `https://www.lubrimec.shop/img/{id}.{ext}`; si esa foto se borra, la publicación queda sin imagen. Las fotos se agregan, no se reemplazan en tanda.

**Las fotos pesan en git para siempre.** Medido sobre una tanda real: promedio 337 KB, máximo 2,5 MB, 15 de 50 pasan los 300 KB. Las 425 son ~140 MB de repo. Subir la misma foto dos veces guarda las dos versiones y no se deshace sin reescribir el historial: por eso `--todas` se usa con criterio y no por rutina.

El script detecta las fotos que ya existen en `public/img/`, aunque no se vuelvan a pasar como argumentos. Si no hay foto propia local, `imagen_publicable` apunta al logo de respaldo.

**Descuento duplicado.** El 40% está en dos lugares: `DESCUENTO_PORCENTAJE` en `src/lib/config.ts` (lo que ve el cliente) y `PW_CATALOGO_CONFIG` (clave `DESCUENTO`, en Oracle; la vista la lee para `precio_web` y `descuento`). Si se desincronizan, las publicaciones muestran un precio distinto al del sitio. Para cambiarlo, cambiar los dos y correr en SQL Commands:

```sql
UPDATE pw_catalogo_config SET valor = '40' WHERE clave = 'DESCUENTO';
COMMIT;
```

El endpoint lee el valor en cada llamada, pero el archivo es una foto: después hay que regenerar `catalogo.json`.

**Puesta en marcha (Oracle)**

1. `sql/asistente-vistas.sql` tiene que estar corrido: el script usa `V_PW_IA_RUBROS` y `V_PW_IA_VISCOSIDADES`.
2. SQL Scripts → `sql/catalogo-publico.sql`. Es idempotente: si `PW_CATALOGO_CONFIG` ya existe, no la toca.

### Diseño y accesibilidad
- **Tokens de color** en `src/index.css` (claro y oscuro) y `tailwind.config.ts`, con contraste AA (≥ 4,5:1):

  | Token | Uso |
  |-------|-----|
  | `bg-primary text-primary-foreground` | Botones ámbar: texto oscuro (el blanco daba 3:1) |
  | `text-primary-text` | Ámbar como texto: precios, enlaces, ítem activo |
  | `bg-whatsapp text-whatsapp-foreground` | Todo botón de WhatsApp |
  | `success` / `warning` / `promo` (+ `-foreground`) | Stock, avisos y descuentos o badges |

  Nada de colores sueltos (`green-500`, `amber-600`, `#fff`…): rompen el modo oscuro o el contraste.
- Objetivos táctiles de **44px** o más (`size-11` / `min-h-11`) y foco visible `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`.
- Modales y paneles con `Dialog` / `Sheet` de shadcn (foco atrapado y Escape), no hechos a mano.
- **Menos movimiento**: `<MotionConfig reducedMotion="user">` (App.tsx) y `@media (prefers-reduced-motion: reduce)` en `index.css` apagan animaciones y scroll suave si el sistema lo pide.
- En el celular, `backdrop-blur` y `hover:scale` solo desde `md:` (rendimiento en gama baja).

### Datos y caché
- **React Query** con caché de 5 minutos (`staleTime`) y 10 en memoria (`gcTime`), sin recargar al volver a la pestaña: un producto nuevo cargado en APEX aparece a los ~5 minutos o al recargar.
- Las imágenes de productos se guardan en memoria solo mientras la pestaña está abierta (`src/lib/imageCache.ts`).
- **No hay Service Worker.** `public/sw.js` es un "kill switch" que se auto-desinstala y borra cualquier caché de PWA antigua en dispositivos que ya la tenían instalada; `src/main.tsx` también desregistra Service Workers previos y limpia `caches` al cargar.
- En `localStorage` se guardan: el tema (`lubrimec-theme`), el carrito (`lubrimec_cart`), el pedido mayorista (`lubrimec_lista_mayorista` y `lubrimec_mayorista_cliente`) el id del dispositivo para el asistente (`lubrimec_dispositivo`) y dónde se dejó el botón del asistente (`lubrimec_asistente_boton`). En `sessionStorage`, si la visita ya se contó y lo elegido en el Cotizador (`lubrimec_cotizador`: solo ids, cantidades y unidad, nunca precios), para que no se pierda al salir y volver en la misma pestaña.

## Despliegue

El sitio se despliega automáticamente en GitHub Pages mediante GitHub Actions (`.github/workflows/deploy.yml`) en cada push a `main`, con el dominio propio **www.lubrimec.shop** (`public/CNAME`).

Se sirve en la raíz del dominio: `base: '/'` en `vite.config.ts` y `BrowserRouter` sin `basename`. Si algún día se sirve en un subdirectorio, hay que cambiar los dos y `pathSegmentsToKeep` en `public/404.html`.

Los scripts de `sql/` no se despliegan solos: se corren a mano en APEX.

`public/catalogo.json` y `public/img/` también son estáticos: Vite los copia a `dist/` sin configuración y el deploy los publica en `/catalogo.json` y `/img/`. El build **no** los regenera ni baja las fotos: `scripts/bajar-imagenes.mjs` se corre a mano (ver [Catálogo para herramientas externas](#catálogo-para-herramientas-externas)). Automatizarlo en GitHub Actions sería un error: el runner es un cliente remoto que probablemente reciba el 403 de ORDS, y un build que falla bloquea el deploy del sitio entero.

### Routing en GitHub Pages (404 SPA)

GitHub Pages no conoce las rutas de React Router, por lo que al recargar o entrar directo a una sub-ruta (p. ej. `/cotizador`) devolvería 404. Para resolverlo:

- `public/404.html` guarda la ruta solicitada en un query y redirige al `index.html`.
- Un script en el `<head>` de `index.html` decodifica ese query y restaura la URL real antes de que arranque React Router.

Para las rutas conocidas eso no alcanza para Google: `404.html` responde HTTP 404 y la página no se indexa. Por eso el build genera además `dist/catalogo.html`, `dist/cotizador.html`, etc. (plugin `seoPages` en `vite.config.ts`), copias de `index.html` con el título, la descripción y el canonical de cada página. GitHub Pages sirve `/catalogo` desde `catalogo.html` con 200. Los textos de cada página están en `src/lib/seo.ts`; `<SeoMeta />` los actualiza al navegar dentro de la SPA. Una ruta nueva se agrega ahí y en `public/sitemap.xml`.

## Trabajar con Claude Code

El repositorio trae un equipo de **agentes** y **skills** de Claude Code adaptados a este proyecto. Las reglas del proyecto y la coordinación del equipo están en `CLAUDE.md`; si un agente o skill no coincide con `CLAUDE.md`, manda `CLAUDE.md`.

La sesión principal hace de coordinadora: decide qué agentes intervienen, les pasa el contexto e integra los resultados. Las tareas chicas las resuelve sola. También se puede pedir un agente por nombre ("usá el agente `code-reviewer`") o un skill con `/nombre`. Los agentes y skills nuevos o cambiados se cargan al reiniciar la sesión (o en `/agents`).

**Agentes** (`.claude/agents/`)

| Agente | Modelo | Modo | Para qué |
|---|---|---|---|
| `ux-ui-designer` | opus | solo lectura | Auditoría y propuesta UX/UI antes de programar |
| `frontend-developer` | sonnet | edita | Páginas, componentes, hooks y estilos |
| `backend-developer` | sonnet | edita `sql/` | Scripts PL/SQL y handlers ORDS idempotentes |
| `database-architect` | opus | solo lectura | Tablas, vistas, índices y consultas en Oracle |
| `api-specialist` | sonnet | edita docs y tipos | Contratos de `paginaweb` y su consumo en los hooks |
| `qa-engineer` | sonnet | edita tests | Reproducir errores, verificar, correr y escribir tests |
| `security-engineer` | opus | solo lectura | CORS, exposición de datos, clave y abuso del asistente |
| `devops-engineer` | sonnet | edita config | Build, workflow de GitHub Pages, dominio, rutas y SEO |
| `code-reviewer` | opus | solo lectura | Revisión independiente antes de commitear |
| `technical-writer` | haiku | edita docs | README y documentación para desarrolladores |
| `content-writer` | sonnet | edita textos | Textos para clientes, SEO, FAQ y guía del asistente |

**Skills** (`.claude/skills/`)

| Skill | Cuándo |
|---|---|
| `pagina-react` | Crear o modificar una página, componente o hook |
| `plsql-ords` | Escribir o cambiar un script de `sql/` o un endpoint ORDS |
| `analisis-requisitos` | Convertir un pedido en requisitos y tareas antes de implementar |
| `depuracion-sistematica` | Investigar un error (tabla de fallas conocidas del proyecto) |
| `registrar-decision` | Dejar por escrito una decisión o regla nueva en `CLAUDE.md` |
| `preparar-publicacion` | Antes de un push a `main` (que publica en producción) |
| `validar-cambios` | Al terminar un cambio: qué correr, qué no se puede verificar y cómo reportarlo |
| `seguridad-app` | Checklist de seguridad del sitio (ORDS público, asistente y su clave, front, secretos) |
| `documentar-cambios` | Dónde y cómo documentar un cambio ya verificado |

Reglas que el equipo respeta: valida con `tsc`, `eslint` sobre los archivos tocados y `npm run test`; los scripts de `sql/` los corre el usuario en APEX, nunca Claude; sin commit ni push sin pedido explícito (un push a `main` publica).

## Notas adicionales

- El layout (Navbar + Footer + Asistente) es compartido por todas las rutas y se define en `App.tsx`.
- `ScrollToTop` resetea el scroll al cambiar de ruta.
- El número de WhatsApp, la API base y los descuentos están centralizados en `src/lib/config.ts`.

---

© 2026 Lubrimec — San Lorenzo, Paraguay
