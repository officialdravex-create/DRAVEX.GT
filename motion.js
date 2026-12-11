const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const film = document.getElementById("film");
const brandVideo = document.getElementById("brand-film");
const skipFilm = document.getElementById("skip-film");
let fallbackTimer, closeTimer, previousFocus, playCount = 0;
const storefront = Array.from(document.body.children).filter(node =>
 node !== film && node.matches("header, main, footer, .strip")
);

function closeFilm() {
 if (film.hidden || film.classList.contains("leaving")) return;
 clearTimeout(fallbackTimer);
 playCount++;
 brandVideo.pause();
 film.classList.add("leaving");
 document.body.classList.remove("film-open");
 storefront.forEach(node => { node.inert = false; });
 if (previousFocus instanceof HTMLElement && previousFocus !== document.body) previousFocus.focus();
 closeTimer = setTimeout(() => { film.hidden = true; }, reduceMotion.matches ? 0 : 660);
}

function playFilm(manual = false) {
 clearTimeout(closeTimer);
 clearTimeout(fallbackTimer);
 const current = ++playCount;
 previousFocus = document.activeElement;
 film.hidden = false;
 film.classList.remove("leaving");
 document.body.classList.add("film-open");
 storefront.forEach(node => { node.inert = true; });
 if (manual) skipFilm.focus();
 if (!brandVideo.getAttribute("src")) brandVideo.src = "https://dravex-drops.mixedbanjo18.chatgpt.site/assets/intro.mp4";
 else brandVideo.currentTime = 0;
 fallbackTimer = setTimeout(closeFilm, 14000);
 brandVideo.play().catch(() => { if (current === playCount) closeFilm(); });
}

brandVideo.addEventListener("ended", closeFilm);
brandVideo.addEventListener("error", closeFilm);
skipFilm.addEventListener("click", closeFilm);
document.getElementById("replay-film").addEventListener("click", () => playFilm(true));
document.addEventListener("keydown", event => {
 if (event.key === "Escape" && !film.hidden) closeFilm();
});
if (!reduceMotion.matches) {
 let seen = false;
 try { seen = sessionStorage.getItem("dravex-film-v2"); sessionStorage.setItem("dravex-film-v2", "1"); } catch {}
 if (!seen) playFilm();
}

const rack = document.getElementById("rack");
const heroSection = document.querySelector(".hero");
heroSection.addEventListener("pointermove", event => {
 if (event.pointerType !== "mouse" || reduceMotion.matches) return;
 const rect = heroSection.getBoundingClientRect();
 heroSection.style.setProperty("--light-x", ((event.clientX - rect.left) / rect.width * 100) + "%");
 heroSection.style.setProperty("--light-y", ((event.clientY - rect.top) / rect.height * 100) + "%");
});
rack.addEventListener("rack-change", ({detail}) => {
 if (reduceMotion.matches) return;
 for (const [index, img] of [...rack.querySelectorAll("img")].entries()) {
  if (detail.flip && !img.closest(".active")) continue;
  const frames = detail.flip
    ? [{transform:"rotateY(-83deg)",opacity:.28},{transform:"rotateY(0)",opacity:1}]
    : [{transform:"translateX(" + (detail.direction * 36) + "px) rotateZ(" + (detail.direction * 5) + "deg)",opacity:.36},{transform:"translateX(0) rotateZ(0)",opacity:1}];
  img.animate(frames,{duration:detail.flip?380:480,delay:detail.flip?0:index*26,easing:"cubic-bezier(.18,.72,.22,1)",fill:"backwards"});
 }
});
if ("IntersectionObserver" in window && !reduceMotion.matches) {
 const reveal = new IntersectionObserver(entries => {
  for (const {target,isIntersecting} of entries) {
   if (!isIntersecting) continue;
   target.animate([{opacity:.3,transform:"translateY(18px)"},{opacity:1,transform:"translateY(0)"}],{duration:570,easing:"ease-out"});
   reveal.unobserve(target);
  }
 }, {threshold:.14});
 document.querySelectorAll("#drops, #dravex, #catalogo, footer").forEach(node => reveal.observe(node));
}
