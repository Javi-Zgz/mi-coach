// Vista Gráficas: estado de forma, reparto por deporte, tiempo en zonas y resumen semanal.
// Todas las gráficas se dibujan en SVG con JavaScript propio (sin librerías).
import { estado } from "./estado.js";
import { serieForma, zonaPulso } from "./calculos.js";
import { aTexto, deTexto, sumarDias, lunesDe, hoyTexto } from "./fechas.js";
import { h, poner, formatoDuracion } from "./utiles.js";
import { DEPORTES } from "./deportes.js";
import { COLOR_ZONA } from "./bloques.js";

// [clave, texto del botón, días hacia atrás]
const RANGOS = [["6s", "Últimas 6 semanas", 42], ["3m", "3 meses", 91], ["6m", "6 meses", 182], ["1a", "1 año", 365]];
let rango = "3m"; // rango elegido (se recuerda mientras la página esté abierta)
let contenedor;

const COLORES = { carga: "#E5484D", condicion: "#0F766E", fatiga: "#7C3AED", forma: "#2563EB", media: "#F97316" };

export function iniciarGraficas(el) {
  contenedor = el;
  anchoPintado = window.innerWidth;
  pintar();
}

// Al cambiar el tamaño de la ventana o girar el móvil, las gráficas se vuelven a dibujar
// (esperamos 250 ms a que termine el cambio). Solo si Gráficas está en pantalla y el ancho
// ha cambiado de verdad: en el móvil la barra del navegador cambia el alto al desplazarse.
let anchoPintado = 0;
let espera;
function alCambiarTamano() {
  clearTimeout(espera);
  espera = setTimeout(() => {
    const visible = contenedor?.querySelector(".graficas-cabecera");
    if (!visible || window.innerWidth === anchoPintado) return;
    anchoPintado = window.innerWidth;
    pintar();
  }, 250);
}
window.addEventListener("resize", alCambiarTamano);
window.addEventListener("orientationchange", alCambiarTamano);

function pintar() {
  const hoy = hoyTexto();
  const dias = RANGOS.find((r) => r[0] === rango)[2];
  // El rango empieza en lunes para que las semanas salgan completas.
  const desde = aTexto(lunesDe(sumarDias(deTexto(hoy), 1 - dias)));
  const hechos = estado.entrenos.filter((e) => e.hecho?.min > 0 && e.fecha >= desde && e.fecha <= hoy);

  // Lunes de cada semana del rango.
  const semanas = [];
  for (let d = deTexto(desde); aTexto(d) <= hoy; d = sumarDias(d, 7)) semanas.push(aTexto(d));

  const selector = h("div", { class: "rangos", role: "group", "aria-label": "Rango de fechas" },
    RANGOS.map(([clave, nombre]) =>
      h("button", {
        type: "button",
        class: clave === rango ? null : "boton-secundario",
        "aria-pressed": String(clave === rango),
        onclick: () => { rango = clave; pintar(); },
      }, nombre)));

  poner(contenedor,
    h("div", { class: "graficas-cabecera" }, h("h2", {}, "Gráficas"), selector),
    hechos.length
      ? h("div", { class: "graficas" },
          tarjetaForma(desde, hoy),
          tarjetaDeportes(hechos),
          tarjetaZonas(hechos, semanas),
          tarjetaSemanas(hechos, semanas))
      : h("section", { class: "panel" },
          h("p", { class: "vacio" }, "Aún no hay entrenos hechos en este rango. Sube un archivo del reloj o marca un entreno como hecho en el Calendario, y aquí verás tus gráficas.")));
}

// ---------- Ayudas comunes ----------

// Ancho del dibujo (en unidades del SVG): más estrecho en el móvil para que el texto se lea.
const ancho = (grande) => (window.innerWidth < 760 ? 360 : grande ? 1100 : 600);
const suma = (lista) => lista.reduce((a, b) => a + b, 0);
const fechaCorta = (s) => deTexto(s).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
const semanaDe = (fecha) => aTexto(lunesDe(deTexto(fecha)));
// Redondea hacia arriba a un número "bonito" para el eje (10, 20, 50...).
function techo(v) {
  const paso = v > 200 ? 100 : v > 100 ? 50 : v > 40 ? 20 : v > 10 ? 10 : v > 4 ? 2 : 1;
  return Math.ceil(v / paso) * paso;
}
const texto = (x, y, t, ancla = "middle", clase = "eje") =>
  `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${ancla}" class="${clase}">${t}</text>`;

