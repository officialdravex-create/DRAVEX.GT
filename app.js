/* Carga una copia local cuando el catálogo en línea no responde. */
(async () => {
const $ = id => document.getElementById(id);
const catalogOrigin = "https://dravex-drops.mixedbanjo18.chatgpt.site/";
const localCatalog = window.DRAVEX;
const data = await new Promise(resolve => {
 const script = document.createElement("script");
 const finish = value => {
  clearTimeout(timeout);
  script.onload = script.onerror = null;
  script.remove();
  resolve(value);
 };
 const timeout = setTimeout(() => finish(localCatalog), 2500);
 script.onload = () => {
  const candidate = window.DRAVEX;
  finish(candidate && Array.isArray(candidate.products) && Array.isArray(candidate.drops)
   && Array.isArray(candidate.featured) ? candidate : localCatalog);
 };
 script.onerror = () => finish(localCatalog);
 script.src = catalogOrigin + "catalogo.js";
 document.head.append(script);
});
const mirrored = new Set(["assets/1-front.webp", "assets/dravex-symbol.webp", "assets/3-front.webp", "assets/intro-poster.webp", "assets/dravex-logo.webp", "assets/placeholder.webp", "assets/dravex-editorial.webp", "assets/2-back.webp", "assets/2-front.webp", "assets/intro.mp4", "assets/1-back.webp", "assets/3-back.webp", "catalog-media/6ec68193341987ee571a53b13f61b004ddf0ab5ee4330e578adf1335e800c278.webp", "catalog-media/6bff121083da23bb0b0688cbef2d2677f6305fce43a9db56d321ccb3f4dc013e.webp", "catalog-media/c9b17018dd81b3c1caeb6fdd6c6ccf40e6a4dccf2dde664d8a3d3b92ec7fa2d5.webp", "catalog-media/ae90a3617a03acaa031c9bfa45c9a993313d6a7be55b8477d724434d2cb6c0b6.webp"]);
function catalogPhoto(source) {
 const path = source || "assets/placeholder.webp";
 const relative = path.replace(/^\//, "");
 return mirrored.has(relative) ? new URL(relative, document.baseURI).href : new URL(path, catalogOrigin).href;
}
const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const cash = n => "Q" + Number(n).toFixed(2);
const list = x => String(x || "").split(",").map(x => x.trim()).filter(Boolean);
const products = data.products.filter(p => !p.hidden && data.drops.some(d => d.id === p.drop && !d.hidden));
const featured = data.featured.map(id => products.find(p => p.id === id)).filter(Boolean);
let selected = 0, front = false, activeDrop = "";
let cart = [];
try {cart = JSON.parse(localStorage.getItem("dravex-bag") || "[]").filter(i => products.some(p => p.id === i.id && !p.sold));} catch {}
function save(){try{localStorage.setItem("dravex-bag",JSON.stringify(cart));}catch{} $("count").textContent=cart.reduce((n,i)=>n+i.qty,0);}
function pic(source,alt){return '<img src="'+safe(catalogPhoto(source))+'" alt="'+safe(alt)+'">';}
function productViews(product) {
 const photos = Array.isArray(product.photos) ? product.photos.filter(Boolean) : [];
 const back = product.backPhoto ?? photos[0];
 const front = product.frontPhoto ?? photos[1];
 return {back, front, photos:[...new Set([back,front,...photos].filter(Boolean))]};
}
function hero(direction=0,flip=false){
 const p = featured[selected];
 $("hero-drop").textContent = p ? (data.drops.find(d=>d.id===p.drop)?.name || "") : "DROPS";
 $("hero-name").textContent = p?.name || "Explora el catálogo";
 $("counter").textContent = p ? (selected+1)+" / "+featured.length : "";
 for(const id of ["prev","next","flip","detail"]) $(id).disabled = !p || (id==="flip" && !(productViews(p).front && productViews(p).back)) || (["next","prev"].includes(id)&&featured.length<2);
 $("flip").textContent = front ? "Ver espalda" : "Ver frente";
 $("rack").innerHTML = p ? [-1,0,1].filter(i=>i===0||featured.length>1).map(i=>{
  const item=featured[(selected+i+featured.length)%featured.length];
  return '<button class="shirt '+(i?"side":"active")+'" data-shift="'+i+'" aria-label="'+safe(item.name)+'">'+pic((i===0&&front?productViews(item).front:productViews(item).back)||productViews(item).photos[0],item.name)+'</button>';
 }).join("") : "";
 $("rack").dispatchEvent(new CustomEvent("rack-change",{detail:{direction,flip}}));
}
function shift(n){if(!featured.length)return;selected=(selected+n+featured.length)%featured.length;front=false;hero(n);}
$("prev").onclick=()=>shift(-1);
$("next").onclick=()=>shift(1);
$("flip").onclick=()=>{front=!front;hero(0,true);};
$("detail").onclick=()=>detail(featured[selected]);
$("rack").onclick=e=>{const b=e.target.closest("[data-shift]");if(!b)return;const n=+b.dataset.shift;n?shift(n):detail(featured[selected]);};
let touchX;
$("rack").addEventListener("touchstart",e=>touchX=e.changedTouches[0].clientX,{passive:true});
$("rack").addEventListener("touchend",e=>{const delta=e.changedTouches[0].clientX-touchX;if(Math.abs(delta)>40)shift(delta<0?1:-1);},{passive:true});
$("rack").onkeydown=e=>{if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();shift(e.key==="ArrowRight"?1:-1);$("rack").querySelector(".active")?.focus();}};
function draw(){
 $("circles").innerHTML=[{id:"",name:"Todos"},...data.drops.filter(d=>!d.hidden)].map(d=>'<button class="drop" data-drop="'+safe(d.id)+'" aria-pressed="'+(d.id===activeDrop)+'">'+(d.cover?pic(d.cover,""):pic("assets/dravex-symbol.webp",""))+safe(d.name)+'</button>').join("");
 const drop=data.drops.find(d=>d.id===activeDrop);
 $("catalog-title").textContent=drop?.name||"Todas las playeras";
 const q=$("search").value.trim().toLowerCase();
 $("grid").innerHTML=products.filter(p=>(!activeDrop||p.drop===activeDrop)&&[p.name,p.description,p.colors].join(" ").toLowerCase().includes(q)).map(p=>'<button class="card" data-product="'+safe(p.id)+'">'+pic(productViews(p).photos[0],p.name)+'<strong>'+safe(p.name)+'</strong><small>'+cash(p.price)+(p.sold?" · Agotada":"")+'</small></button>').join("")||"<p>No encontramos playeras.</p>";
}
$("circles").onclick=e=>{const b=e.target.closest("[data-drop]");if(b){activeDrop=b.dataset.drop;draw();$("catalogo").scrollIntoView();}};
$("search").oninput=draw;
$("grid").onclick=e=>{const b=e.target.closest("[data-product]");if(b)detail(products.find(p=>p.id===b.dataset.product));};
function modal(title,html){$("modal-title").textContent=title;$("modal").innerHTML=html;if(!$("dialog").open)$("dialog").showModal();}
$("close").onclick=()=>$("dialog").close();
function sizeGuide(p) {
 const rows = (Array.isArray(p.sizeChart) ? p.sizeChart : []).filter(row =>
  row && list(p.sizes).includes(row.size) && Number(row.width) > 0 && Number(row.length) > 0 &&
  Number.isFinite(Number(row.width)) && Number.isFinite(Number(row.length))
 );
 const table = rows.length ? `<table><caption>Medidas de la prenda en centímetros</caption>
  <thead><tr><th scope="col">Talla</th><th scope="col">Ancho</th><th scope="col">Largo</th></tr></thead>
  <tbody>${rows.map(row => `<tr><th scope="row">${safe(row.size)}</th><td>${safe(row.width)} cm</td><td>${safe(row.length)} cm</td></tr>`).join("")}</tbody></table>`
  : `<p>${safe(p.measurements || "Confirma las medidas de esta playera por WhatsApp.")}</p>`;
 return `<details class="size-guide"><summary>Guía de medidas <span>cm</span></summary>
  <div class="guide-body">
   ${table}
   <div class="measure-diagram" aria-hidden="true"><div class="measure-shirt"></div><span class="measure-width">A</span><span class="measure-length">B</span></div>
   <p>Mide una playera que ya te quede bien. Ponla extendida sobre una superficie plana, sin estirarla.</p>
   <ol><li><strong>A · Ancho.</strong> De axila a axila, en línea recta.</li>
   <li><strong>B · Largo.</strong> Desde el punto alto del hombro, junto al cuello, hasta el borde inferior.</li></ol>
  </div>
 </details>`;
}

function attachPhotoZoom(image, resetButton) {
 const frame = image.parentElement;
 const pointers = new Map();
 let zoom = {scale:1, x:0, y:0};
 let baseline = null;

 function render() {
  const maxX = frame.clientWidth * (zoom.scale - 1) / 2;
  const maxY = frame.clientHeight * (zoom.scale - 1) / 2;
  zoom.x = Math.max(-maxX, Math.min(maxX, zoom.x));
  zoom.y = Math.max(-maxY, Math.min(maxY, zoom.y));
  image.style.transform = `translate(${zoom.x}px,${zoom.y}px) scale(${zoom.scale})`;
  frame.classList.toggle("is-zoomed", zoom.scale > 1);
  resetButton.hidden = zoom.scale <= 1;
 }

 function gesture() {
  const [a,b] = pointers.values();
  if (!a) return null;
  if (!b) return {...a, distance:0};
  return {x:(a.x+b.x)/2, y:(a.y+b.y)/2, distance:Math.max(1, Math.hypot(a.x-b.x,a.y-b.y))};
 }

 function rebase() {
  const current = gesture();
  baseline = current && {...current, initial:{...zoom}};
 }

 function position(event) {
  const rect = frame.getBoundingClientRect();
  return {x:event.clientX-rect.left-rect.width/2, y:event.clientY-rect.top-rect.height/2};
 }

 frame.addEventListener("pointerdown", event => {
  if (event.pointerType === "mouse" && (event.button !== 0 || zoom.scale === 1)) return;
  if (pointers.size >= 2) return;
  pointers.set(event.pointerId, position(event));
  frame.setPointerCapture(event.pointerId);
  rebase();
 });

 frame.addEventListener("pointermove", event => {
  if (!pointers.has(event.pointerId) || !baseline) return;
  pointers.set(event.pointerId, position(event));
  const current = gesture();
  const {initial} = baseline;
  const scale = baseline.distance ? Math.max(1, Math.min(4, initial.scale*current.distance/baseline.distance)) : initial.scale;
  const ratio = scale / initial.scale;
  zoom = {scale,
   x:current.x-(baseline.x-initial.x)*ratio,
   y:current.y-(baseline.y-initial.y)*ratio};
  render();
 });

 for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
  frame.addEventListener(type, event => {
   if (pointers.delete(event.pointerId)) rebase();
  });
 }
 function reset() {
  zoom = {scale:1, x:0, y:0};
  rebase();
  render();
 }
 resetButton.onclick = reset;
 return reset;
}

function detail(p) {
 if (!p) return;
 const options = (label, name, values) => `<label>${label}<select name="${name}" required>
  <option value="" disabled selected>Elige ${label.toLowerCase()}</option>
  ${values.map(value => `<option>${safe(value)}</option>`).join("")}
 </select></label>`;
 const {back, front, photos} = productViews(p);
 const gallery = photos.map((src, i) => ({
  src, label: src===back ? "Espalda" : src===front ? "Frente" : "Foto " + (i + 1)
 }));
 if (!gallery.length) gallery.push({src:"assets/placeholder.webp", label:"Imagen pendiente"});
 const drop = data.drops.find(d => d.id === p.drop);
 modal(p.name, `<div class="detail-grid">
  <div class="product-gallery">
   <div class="product-frame"><img id="main-photo" src="${safe(catalogPhoto(gallery[0].src))}" alt="${safe(p.name + " · " + gallery[0].label)}"></div>
   <div class="photo-tools">
    <p id="photo-caption" aria-live="polite">${safe(gallery[0].label)}</p>
    <button id="reset-photo" type="button" hidden>Restablecer zoom</button>
   </div>
   ${photos.length ? '<p class="pinch-hint">Amplía la foto con dos dedos</p>' : ''}
   <div class="gallery-tabs" aria-label="Vistas de la playera">
    ${gallery.map((item, i) => `<button type="button" data-photo="${i}" aria-pressed="${i === 0}">${pic(item.src,"")}<span>${safe(item.label)}</span></button>`).join("")}
   </div>
  </div>
  <form class="stack product-info" id="add">
   <div class="product-meta"><span class="eyebrow">${safe(drop?.name || "DRAVEX")}</span><strong>${cash(p.price)}</strong></div>
   <p>${safe(p.description)}</p>
   ${p.fit ? `<p class="product-fit">Corte <strong>${safe(p.fit)}</strong></p>` : ""}
   ${options("Talla","size",list(p.sizes))}
   ${sizeGuide(p)}
   ${options("Color","color",list(p.colors))}
   <label>Cantidad<input type="number" name="qty" min="1" max="20" value="1" required></label>
   <button class="solid" ${p.sold ? "disabled" : ""}>${p.sold ? "Agotada" : "Agregar a la bolsa"}</button>
   ${shippingInfo()}
   <details class="size-guide returns-policy">
    <summary>Cambios por talla <span>3 días</span></summary>
    <div class="guide-body">
     <p>Puedes solicitar un cambio por WhatsApp dentro de los <strong>3 días calendario siguientes a la entrega</strong>. La playera debe estar sin usar y sin lavar. El cambio está sujeto a disponibilidad.</p>
     <ul>
      <li><strong>Si recibiste la talla que pediste, pero te quedó grande o pequeña,</strong> tú cubres el envío de devolución y el envío de la nueva talla.</li>
      <li><strong>Si DRAVEX te envió una talla distinta a la que confirmaste en tu pedido,</strong> DRAVEX cubre ambos envíos. Si la playera llegó con un defecto, DRAVEX también cubre esos costos.</li>
     </ul>
    </div>
   </details>
  </form>
 </div>`);
 const tabs = $("modal").querySelector(".gallery-tabs");
 const resetZoom = attachPhotoZoom($("main-photo"), $("reset-photo"));
 tabs.onclick = event => {
  const button = event.target.closest("[data-photo]");
  if (!button) return;
  const item = gallery[Number(button.dataset.photo)];
  const img = $("main-photo");
  img.src = catalogPhoto(item.src);
  img.alt = p.name + " · " + item.label;
  resetZoom();
  $("photo-caption").textContent = item.label;
  tabs.querySelectorAll("button").forEach(tab => tab.setAttribute("aria-pressed", String(tab === button)));
 };
 $("add").onsubmit = event => {
  event.preventDefault();
  if (p.sold) return;
  const fields = new FormData(event.currentTarget);
  const size = fields.get("size"), color = fields.get("color"), qty = Number(fields.get("qty"));
  const match = cart.find(item => item.id === p.id && item.size === size && item.color === color);
  if (match) match.qty += qty;
  else cart.push({id:p.id, size, color, qty});
  save();
  bag();
 };
}
function orderPhoto(product) {
 const source = productViews(product).photos[0];
 if (!source) return null;
 try {
  const url = new URL(catalogPhoto(source));
  return ["https:", "http:", "data:"].includes(url.protocol) ? url : null;
 } catch { return null; }
}

function shippingInfo() {
 return '<div class="shipping-info"><strong>Envíos a toda Guatemala</strong><p>Despacho en 3–4 días hábiles tras confirmar el pedido. El costo de envío se confirma por WhatsApp.</p></div>';
}

function bag(){
 const total=cart.reduce((n,i)=>n+products.find(p=>p.id===i.id).price*i.qty,0);
 const lines = cart.map((item, index) => {
  const product = products.find(p => p.id === item.id);
  const photo = orderPhoto(product);
  const filename = product.name.replace(/[^\p{L}\p{N}-]+/gu, "-") || "playera";
  return `<div class="line order-line">
   ${photo ? pic(photo.href, product.name) : ""}
   <div><b>${safe(product.name)}</b><p>${safe(item.size)} · ${safe(item.color)} · ×${item.qty}</p>
   ${photo ? `<a class="order-photo-link" href="${safe(photo.href)}" download="DRAVEX-${safe(filename)}">Descargar foto</a>` : ""}</div>
   <button type="button" data-remove="${index}">Quitar</button>
  </div>`;
 }).join("");
 modal("Tu bolsa",cart.length ? `<div class="stack">${lines}
  <div class="line"><strong>Subtotal</strong><b>${cash(total)}</b></div>
  ${shippingInfo()}
  <p class="order-photo-help">El mensaje incluye el enlace de la foto cuando está alojada en la web. Para enviarla como imagen, toca «Descargar foto» y adjúntala en WhatsApp.</p>
  <form class="stack" id="checkout">
   <label>Nombre<input name="name" autocomplete="name" maxlength="90" required></label>
   <label>Teléfono<input name="tel" type="tel" autocomplete="tel" maxlength="30" required></label>
   <label>Departamento y municipio<input name="city" maxlength="100" required></label>
   <label>Dirección<input name="address" autocomplete="street-address" maxlength="170" required></label>
   <label>Notas<textarea name="notes" maxlength="220"></textarea></label>
   <button class="solid">Abrir pedido en WhatsApp</button>
  </form>
 </div>` : "<p>Tu bolsa está vacía.</p>");
 $("modal").onclick=e=>{const b=e.target.closest("[data-remove]");if(b){cart.splice(+b.dataset.remove,1);save();bag();}};
 if($("checkout"))$("checkout").onsubmit=e=>{
  e.preventDefault();const f=new FormData(e.currentTarget);
  const items = cart.map(item => {
   const product = products.find(p => p.id === item.id);
   const photo = orderPhoto(product);
   const line = `${item.qty} × ${product.name} | ${item.size} | ${item.color} | ${cash(product.price * item.qty)}`;
   const linked = photo && ["https:", "http:"].includes(photo.protocol);
   return linked ? line + "\nFoto de referencia: " + photo.href : line;
  });
  const msg=["Hola DRAVEX, quiero pedir:",...items,"","Subtotal: "+cash(total),"Nombre: "+f.get("name"),"Teléfono: "+f.get("tel"),"Departamento y municipio: "+f.get("city"),"Dirección: "+f.get("address"),"Notas: "+(f.get("notes")||"—")].join("\n");
  window.open("https://wa.me/"+data.phone+"?text="+encodeURIComponent(msg),"_blank","noopener,noreferrer");
 };
}
$("bag").onclick=bag;

save();hero();draw();

})();
