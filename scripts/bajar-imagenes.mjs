// Baja imágenes de productos desde ORDS y las deja en public/img/, para que
// queden publicadas en https://www.lubrimec.shop/img/{id}.{ext} con el
// próximo deploy.
//
// OJO: `public/catalogo.json` es una FOTO del catálogo, no un espejo en vivo.
// No se actualiza solo: si cambia un precio, entra un producto o un stock
// llega a cero, el archivo sigue igual hasta volver a correr este script y
// pushear. Regenerarlo ANTES de cada tanda de publicaciones, para no
// anunciar un precio viejo ni un producto agotado.
//
// DE DÓNDE LEE CADA UNO (no confundir):
//
//   catalogopublico (ORDS)  ->  este script  ->  public/catalogo.json
//     ->  deploy  ->  https://www.lubrimec.shop/catalogo.json  ->  artifact
//
//   El artifact y cualquier herramienta externa leen SOLO la URL del dominio
//   propio. El endpoint de Oracle es la fuente interna que alimenta el
//   archivo cuando se corre este script desde la red del negocio; no lo
//   consume nadie de afuera (no puede: responde 403 a clientes remotos).
//
// INSTRUCCIONES PARA EL ARTIFACT:
//   Usar productos con disponible=true, publicable=true e imagen_local=true;
//   excluir los ids del historial y usar imagen_publicable como foto. Si
//   imagen_local=false, imagen_publicable es el logo de respaldo, no una foto
//   del producto: no publicarlo. Si no quedan candidatos, dejar los slots
//   vacíos. Con --catalogo 2000 el archivo incluye todos los disponibles
//   (hasta el tope del endpoint), pero publicable solo los que tienen una
//   foto propia ya subida.
//
// POR QUÉ EXISTE: las URLs de ORDS (paginaweb/articulosimg/{id}) no las puede
// descargar un cliente remoto — Canva falló 5 de 5 veces, y un sandbox
// externo da 403. Desde la red del usuario sí funcionan (verificado:
// HTTP 200, image/png). Así que la descarga se hace acá y las imágenes se
// sirven después desde el dominio propio, que cualquier herramienta lee.
//
// USO:
//   node scripts/bajar-imagenes.mjs 197 334 176 216 192
//   node scripts/bajar-imagenes.mjs --azar 5        (5 productos al azar)
//   node scripts/bajar-imagenes.mjs --azar 5 --reset  (vacía public/img antes)
//   node scripts/bajar-imagenes.mjs --catalogo 40   (además, public/catalogo.json
//                                                    con 40 productos al azar)
//
// --catalogo N guarda los productos disponibles en public/catalogo.json, para
// que quede en https://www.lubrimec.shop/catalogo.json. Mismo motivo que las
// imágenes: un artifact o cualquier herramienta remota no puede leer ORDS,
// pero sí el dominio propio. `imagen_local` y `publicable` reflejan si la foto
// del producto está subida; `imagen_publicable` usa el logo como respaldo,
// pero el artifact no debe tratarlo como foto del producto.
//
// Las imágenes de public/img/ son TEMPORALES: son la tanda de la campaña que
// se está armando, no un espejo del catálogo (hay 500+ productos con foto).
// El sitio sigue mostrando las imágenes desde ORDS: este script no cambia
// nada del front.

import { writeFile, mkdir, readdir, unlink } from "node:fs/promises";
import { join } from "node:path";

// La base de la API y el dominio, como en src/lib/config.ts y
// src/lib/seo.ts. No se repiten valores del negocio: solo estas dos URLs,
// que son las mismas que usa el sitio.
const API_BASE = "https://oracleapex.com/ords";
const SITIO = "https://www.lubrimec.shop";
const DIR = "public/img";

// Topes para que la carpeta no crezca sin control ni se publiquen archivos
// enormes.
const MAX_IMAGENES = 50;
const AVISO_KB = 300;

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const EXT_POR_TIPO = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

const args = process.argv.slice(2);
const reset = args.includes("--reset");

