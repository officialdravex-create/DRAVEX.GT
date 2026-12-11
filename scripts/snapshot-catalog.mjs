import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { runInNewContext } from "node:vm";

const site = process.argv[2];
if (!site) throw new Error("Indica la carpeta que se va a publicar.");

const { window } = runInNewContext(
  await readFile(join(site, "supabase-config.js"), "utf8") + "\n({ window });",
  { window: {} },
);
const { url, key } = window.DRAVEX_SUPABASE;
const response = await fetch(url + "/rest/v1/dravex_catalog?id=eq.1&select=catalog", {
  headers: { apikey: key },
  signal: AbortSignal.timeout(30_000),
});
if (!response.ok) throw new Error("No se pudo leer el catálogo publicado.");
const [{ catalog } = {}] = await response.json();
if (![catalog?.products, catalog?.drops, catalog?.featured].every(Array.isArray)) {
  throw new Error("El catálogo publicado no tiene el formato esperado.");
}

const photos = new Map();
const mediaPrefix = url + "/storage/v1/object/public/dravex-media/";
function localPhoto(source) {
  if (typeof source !== "string" || !source.startsWith(mediaPrefix)) return source;
  const name = source.slice(mediaPrefix.length);
  if (!/^[a-f0-9]{64}\.(webp|png|jpg)$/.test(name)) throw new Error("Ruta de foto inesperada.");
  const path = "catalog-media/" + name;
  photos.set(source, path);
  return path;
}

catalog.drops = catalog.drops.filter(drop => !drop.hidden);
const visibleDrops = new Set(catalog.drops.map(drop => drop.id));
catalog.products = catalog.products.filter(product => !product.hidden && visibleDrops.has(product.drop));
const visibleProducts = new Set(catalog.products.map(product => product.id));
catalog.featured = catalog.featured.filter(id => visibleProducts.has(id));

for (const drop of catalog.drops) drop.cover = localPhoto(drop.cover);
for (const product of catalog.products) {
  product.frontPhoto = localPhoto(product.frontPhoto);
  product.backPhoto = localPhoto(product.backPhoto);
  if (Array.isArray(product.photos)) product.photos = product.photos.map(localPhoto);
  if (product.cardThumbnail) {
    product.cardThumbnail.source = localPhoto(product.cardThumbnail.source);
    product.cardThumbnail.url = localPhoto(product.cardThumbnail.url);
  }
}

await mkdir(join(site, "catalog-media"), { recursive: true });
const entries = [...photos];
for (let index = 0; index < entries.length; index += 8) {
  await Promise.all(entries.slice(index, index + 8).map(async ([source, path]) => {
    const photo = await fetch(source, { signal: AbortSignal.timeout(30_000) });
    if (!photo.ok || !photo.headers.get("content-type")?.startsWith("image/")) {
      throw new Error("No se pudo copiar una foto: " + path);
    }
    await writeFile(join(site, path), Buffer.from(await photo.arrayBuffer()));
  }));
}

await writeFile(join(site, "catalogo.js"), "window.DRAVEX = " + JSON.stringify(catalog, null, 2) + ";\n");
console.log(`Respaldo preparado: ${catalog.products.length} playeras, ${photos.size} fotos copiadas.`);