// Tarjeta con un dibujo SVG y un cartelito (tooltip) que enseña el "data-tip"
// del elemento bajo el ratón o el dedo.
function tarjeta(titulo, clase, svg, ...extra) {
  const tip = h("div", { class: "tip", hidden: true });
  const dibujo = h("div", { class: "dibujo", html: svg }, tip);
  const mostrar = (ev) => {
    const marca = ev.target.closest?.("[data-tip]");
    if (!marca) { tip.hidden = true; return; }
    tip.textContent = marca.getAttribute("data-tip");
    tip.hidden = false;
    const caja = dibujo.getBoundingClientRect();
    const x = ev.clientX - caja.left;
    const y = ev.clientY - caja.top;
    tip.style.left = `${Math.max(0, Math.min(x + 12, caja.width - tip.offsetWidth))}px`;
    tip.style.top = `${Math.max(0, y - tip.offsetHeight - 12)}px`;
  };
  dibujo.addEventListener("pointermove", mostrar);
  dibujo.addEventListener("pointerdown", mostrar);
  // Con el dedo el cartel se queda hasta tocar otra cosa; con el ratón se va al salir.
  dibujo.addEventListener("pointerleave", (ev) => { if (ev.pointerType === "mouse") tip.hidden = true; });
  return h("section", { class: `panel grafica ${clase}` }, h("h3", {}, titulo), dibujo, extra);
}

// Leyenda: [[color, texto, forma ("punto" | "linea" | "area" | "cuadro")], ...]
const leyenda = (items) =>
  h("ul", { class: "leyenda-grafica" },
    items.map(([color, nombre, forma = "cuadro"]) =>
      h("li", {}, h("i", { class: `marca-${forma}`, style: `--color:${color}` }), nombre)));

// ---------- 1. Estado de forma ----------