/** Ids pedidos a mano, o los que devuelva el catálogo con --azar N. */
async function resolverIds() {
  const iAzar = args.indexOf("--azar");
  if (iAzar !== -1) {
    const n = Number(args[iAzar + 1]);
    if (!Number.isInteger(n) || n < 1) {
      throw new Error("--azar necesita un número entero, por ejemplo: --azar 5");
    }
    const url = `${API_BASE}/josegalvez/paginaweb/catalogopublico?publicables=1&limite=${n}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": UA },
    });
    if (!res.ok) throw new Error(`El catálogo respondió ${res.status}`);
    const data = await res.json();
    // El endpoint ya filtró por existencia y foto; esto es una red de
    // seguridad por si se corre contra una versión vieja del endpoint.
    const conFoto = (data.productos ?? []).filter((p) => p.imagen);
    if (conFoto.length === 0) throw new Error("Ningún producto de la tanda tiene foto.");
    return conFoto.map((p) => ({ id: p.id, nombre: p.nombre }));
  }

  // Los números que son el valor de una opción (--catalogo 40) no son ids.
  const valoresDeOpcion = new Set();
  for (const op of ["--catalogo", "--azar"]) {
    const i = args.indexOf(op);
    if (i !== -1 && args[i + 1] !== undefined) valoresDeOpcion.add(i + 1);
  }
  const ids = args
    .filter((a, i) => /^\d+$/.test(a) && !valoresDeOpcion.has(i))
    .map(Number);
  // --catalogo solo: generar el JSON sin bajar ninguna imagen es válido.
  if (ids.length === 0 && args.includes("--catalogo")) return [];
  if (ids.length === 0) {
    throw new Error(
      "Pasá los ids de los productos, o --azar N.\n" +
        "  node scripts/bajar-imagenes.mjs 197 334\n" +
        "  node scripts/bajar-imagenes.mjs --azar 5"
    );
  }
  return ids.map((id) => ({ id, nombre: null }));
}

/**
 * Las imágenes que YA están en public/img/, como mapa id -> archivo.
 * Se lee la carpeta en vez de usar solo las de esta corrida: si no, generar
 * el catálogo sin volver a bajar nada dejaría todo en publicable: false
 * aunque las fotos existan.
 */
async function imagenesEnDisco() {
  const mapa = new Map();
  let archivos = [];
  try {
    archivos = await readdir(DIR);
  } catch {
    return mapa;
  }
  for (const f of archivos) {
    const m = f.match(/^(\d+)\.(png|jpe?g|webp|gif)$/i);
    if (m) mapa.set(Number(m[1]), f);
  }
  return mapa;
}

async function vaciarCarpeta() {
  let archivos = [];
  try {
    archivos = await readdir(DIR);
  } catch {
    return; // todavía no existe
  }
  for (const f of archivos) {
    if (f === "manifest.json" || /\.(png|jpe?g|webp|gif)$/i.test(f)) {
      await unlink(join(DIR, f));
    }
  }
  console.log(`Carpeta ${DIR} vaciada.`);
}

async function bajarUna({ id, nombre }) {
  const res = await fetch(`${API_BASE}/josegalvez/paginaweb/articulosimg/${id}`, {
    headers: { Accept: "image/*", "User-Agent": UA },
  });

  if (!res.ok) {
    return { id, ok: false, motivo: `HTTP ${res.status}` };
  }

  // El tipo lo decide la respuesta, no el nombre del archivo: así no se
  // guarda un .jpg que en realidad es otra cosa.
  const tipo = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const ext = EXT_POR_TIPO[tipo];
  if (!ext) {
    return { id, ok: false, motivo: `no es una imagen (${tipo || "sin tipo"})` };
  }

  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length === 0) {
    return { id, ok: false, motivo: "respuesta vacía" };
  }

  const archivo = `${id}.${ext}`;
  await writeFile(join(DIR, archivo), bytes);

  const kb = Math.round(bytes.length / 1024);
  return {
    id,
    ok: true,
    nombre,
    archivo,
    kb,
    url: `${SITIO}/img/${archivo}`,
    pesada: kb > AVISO_KB,
  };
}

/**
 * Existencia por id, desde el endpoint `articulossinimg` (el mismo que usa el
 * catálogo del sitio, que sí devuelve `stock`). Se cruza acá en vez de
 * esperar que el endpoint `catalogopublico` lo traiga: así la existencia llega
 * al JSON sin depender de volver a correr el script SQL en Oracle.
 * Sigue la paginación `next.$ref` como useArticulos.tsx.
 */
async function stockPorId() {
  const mapa = new Map();
  const params = new URLSearchParams({ cod_empresa: "24", es_activo: "N" });
  let url = `${API_BASE}/josegalvez/paginaweb/articulossinimg?${params}`;
  while (url) {
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": UA },
      redirect: "follow",
    });
    if (!res.ok) throw new Error(`articulossinimg respondió ${res.status}`);
    const data = await res.json();
    for (const it of data.items ?? []) {
      mapa.set(Number(it.id_articulo), Number(it.stock ?? 0));
    }
    url = data.next?.$ref ?? null;
  }
  return mapa;
}

/**
 * Guarda el catálogo en public/catalogo.json. `bajadas` es el mapa
 * id -> archivo de las imágenes que quedaron en public/img/, para apuntar
 * la URL de imagen al dominio propio cuando el archivo existe.
 */
async function guardarCatalogo(n, bajadas) {
  // Traer el catálogo completo para incluir todos los productos disponibles.
  // La herramienta externa decide cuáles ya publicó y publicable indica si
  // además hay una foto propia accesible desde el dominio.
  const url = `${API_BASE}/josegalvez/paginaweb/catalogopublico?limite=${n}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": UA },
  });
  if (!res.ok) throw new Error(`El catálogo respondió ${res.status}`);
  const data = await res.json();

  // El catálogo viene al azar, así que puede no traer los productos cuyas
  // imágenes se acaban de bajar. Se los agrega: son los que la herramienta
  // externa va a poder ilustrar.
  const recibidos = new Set((data.productos ?? []).map((p) => p.id));
  const faltantes = [...bajadas.keys()].filter((id) => !recibidos.has(id));
  if (faltantes.length > 0) {
    const res2 = await fetch(
      `${API_BASE}/josegalvez/paginaweb/catalogopublico?limite=2000`,
      { headers: { Accept: "application/json", "User-Agent": UA } }
    );
    if (res2.ok) {
      const todo = await res2.json();
      const porId = new Map((todo.productos ?? []).map((p) => [p.id, p]));
      for (const id of faltantes) {
        const p = porId.get(id);
        if (p) data.productos.unshift(p); // primero: son los que tienen foto local
      }
    }
  }

  // Existencia: si el endpoint ya manda `disponible` se respeta; si no, se
  // cruza con articulossinimg. Así el artifact siempre recibe el dato.
  let stock = new Map();
  const yaTraeDisponible = "disponible" in (data.productos?.[0] ?? {});
  if (!yaTraeDisponible) {
    stock = await stockPorId();
  }

  const todos = (data.productos ?? []).map((p) => {
    const archivo = bajadas.get(p.id);

    const n = stock.get(p.id);
    // `disponible` del endpoint, o el cruce, o null si no se pudo saber
    // (null ≠ false: "no sé" no es "agotado").
    const disponible =
      p.disponible !== undefined
        ? p.disponible === true || p.disponible === "true"
        : n !== undefined
          ? n > 0
          : null;

    return {
      ...p,
      disponible,
      // Se puede publicar: hay existencia Y la imagen es legible de afuera.
      publicable: disponible === true && Boolean(archivo),
      // Si la imagen está bajada, la URL del dominio propio (la que una
      // herramienta externa puede leer). Si no, queda la de ORDS, que solo
      // funciona desde esta red.
      imagen: archivo ? `${SITIO}/img/${archivo}` : p.imagen,
      imagen_local: Boolean(archivo),
      // Qué imagen usar siempre: la del producto si es legible de afuera, y
      // si no el logo, para que la publicación nunca quede sin imagen.
      imagen_publicable: archivo ? `${SITIO}/img/${archivo}` : `${SITIO}/lubrimec-logo.png`,
    };
  });

  // Incluye todos los disponibles aunque todavía no tengan foto local. En ese
  // caso imagen_publicable apunta al logo y publicable queda false: no se
  // presenta el logo como si fuera una foto del producto.
  const productos = todos.filter((p) => p.disponible === true);
  const locales = productos.filter((p) => p.imagen_local).length;

  const salida = {
    ...data,
    total: productos.length,
    total_catalogo: data.total ?? todos.length,
    // Logos del negocio, ya servidos por el sitio (public/): se usan para
    // ponerle la marca a la publicación. No hace falta subirlos.
    marca_negocio: {
      nombre: "LUBRIMEC",
      logo: `${SITIO}/lubrimec-logo.png`,
      logo_cuadrado: `${SITIO}/icon-512.png`,
      sitio: SITIO,
    },
    // Cuándo se armó este archivo. No se actualiza solo: si pasaron días,
    // los precios y la existencia pueden estar vencidos.
    actualizado: new Date().toISOString(),
    nota:
      "Incluye todos los productos con existencia. publicable es true solo " +
      "si también tiene una foto propia en lubrimec.shop/img/; si no, " +
      "imagen_publicable usa el logo como respaldo. Es una foto del catálogo " +
      "al momento de `actualizado`: regenerarla antes de publicar.",
    productos,
  };

  await writeFile("public/catalogo.json", JSON.stringify(salida, null, 2) + "\n");
  return {
    total: productos.length,
    locales,
    conStock: productos.length,
    publicables: productos.filter((p) => p.publicable).length,
  };
}

