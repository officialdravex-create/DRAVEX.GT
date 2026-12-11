import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const output = ".dravex-site";
await rm(output, {recursive: true, force: true});
await mkdir(join(output, "catalog-media"), {recursive: true});
for (const file of ["index.html", "app.js", "style.css", "brand.css", "motion.css", "motion.js", "product.css", "assets", "editor"]) {
  await cp(file, join(output, file), {recursive: true});
}
const prefix = "window.DRAVEX = ";
const source = await readFile("catalogo.js", "utf8");
if (!source.startsWith(prefix)) throw new Error("Formato de catálogo inválido.");
const catalog = JSON.parse(source.slice(prefix.length).trim().replace(/;$/, ""));
catalog.drops = catalog.drops.filter(drop => !drop.hidden);
const drops = new Set(catalog.drops.map(drop => drop.id));
catalog.products = catalog.products.filter(product => !product.hidden && drops.has(product.drop));
const products = new Set(catalog.products.map(product => product.id));
catalog.featured = catalog.featured.filter(id => products.has(id));

const photos = new Set();
function publicPhoto(source) {
  if (!source) return source;
  const path = source.replace(/^\/(catalog-media\/)/, "$1");
  if (/^catalog-media\/[a-f0-9]{64}\.(webp|png|jpg)$/.test(path)) photos.add(path);
  else if (!/^assets\/[A-Za-z0-9_.-]+$/.test(path)) throw new Error("Foto sin migrar: " + path);
  return path;
}
for (const drop of catalog.drops) drop.cover = publicPhoto(drop.cover);
for (const product of catalog.products) {
  product.frontPhoto = publicPhoto(product.frontPhoto);
  product.backPhoto = publicPhoto(product.backPhoto);
  product.photos = (product.photos || []).map(publicPhoto);
  if (product.cardThumbnail) {
    product.cardThumbnail.source = publicPhoto(product.cardThumbnail.source);
    product.cardThumbnail.url = publicPhoto(product.cardThumbnail.url);
  }
}
for (const path of photos) await cp(path, join(output, path));
await writeFile(join(output, "catalogo.js"), prefix + JSON.stringify(catalog, null, 2) + ";\n");
