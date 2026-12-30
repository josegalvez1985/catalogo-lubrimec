// Baja imágenes de productos desde la API y las deja en public/img/, para que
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
//   /web/articulos (API)  ->  este script  ->  public/catalogo.json
//     ->  deploy  ->  https://www.lubrimec.shop/catalogo.json  ->  artifact
//
//   El artifact y cualquier herramienta externa leen SOLO la URL del dominio
//   propio, no la API.
//
// INSTRUCCIONES PARA EL ARTIFACT:
//   Todos los productos incluidos tienen existencia confirmada. Excluir los
//   ids del historial y usar imagen_publicable; si no hay una foto propia
//   descargada, esa URL apunta al logo de respaldo.
//
// POR QUÉ EXISTE: las herramientas externas (Canva, artifacts) leen archivos
// estáticos del dominio propio, que responden siempre, aunque la API esté
// dormida o caída.
//
// USO:
//   node scripts/bajar-imagenes.mjs 197 334 176 216 192
//   node scripts/bajar-imagenes.mjs --azar 5        (5 productos al azar)
//   node scripts/bajar-imagenes.mjs --azar 5 --reset  (vacía public/img antes)
//   node scripts/bajar-imagenes.mjs --catalogo 40   (además, public/catalogo.json
//                                                    con 40 productos al azar)
//
// --catalogo N guarda los productos disponibles en public/catalogo.json, para
// que quede en https://www.lubrimec.shop/catalogo.json. El JSON contiene solo
// los campos útiles para publicaciones; imagen_publicable usa el logo como
// respaldo si la foto propia todavía no está subida.
//
// Las imágenes de public/img/ son TEMPORALES: son la tanda de la campaña que
// se está armando, no un espejo del catálogo (hay 500+ productos con foto).
// El sitio sigue mostrando las imágenes desde la API: este script no cambia
// nada del front.

import { writeFile, mkdir, readdir, readFile, unlink } from "node:fs/promises";
import { join } from "node:path";

// La base de la API y el dominio, como en src/lib/config.ts y
// src/lib/seo.ts. No se repiten valores del negocio: solo estas dos URLs,
// que son las mismas que usa el sitio.
const API_BASE = "https://lubrimec-sys-backend-go.onrender.com";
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

/** Catálogo publicado completo, con precio de lista, stock y foto. */
async function traerArticulos() {
  const res = await fetch(`${API_BASE}/web/articulos`, {
    headers: { Accept: "application/json", "User-Agent": UA },
  });
  if (!res.ok) throw new Error(`El catálogo respondió ${res.status}`);
  return (await res.json()).data;
}

/** Copia de la lista en orden al azar. */
function alAzar(lista) {
  const l = [...lista];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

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
    const conFoto = (await traerArticulos()).filter((a) => a.stock > 0 && a.imagen_url);
    if (conFoto.length === 0) throw new Error("Ningún producto con existencia tiene foto.");
    return alAzar(conFoto).slice(0, n).map((a) => ({ id: a.id_articulo, nombre: a.descripcion }));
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
 * el catálogo sin volver a bajar nada perdería la detección de fotos locales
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
  const res = await fetch(`${API_BASE}/articulos/${id}/imagen`, {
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
  // Si la foto cambió de formato (197.png -> 197.webp), borrar la vieja: si
  // no, quedan las dos y el catálogo podría apuntar a la que ya no vale.
  for (const otra of Object.values(EXT_POR_TIPO)) {
    if (otra === ext) continue;
    try {
      await unlink(join(DIR, `${id}.${otra}`));
      console.log(`  (reemplaza ${id}.${otra})`);
    } catch {
      // no existía: es lo normal
    }
  }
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

/** El descuento vigente, el mismo que ve el cliente en el sitio. */
async function leerDescuento() {
  const m = (await readFile("src/lib/config.ts", "utf8")).match(/DESCUENTO_PORCENTAJE = (\d+)/);
  if (!m) throw new Error("No se encontró DESCUENTO_PORCENTAJE en src/lib/config.ts");
  return Number(m[1]);
}

/**
 * Guarda el catálogo en public/catalogo.json. `bajadas` es el mapa
 * id -> archivo de las imágenes que quedaron en public/img/, para apuntar
 * la URL de imagen al dominio propio cuando el archivo existe.
 */
async function guardarCatalogo(n, bajadas) {
  const [articulos, descuento] = await Promise.all([traerArticulos(), leerDescuento()]);

  // Los que ya tienen foto propia entran siempre: son los que la herramienta
  // externa puede ilustrar. El resto completa al azar hasta n.
  const mezclados = alAzar(articulos);
  const elegidos = new Set(mezclados.slice(0, n));
  for (const a of articulos) if (bajadas.has(a.id_articulo)) elegidos.add(a);

  const productos = [];
  let locales = 0;
  for (const a of elegidos) {
    // El archivo incluye solo productos con existencia confirmada.
    if (!(a.stock > 0)) continue;
    const archivo = bajadas.get(a.id_articulo);
    if (archivo) locales += 1;

    productos.push({
      id: a.id_articulo,
      codigo: a.codigo_oem || null,
      nombre: a.descripcion,
      marca: a.marca || null,
      rubro: a.rubro || null,
      viscosidad: a.viscosidad || null,
      precio_lista: a.precio,
      precio_web: a.precio != null ? Math.round(a.precio * (1 - descuento / 100)) : null,
      // Unidades en existencia: la placa de la publicación lo muestra
      // ("N unidades disponibles").
      stock: a.stock,
      imagen: archivo ? `${SITIO}/img/${archivo}` : a.imagen_url || null,
      ficha: `${SITIO}/catalogo?q=${encodeURIComponent(a.descripcion)}`,
      // La foto propia si está local; si no, el logo como respaldo.
      imagen_publicable: archivo ? `${SITIO}/img/${archivo}` : `${SITIO}/lubrimec-logo.png`,
    });
  }

  const ahora = new Date().toISOString();
  const salida = {
    generado: ahora,
    sitio: SITIO,
    descuento,
    moneda: "PYG",
    productos,
    total: productos.length,
    total_catalogo: articulos.length,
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
    actualizado: ahora,
    nota:
      "Incluye solo productos con existencia confirmada y conserva los campos " +
      "necesarios para publicaciones. imagen_publicable usa una foto propia " +
      "si está disponible en lubrimec.shop/img/; si no, usa el logo. Es una " +
      "foto del catálogo al momento de `actualizado`: regenerarla antes de publicar.",
  };

  await writeFile("public/catalogo.json", JSON.stringify(salida, null, 2) + "\n");
  return {
    total: productos.length,
    locales,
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
          nota: "Tanda temporal para herramientas externas (Canva). El sitio usa las imágenes de la API.",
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
      `\npublic/catalogo.json: ${r.total} producto(s) con existencia, ` +
        `${r.locales} con foto propia en el dominio.`
    );
    console.log(`  ${SITIO}/catalogo.json   (después del deploy)`);
  }

  if (fallidas.length > 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(`\nError: ${e.message}`);
  process.exitCode = 1;
});