async function main() {
  const pedidos = await resolverIds();

  if (pedidos.length > MAX_IMAGENES) {
    throw new Error(
      `Pediste ${pedidos.length} imágenes y el tope es ${MAX_IMAGENES}. ` +
        `public/img/ es para la tanda de una campaña, no para el catálogo entero.`
    );
  }

  if (reset) await vaciarCarpeta();
  await mkdir(DIR, { recursive: true });

  console.log(`Bajando ${pedidos.length} imagen(es) a ${DIR}/ ...\n`);

  const hechas = [];
  const fallidas = [];
  for (const p of pedidos) {
    try {
      const r = await bajarUna(p);
      if (r.ok) {
        hechas.push(r);
        console.log(`  OK   ${r.archivo.padEnd(14)} ${String(r.kb).padStart(4)} KB${r.pesada ? "  (pesada)" : ""}`);
      } else {
        fallidas.push(r);
        console.log(`  ---  id ${p.id}: ${r.motivo}`);
      }
    } catch (e) {
      fallidas.push({ id: p.id, ok: false, motivo: e.message });
      console.log(`  ---  id ${p.id}: ${e.message}`);
    }
  }

  if (hechas.length > 0) {
    await writeFile(
      join(DIR, "manifest.json"),
      JSON.stringify(
        {
          generado: new Date().toISOString(),
          nota: "Tanda temporal para herramientas externas (Canva). El sitio usa las imágenes de ORDS.",
          imagenes: hechas.map(({ id, archivo, url, nombre, kb }) => ({ id, archivo, url, nombre, kb })),
        },
        null,
        2
      ) + "\n"
    );
  }

  console.log(`\n${hechas.length} bajada(s), ${fallidas.length} fallida(s).`);

  if (hechas.length > 0) {
    console.log("\nURLs públicas (funcionan DESPUÉS del deploy a main):\n");
    for (const h of hechas) console.log(`  ${h.url}`);
    const pesadas = hechas.filter((h) => h.pesada);
    if (pesadas.length > 0) {
      console.log(
        `\nAviso: ${pesadas.length} imagen(es) pasan los ${AVISO_KB} KB. ` +
          `Para redes conviene achicarlas antes de publicarlas.`
      );
    }
    console.log("\nFalta: commit y push a main (eso publica en producción).");
  }

  const iCat = args.indexOf("--catalogo");
  if (iCat !== -1) {
    const n = Number(args[iCat + 1]);
    if (!Number.isInteger(n) || n < 1) {
      throw new Error("--catalogo necesita un número entero, por ejemplo: --catalogo 40");
    }
    // Las de esta corrida más las que ya estaban en public/img/.
    const bajadas = await imagenesEnDisco();
    for (const h of hechas) bajadas.set(h.id, h.archivo);
    const r = await guardarCatalogo(n, bajadas);
    console.log(
      `\npublic/catalogo.json: ${r.total} producto(s), ${r.conStock} con existencia, ` +
        `${r.locales} con imagen propia -> ${r.publicables} PUBLICABLE(S).`
    );
    console.log(`  ${SITIO}/catalogo.json   (después del deploy)`);
  }

  if (fallidas.length > 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(`\nError: ${e.message}`);
  process.exitCode = 1;
});
