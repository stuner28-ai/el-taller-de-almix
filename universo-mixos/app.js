"use strict";
/* Universo Mixos: catálogo de retratos (llavero / imán) y figuras de 90 mm.
   Los 3MF van en piezas/<id>.3mf y las fotos en imagenes/<id>.jpg.
   Si un archivo todavía no está en el sitio, la ficha muestra «Próximamente». */
const $m = id => document.getElementById(id);
const NOTAS = {
  llavero: "Llaveros de unos 50 × 50 mm y 3,2 mm de espesor, con ojal para la argolla.",
  iman: "Imanes de unos 56 × 52 mm y 3,4 mm de espesor, con el dorso plano para la lámina magnética."
};
const disponible = new Map();
async function hay(path) {
  if (disponible.has(path)) return disponible.get(path);
  const p = fetch(path, { method: "HEAD", cache: "no-store" }).then(r => r.ok).catch(() => false);
  disponible.set(path, p);
  return p;
}
const mm = v => v.map(n => (Math.round(n * 10) / 10).toLocaleString("es-AR")).join(" × ") + " mm";
function card(m) {
  const el = document.createElement("article");
  el.className = "card";
  if (m.tipo === "figura") el.id = "fig-" + m.id;
  const img = "./imagenes/" + m.id + ".jpg", file = "./piezas/" + m.id + ".3mf";
  el.innerHTML = '<div class="ph"><span aria-hidden="true">🐾</span></div><div class="bd"><h3></h3><p class="ds"></p><div class="sw"></div><div class="act"><span class="pill">Buscando archivo…</span></div></div>';
  el.querySelector("h3").textContent = m.nombre;
  if (m.tanda) { const t = document.createElement("span"); t.className = "tag"; t.textContent = "Nueva · Tanda " + m.tanda; el.querySelector(".bd").prepend(t); }
  if (m.tipo !== "figura") {
    const pj = m.id.split("-")[0], figs = MIXO_CATALOGO.filter(f => f.tipo === "figura" && f.id.startsWith(pj + "-"));
    if (figs.length) {
      const f = document.createElement("p"); f.className = "figs-de";
      f.append("Figuras: ");
      figs.forEach((x, i) => { const a = document.createElement("a"); a.href = "#fig-" + x.id; a.textContent = x.nombre; f.append(a); if (i < figs.length - 1) f.append(" · "); });
      el.querySelector(".ds").after(f);
    }
  }
  el.querySelector(".ds").textContent = m.descripcion;
  const sw = el.querySelector(".sw");
  for (const c of m.colores) { const i = document.createElement("i"); i.style.background = c; i.title = c; sw.append(i); }
  const s = document.createElement("small"); s.textContent = m.tipo === "figura" ? "90 mm de alto" : mm(m.medidas); sw.append(s);
  const ph = el.querySelector(".ph"), pic = new Image();
  pic.alt = m.nombre + (m.tipo === "figura" ? "" : m.tipo === "iman" ? " · imán" : " · llavero");
  pic.decoding = "async"; pic.onload = () => ph.replaceChildren(pic); pic.src = img;
  hay(file).then(ok => {
    const act = el.querySelector(".act");
    if (ok) {
      const a = document.createElement("a");
      a.className = "btn dl"; a.href = file; a.download = "Almix_" + m.id + ".3mf"; a.textContent = "⬇ Descargar 3MF";
      act.replaceChildren(a);
    } else act.innerHTML = '<span class="pill">Archivo próximamente</span>';
  });
  return el;
}
function familia(tipo) {
  for (const b of document.querySelectorAll(".toggle button")) b.setAttribute("aria-pressed", b.dataset.tipo === tipo);
  $m("tipo-nota").textContent = NOTAS[tipo];
  $m("familia").replaceChildren(...MIXO_CATALOGO.filter(m => m.tipo === tipo).map(card));
}
for (const b of document.querySelectorAll(".toggle button")) b.onclick = () => familia(b.dataset.tipo);
familia(new URLSearchParams(location.search).get("tipo") === "iman" ? "iman" : "llavero");
$m("figuras").replaceChildren(...MIXO_CATALOGO.filter(m => m.tipo === "figura").map(card));
