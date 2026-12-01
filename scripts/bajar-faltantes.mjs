// Baja en tandas de 50 todas las fotos del catálogo que todavía no están en
// public/img/, respetando el tope por corrida de bajar-imagenes.mjs.
//
// Se corre DESDE LA RED DEL NEGOCIO: lee ORDS, que responde 403 (o nada) a
// clientes remotos. Al terminar deja public/catalogo.json regenerado.
//
// USO:
//   node scripts/bajar-faltantes.mjs              (las que falten)
//   node scripts/bajar-faltantes.mjs --tandas 2   (solo 2 tandas, para probar)
//   node scripts/bajar-faltantes.mjs --todas      (baja TODAS de nuevo:
//                                                  refresca fotos cambiadas)
//
// Es reanudable: si se corta, volver a correrlo sigue donde quedó, porque
// mira qué archivos ya existen en public/img/.

import { readdir, readFile } from "node:fs/promises";
import { spawn } from "node:child_process";

const TANDA = 50;
const args = process.argv.slice(2);
const iT = args.indexOf("--tandas");
const maxTandas = iT !== -1 ? Number(args[iT + 1]) : Infinity;
// --todas vuelve a bajar también las que ya están, para refrescar una foto
// que cambió en Oracle (bajar-imagenes.mjs sobrescribe y limpia la vieja).
const todasDeNuevo = args.includes("--todas");

async function idsLocales() {
  try {
    const f = await readdir("public/img");
    return new Set(
      f.filter((n) => /\.(png|jpe?g|webp|gif)$/i.test(n)).map((n) => Number(n.split(".")[0]))
    );
  } catch {
    return new Set();
  }
}

function correr(argv) {
  return new Promise((res, rej) => {
    const p = spawn(process.execPath, ["scripts/bajar-imagenes.mjs", ...argv], {
      stdio: "inherit",
    });
    p.on("close", (c) => (c === 0 ? res() : rej(new Error(`salió con código ${c}`))));
    p.on("error", rej);
  });
}

const cat = JSON.parse(await readFile("public/catalogo.json", "utf8"));
const todos = cat.productos.map((p) => p.id);
const locales = await idsLocales();
const faltan = todasDeNuevo ? todos : todos.filter((id) => !locales.has(id));

console.log(`Catálogo: ${todos.length} productos`);
console.log(`Ya descargadas: ${locales.size}`);
console.log(`${todasDeNuevo ? "A bajar de nuevo" : "Faltan"}: ${faltan.length}  ->  ${Math.ceil(faltan.length / TANDA)} tanda(s) de ${TANDA}\n`);

if (faltan.length === 0) {
  console.log("No falta ninguna. Para refrescar las que ya están: --todas");
  process.exit(0);
}

const tandas = [];
for (let i = 0; i < faltan.length; i += TANDA) tandas.push(faltan.slice(i, i + TANDA));

const aCorrer = tandas.slice(0, maxTandas);
let hechas = 0;

for (const [i, t] of aCorrer.entries()) {
  console.log(`\n=== Tanda ${i + 1}/${aCorrer.length} (${t.length} imágenes) ===`);
  try {
    await correr(t.map(String));
    hechas += 1;
  } catch (e) {
    console.error(`\nLa tanda ${i + 1} falló: ${e.message}`);
    console.error("Las anteriores quedaron bajadas. Volvé a correr el script para seguir.");
    break;
  }
}

// Regenerar el catálogo una sola vez al final: incluye todas las fotos que
// estén en public/img/, no solo las de la última tanda.
console.log(`\n=== Regenerando public/catalogo.json ===`);
await correr(["--catalogo", "2000"]);

const ahora = await idsLocales();
console.log(`\nListo: ${hechas} tanda(s). Fotos locales: ${ahora.size} de ${todos.length}.`);
if (!todasDeNuevo && ahora.size < todos.length) {
  console.log(`Faltan ${todos.length - ahora.size}: volvé a correr el script.`);
}
console.log("\nFalta: git add public/ && commit && push (eso publica en producción).");
