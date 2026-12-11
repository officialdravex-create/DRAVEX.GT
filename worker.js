const encoder = new TextEncoder();
const decoder = new TextDecoder();
const photoPath = /^catalog-media\/[a-f0-9]{64}\.(webp|png|jpg)$/;
const lifetime = 8 * 60 * 60;
const cookie = "__Host-dravex-editor";

function reply(status, data, headers = {}) {
  return Response.json(data, {status, headers: {"Cache-Control": "no-store", ...headers}});
}

function base64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

async function signature(secret, value) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret),
    {name: "HMAC", hash: "SHA-256"}, false, ["sign"]);
  return base64(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value))));
}

function equal(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) diff |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  return diff === 0;
}

function sessionCookie(value, age) {
  return `${cookie}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${age}`;
}

async function authenticated(request, env) {
  const value = request.headers.get("Cookie")?.split(/;\s*/).find(s => s.startsWith(cookie + "="))?.slice(cookie.length + 1);
  const [expires, nonce, sig] = (value || "").split(".");
  return !!sig && Number(expires) > Date.now() &&
    equal(sig, await signature(env.SESSION_SECRET, expires + "." + nonce));
}

async function github(env, path, options = {}) {
  const response = await fetch("https://api.github.com" + path, {
    ...options,
    headers: {
      Authorization: "Bearer " + env.GITHUB_TOKEN,
      "User-Agent": "DRAVEX-Editor",
      "Content-Type": "application/json",
      Accept: "application/vnd.github+json",
      ...options.headers
    }
  });
  return response;
}

function repo(env) {
  return "/repos/" + env.GITHUB_REPOSITORY;
}

function parseCatalog(source) {
  const prefix = "window.DRAVEX = ";
  if (!source.startsWith(prefix)) throw new Error("Catálogo inválido.");
  return JSON.parse(source.slice(prefix.length).trim().replace(/;$/, ""));
}

async function getCatalog(env) {
  const branch = encodeURIComponent(env.GITHUB_BRANCH || "main");
  const head = await github(env, repo(env) + "/branches/" + branch);
  if (!head.ok) throw new Error("No se pudo leer la rama de GitHub.");
  const revision = (await head.json()).commit.sha;
  const file = await github(env, repo(env) + "/contents/catalogo.js?ref=" + revision,
    {headers: {Accept: "application/vnd.github.raw+json"}});
  if (!file.ok) throw new Error("No se pudo leer el catálogo.");
  return {revision, catalog: parseCatalog(await file.text())};
}

async function publish(env, payload) {
  const {revision, catalog, photos} = payload;
  if (!/^[a-f0-9]{40}$/.test(revision) || ![catalog?.products,catalog?.drops,catalog?.featured,photos].every(Array.isArray) ||
      photos.length > 25) return reply(400, {message: "Catálogo inválido o más de 25 fotos nuevas en un envío."});

  const additions = [];
  const seen = new Set();
  let size = 0;
  for (const {path, contents} of photos) {
    if (!photoPath.test(path) || seen.has(path) || typeof contents !== "string" || contents.length > 2796204) {
      return reply(400, {message: "Una foto tiene un formato inválido."});
    }
    const bytes = Uint8Array.from(atob(contents), c => c.charCodeAt(0));
    size += bytes.length;
    if (size > 12 * 1024 * 1024) return reply(413, {message: "Publica las fotos en grupos más pequeños."});
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      b => b.toString(16).padStart(2, "0")).join("");
    if (path.split("/")[1].split(".")[0] !== hash) return reply(400, {message: "La foto no coincide con su identificador."});
    seen.add(path);
    additions.push({path, contents});
  }

  const sources = [
    ...catalog.drops.map(d => d.cover),
    ...catalog.products.flatMap(p => [p.frontPhoto, p.backPhoto, ...(p.photos || []), p.cardThumbnail?.source, p.cardThumbnail?.url])
  ].filter(Boolean);
  if (sources.some(src => typeof src !== "string" ||
      !(photoPath.test(src) || /^assets\/[a-zA-Z0-9_.-]+$/.test(src)))) {
    return reply(400, {message: "Hay fotos externas. Migra esas fotos al repositorio antes de publicar."});
  }

  additions.push({path: "catalogo.js", contents: base64(encoder.encode(
    "window.DRAVEX = " + JSON.stringify(catalog, null, 2) + ";\n"))});
  const repository = await github(env, repo(env));
  if (!repository.ok || (await repository.json()).private !== true) {
    return reply(403, {message: "Usa un repositorio privado para conservar las playeras ocultas."});
  }
  const query = 'mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input:$input) { commit { oid } } }';
  const response = await github(env, "/graphql", {method: "POST", body: JSON.stringify({query, variables: {input: {
    branch: {repositoryNameWithOwner: env.GITHUB_REPOSITORY, branchName: env.GITHUB_BRANCH || "main"},
    expectedHeadOid: revision, message: {headline: "Publicar catálogo DRAVEX"}, fileChanges: {additions}
  }}})});
  const result = await response.json();
  const commit = result.data?.createCommitOnBranch?.commit?.oid;
  if (!commit) {
    const conflict = result.errors?.some(e => /oid|head.*changed/i.test(e.message));
    return reply(conflict ? 409 : 502, {message: conflict
      ? "El catálogo cambió. Descarga tu respaldo y carga la versión actual antes de volver a publicar."
      : "GitHub no guardó la publicación. Revisa los permisos del repositorio."});
  }
  return reply(200, {revision: commit, catalog});
}