function tarjetaForma(desde, hoy) {
  // serieForma empieza a contar en el primer entreno hecho, aunque sea anterior al rango,
  // así la condición física no arranca en cero.
  const serie = serieForma(estado.entrenos, estado.ajustes, desde, hoy);
  const W = ancho(true), H = 260, m = { i: 34, d: 34, a: 12, b: 24 };
  const n = serie.length;
  const maxI = techo(Math.max(10, ...serie.map((p) => Math.max(p.carga, p.condicion, p.fatiga))));
  const limF = techo(Math.max(10, ...serie.map((p) => Math.abs(p.forma)))); // eje derecho simétrico
  const x = (i) => m.i + (n === 1 ? 0.5 : i / (n - 1)) * (W - m.i - m.d);
  const yI = (v) => H - m.b - (v / maxI) * (H - m.a - m.b); // eje izquierdo (carga)
  const yD = (v) => m.a + ((limF - v) / (2 * limF)) * (H - m.a - m.b); // eje derecho (forma)
  const linea = (campo, y) => serie.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p[campo]).toFixed(1)}`).join("");

  let s = "";
  // Rejilla y ejes: izquierda = puntos de carga; derecha = forma.
  for (const v of [0, maxI / 2, maxI]) {
    s += `<line x1="${m.i}" x2="${W - m.d}" y1="${yI(v)}" y2="${yI(v)}" class="rejilla"/>`;
    s += texto(m.i - 5, yI(v) + 4, Math.round(v), "end");
  }
  for (const v of [-limF, 0, limF]) s += texto(W - m.d + 5, yD(v) + 4, v, "start", "eje eje-forma");
  s += `<line x1="${m.i}" x2="${W - m.d}" y1="${yD(0)}" y2="${yD(0)}" class="linea-cero"/>`;
  // Fechas abajo (5 marcas).
  for (let k = 0; k <= 4; k++) {
    const i = Math.round((k * (n - 1)) / 4);
    s += texto(x(i), H - 6, fechaCorta(serie[i].fecha), k === 0 ? "start" : k === 4 ? "end" : "middle");
  }
  // Área de condición física, línea de fatiga, línea de forma y puntos de carga.
  s += `<path d="${linea("condicion", yI)}L${x(n - 1).toFixed(1)} ${yI(0)}L${x(0).toFixed(1)} ${yI(0)}Z" fill="${COLORES.condicion}" fill-opacity=".18" stroke="${COLORES.condicion}" stroke-width="2"/>`;
  s += `<path d="${linea("fatiga", yI)}" fill="none" stroke="${COLORES.fatiga}" stroke-width="1.6"/>`;
  s += `<path d="${linea("forma", yD)}" fill="none" stroke="${COLORES.forma}" stroke-width="2"/>`;
  serie.forEach((p, i) => {
    if (p.carga > 0) s += `<circle cx="${x(i).toFixed(1)}" cy="${yI(p.carga).toFixed(1)}" r="2.6" fill="${COLORES.carga}" fill-opacity=".75"/>`;
  });
  // Columnas invisibles, una por día, para el cartel con los valores.
  const col = (W - m.i - m.d) / Math.max(n - 1, 1);
  serie.forEach((p, i) => {
    const tip = `${fechaCorta(p.fecha)}\nCarga: ${Math.round(p.carga)}\nCondición: ${Math.round(p.condicion)}\nFatiga: ${Math.round(p.fatiga)}\nForma: ${Math.round(p.forma)}`;
    s += `<rect x="${(x(i) - col / 2).toFixed(1)}" y="${m.a}" width="${col.toFixed(2)}" height="${H - m.a - m.b}" fill="transparent" data-tip="${tip}"/>`;
  });

  return tarjeta("Estado de forma", "ancha",
    `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfica de estado de forma">${s}</svg>`,
    leyenda([
      [COLORES.carga, "Carga del día", "punto"],
      [COLORES.condicion, "Condición física", "area"],
      [COLORES.fatiga, "Fatiga", "linea"],
      [COLORES.forma, "Forma (eje derecho, 0 marcado)", "linea"],
    ]));
}

// ---------- 2. Reparto por deporte (donut) ----------

function tarjetaDeportes(hechos) {
  const min = {};
  for (const e of hechos) min[e.deporte] = (min[e.deporte] || 0) + e.hecho.min;
  const total = suma(Object.values(min));
  const lista = Object.entries(min).sort((a, b) => b[1] - a[1]);
  const r = 70, C = 2 * Math.PI * r;
  const info = (d) => DEPORTES[d] || DEPORTES.otro;
  const pct = (v) => Math.round((v / total) * 100);

  // Cada trozo es un círculo con un trazo discontinuo que solo pinta su parte.
  let acum = 0, s = "";
  for (const [d, v] of lista) {
    const largo = (v / total) * C;
    s += `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${info(d).color}" stroke-width="36" stroke-dasharray="${largo.toFixed(2)} ${(C - largo).toFixed(2)}" stroke-dashoffset="${(-acum).toFixed(2)}" transform="rotate(-90 100 100)" data-tip="${info(d).nombre}: ${formatoDuracion(v)} (${pct(v)} %)"/>`;
    acum += largo;
  }
  s += texto(100, 100, formatoDuracion(total), "middle", "donut-total");
  s += texto(100, 118, "en total", "middle");

  return tarjeta("Reparto por deporte", "donut",
    `<svg viewBox="0 0 200 200" role="img" aria-label="Horas por deporte">${s}</svg>`,
    h("ul", { class: "leyenda-grafica en-columna" },
      lista.map(([d, v]) =>
        h("li", {}, h("i", { class: "marca-cuadro", style: `--color:${info(d).color}` }),
          h("span", {}, info(d).nombre), h("b", {}, `${formatoDuracion(v)} · ${pct(v)} %`)))));
}

// ---------- 3 y 4. Barras por semana ----------

