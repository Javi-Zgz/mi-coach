// Pequeñas ayudas para crear HTML desde JavaScript y para dar formato a números.

// Aplana listas y quita null/false/undefined, para poder escribir: cond && h("p", ...).
function limpiar(hijos) {
  return hijos.flat(Infinity).filter((x) => x !== null && x !== false && x !== undefined && x !== "");
}

// h("div", { class: "x", onclick: fn }, hijo1, hijo2...) crea un elemento.
export function h(etiqueta, attrs = {}, ...hijos) {
  const el = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "html") el.innerHTML = v; // solo para nuestros propios SVG
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...limpiar(hijos));
  return el;
}

// Sustituye todo el contenido de un elemento de forma segura.
export function poner(el, ...hijos) {
  el.replaceChildren(...limpiar(hijos));
}

// 95 -> "1h 35", 45 -> "45 min"
export function formatoDuracion(min) {
  min = Math.round(min || 0);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, "0")}`;
}

export function formatoKm(km) {
  if (!km) return "";
  return `${Number(km).toLocaleString("es-ES", { maximumFractionDigits: 1 })} km`;
}

export const redondear = (n) => Math.round(n || 0);