export async function onRequest({request, env}) {
  const url = new URL(request.url);
  const route = url.pathname.split("/").pop();
  if (!env.OWNER_EMAIL || !env.OWNER_PASSWORD || !env.SESSION_SECRET || !env.GITHUB_TOKEN ||
      !env.GITHUB_REPOSITORY || !env.EDITOR_LOGIN_LIMIT || env.OWNER_PASSWORD.length < 20 ||
      env.SESSION_SECRET.length < 32) return reply(503, {message: "El editor todavía requiere configuración."});
  if (request.method === "POST" && request.headers.get("Origin") !== url.origin) {
    return reply(403, {message: "Abre el editor desde la tienda."});
  }
  try {
    if (route === "login" && request.method === "POST") {
      const {success} = await env.EDITOR_LOGIN_LIMIT.limit({key: request.headers.get("CF-Connecting-IP") || "unknown"});
      if (!success) return reply(429, {message: "Demasiados intentos. Espera un minuto."});
      const {email, password} = await request.json();
      const supplied = await signature(env.SESSION_SECRET, JSON.stringify([String(email).trim().toLowerCase(), password]));
      const expected = await signature(env.SESSION_SECRET, JSON.stringify([env.OWNER_EMAIL.trim().toLowerCase(), env.OWNER_PASSWORD]));
      if (!equal(supplied, expected)) return reply(401, {message: "Correo o contraseña incorrectos."});
      const value = (Date.now() + lifetime * 1000) + "." + crypto.randomUUID();
      return reply(200, {ok: true}, {
        "Set-Cookie": sessionCookie(value + "." + await signature(env.SESSION_SECRET, value), lifetime)});
    }
    if (route === "logout" && request.method === "POST") {
      return reply(200, {ok: true}, {"Set-Cookie": sessionCookie("", 0)});
    }
    if (!await authenticated(request, env)) return reply(401, {message: "Inicia sesión en el editor."});
    if (route === "catalog" && request.method === "GET") return reply(200, await getCatalog(env));
    if (route === "catalog" && request.method === "POST") return await publish(env, await request.json());
    const path = url.searchParams.get("path");
    if (route === "photo" && request.method === "GET" && photoPath.test(path || "")) {
      const photo = await github(env, repo(env) + "/contents/" + path + "?ref=" + encodeURIComponent(env.GITHUB_BRANCH || "main"),
        {headers: {Accept: "application/vnd.github.raw+json"}});
      const ext = path.split(".").pop();
      return photo.ok ? new Response(photo.body, {headers: {
        "Content-Type": "image/" + (ext === "jpg" ? "jpeg" : ext), "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff"
      }}) : reply(404, {message: "Foto no encontrada."});
    }
    return reply(404, {message: "Ruta no encontrada."});
  } catch {
    return reply(502, {message: "No se pudo completar la operación. Tu borrador sigue en el editor."});
  }
}

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname.startsWith("/api/editor/")) return onRequest({request, env});
    return env.ASSETS.fetch(request);
  }
};