// semanas: [{ lunes, valores: [minutos de cada parte] }] → barras apiladas (y línea de media si se pide).
function svgBarras(semanas, colores, nombres, conMedia) {
  const W = ancho(false), H = 220, m = { i: 34, d: 10, a: 12, b: 24 };
  const totales = semanas.map((s) => suma(s.valores));
  const maxH = techo(Math.max(1, ...totales) / 60); // en horas
  const col = (W - m.i - m.d) / semanas.length;
  const y = (min) => H - m.b - (min / 60 / maxH) * (H - m.a - m.b);
  const cadaCuantas = Math.ceil(semanas.length / 8); // como mucho 8 fechas abajo

  let s = "";
  for (const v of [0, maxH / 2, maxH]) {
    s += `<line x1="${m.i}" x2="${W - m.d}" y1="${y(v * 60)}" y2="${y(v * 60)}" class="rejilla"/>`;
    s += texto(m.i - 5, y(v * 60) + 4, `${v.toLocaleString("es-ES")} h`, "end");
  }
  semanas.forEach((sem, i) => {
    const x = m.i + i * col + col * 0.15;
    let base = 0;
    sem.valores.forEach((v, k) => {
      if (v <= 0) return;
      const arriba = y(base + v);
      s += `<rect x="${x.toFixed(1)}" y="${arriba.toFixed(1)}" width="${(col * 0.7).toFixed(1)}" height="${(y(base) - arriba).toFixed(1)}" fill="${colores[k]}" rx="2" data-tip="Semana del ${fechaCorta(sem.lunes)}\n${nombres[k]}: ${formatoDuracion(v)}"/>`;
      base += v;
    });
    if (i % cadaCuantas === 0) s += texto(m.i + i * col + col / 2, H - 6, fechaCorta(sem.lunes));
  });
  if (conMedia) {
    const media = suma(totales) / semanas.length;
    s += `<line x1="${m.i}" x2="${W - m.d}" y1="${y(media).toFixed(1)}" y2="${y(media).toFixed(1)}" stroke="${COLORES.media}" stroke-width="2" stroke-dasharray="6 4"/>`;
    s += texto(W - m.d, y(media) - 5, `Media ${formatoDuracion(media)}`, "end", "eje eje-media");
  }
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Barras por semana">${s}</svg>`;
}

function tarjetaZonas(hechos, semanas) {
  const porSemana = Object.fromEntries(semanas.map((l) => [l, [0, 0, 0, 0, 0]]));
  let sinPulso = 0;
  for (const e of hechos) {
    const z = porSemana[semanaDe(e.fecha)];
    if (!z) continue;
    const zonas = e.hecho.zonas;
    if (Array.isArray(zonas) && zonas.some((v) => v > 0)) zonas.forEach((v, k) => (z[k] += v || 0));
    // Sin minutos por zona pero con pulso medio: toda la duración va a la zona de ese pulso.
    else if (e.hecho.pulsoMedio) z[zonaPulso(e.hecho.pulsoMedio, estado.ajustes.zonas) - 1] += e.hecho.min;
    else sinPulso += e.hecho.min;
  }
  const datos = semanas.map((lunes) => ({ lunes, valores: porSemana[lunes] }));
  return tarjeta("Tiempo en zonas de pulso por semana", "",
    svgBarras(datos, COLOR_ZONA.slice(1), ["Z1", "Z2", "Z3", "Z4", "Z5"], false),
    leyenda(COLOR_ZONA.slice(1).map((c, k) => [c, `Z${k + 1}`])),
    h("p", { class: "nota" },
      "Los entrenos con solo pulso medio cuentan entero en la zona de ese pulso.",
      sinPulso > 0 && ` ${formatoDuracion(sinPulso)} sin datos de pulso no cuentan.`));
}

function tarjetaSemanas(hechos, semanas) {
  const porSemana = Object.fromEntries(semanas.map((l) => [l, 0]));
  for (const e of hechos) if (semanaDe(e.fecha) in porSemana) porSemana[semanaDe(e.fecha)] += e.hecho.min;
  const datos = semanas.map((lunes) => ({ lunes, valores: [porSemana[lunes]] }));
  return tarjeta("Resumen semanal", "",
    svgBarras(datos, [COLORES.condicion], ["Horas"], true),
    leyenda([[COLORES.condicion, "Horas hechas"], [COLORES.media, "Media del rango", "linea"]]));
}
