// Vista Inicio: próxima carrera, objetivos, entrenos de hoy y mañana, zonas y estado de forma.
import { estado, entrenosDelDia, anadirObjetivo, borrarObjetivo } from "./estado.js";
import { serieForma, colorForma, NOMBRE_FORMA } from "./calculos.js";
import { aTexto, deTexto, sumarDias, hoyTexto, fechaLarga } from "./fechas.js";
import { h, poner, formatoKm } from "./utiles.js";
import { pintarTarjeta } from "./calendario.js";
import { abrirCarrera } from "./carrera.js";
import { COLOR_ZONA } from "./bloques.js";
import { rangoZona } from "./ajustes.js";

let contenedor;

export function iniciarInicio(el) {
  contenedor = el;
  pintar();
}

// Un panel (tarjeta blanca) con su título.
const panel = (titulo, ...contenido) => h("section", { class: "panel" }, h("h3", {}, titulo), contenido);

function pintar() {
  const hoy = hoyTexto();
  const manana = aTexto(sumarDias(deTexto(hoy), 1));
  poner(contenedor,
    h("h2", { class: "inicio-saludo" }, `Hola, ${estado.ajustes.nombre}`),
    h("div", { class: "inicio" },
      h("div", { class: "columna" }, panelCarrera(hoy), panelObjetivos()),
      h("div", { class: "columna" }, panelDia("Hoy", hoy, hoy), panelDia("Mañana", manana, hoy), panelZonas()),
      h("div", { class: "columna" }, panelEstado(hoy))));
}

// ---------- Izquierda ----------

function panelCarrera(hoy) {
  const proxima = estado.carreras
    .filter((c) => c.fecha >= hoy)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  if (!proxima) {
    return panel("Próxima carrera",
      h("p", { class: "vacio" }, "No tienes ninguna carrera apuntada."),
      h("button", { class: "boton-acento", onclick: () => abrirCarrera({ fecha: hoy }, pintar) }, "🏆 Crear una carrera"));
  }
  // Math.round evita errores de una hora con el cambio de horario.
  const dias = Math.round((deTexto(proxima.fecha) - deTexto(hoy)) / 86400000);
  return panel("Próxima carrera",
    h("button", { class: "proxima-carrera", onclick: () => abrirCarrera({ id: proxima.id }, pintar) },
      h("span", { class: "prioridad" }, proxima.prioridad),
      h("span", {},
        h("b", {}, proxima.nombre), proxima.km ? ` · ${formatoKm(proxima.km)}` : null,
        h("small", {}, fechaLarga(proxima.fecha)))),
    h("p", { class: "cuenta-atras" }, cuentaAtras(dias)));
}

// 30 -> "Faltan 4 semanas y 2 días"
function cuentaAtras(dias) {
  if (dias === 0) return "¡Es hoy!";
  const plural = (n, palabra) => `${n} ${palabra}${n === 1 ? "" : "s"}`;
  const semanas = Math.floor(dias / 7), resto = dias % 7;
  if (!semanas) return `Falta${dias === 1 ? "" : "n"} ${plural(dias, "día")}`;
  return `Falta${semanas === 1 ? "" : "n"} ${plural(semanas, "semana")}` + (resto ? ` y ${plural(resto, "día")}` : "");
}

function panelObjetivos() {
  const form = h("form", { class: "objetivo-nuevo" },
    h("input", { name: "texto", placeholder: "Ej.: bajar de 45 min en 10 km", "aria-label": "Nuevo objetivo", required: true }),
    h("button", { type: "submit" }, "Añadir"));
  form.addEventListener("submit", (ev) => {
    ev.preventDefault(); // no recargar la página
    const texto = form.texto.value.trim();
    if (!texto) return;
    anadirObjetivo(texto);
    pintar();
    contenedor.querySelector(".objetivo-nuevo input")?.focus(); // seguir escribiendo
  });
  return panel("Objetivos",
    estado.objetivos.length
      ? h("ul", { class: "objetivos" }, estado.objetivos.map((o) =>
          h("li", {}, h("span", {}, o.texto),
            h("button", { class: "boton-mini-icono", "aria-label": `Borrar objetivo ${o.texto}`,
              onclick: () => { borrarObjetivo(o.id); pintar(); } }, "✕"))))
      : h("p", { class: "vacio" }, "Apunta aquí lo que quieres conseguir esta temporada."),
    form);
}

// ---------- Centro ----------

function panelDia(titulo, fecha, hoy) {
  const entrenos = entrenosDelDia(fecha);
  return panel(`${titulo} · ${fechaLarga(fecha)}`,
    entrenos.length
      ? h("div", { class: "dia-tarjetas" }, entrenos.map((e) => pintarTarjeta(e, hoy, pintar)))
      : h("p", { class: "vacio" }, "Descanso: no hay nada planificado."));
}

function panelZonas() {
  const a = estado.ajustes;
  return panel("Zonas de pulso",
    h("table", { class: "tabla-zonas" },
      h("tbody", {}, [1, 2, 3, 4, 5].map((z) =>
        h("tr", {},
          h("th", {}, h("i", { class: "zona-color", style: `background:${COLOR_ZONA[z]}` }), `Z${z}`),
          h("td", {}, rangoZona(z, a)))))),
    h("p", { class: "nota" }, `Pulso umbral: ${a.pulsoUmbral} ppm · se cambian en Ajustes.`));
}

// ---------- Derecha ----------

function panelEstado(hoy) {
  // 90 días hacia atrás para poder comparar con hace 7, 28 y 90 días.
  const serie = serieForma(estado.entrenos, estado.ajustes, aTexto(sumarDias(deTexto(hoy), -90)), hoy);
  const ahora = serie.at(-1);
  const forma = Math.round(ahora.forma);
  const color = colorForma(forma);

  const numero = (nombre, valor, clase, ayuda) =>
    h("div", { class: `numero ${clase}` },
      h("span", { class: "numero-nombre" }, nombre),
      h("b", {}, valor),
      h("small", {}, ayuda));

  // Cambio de la condición física: hoy menos hace N días.
  const cambio = (n) => {
    const d = Math.round(ahora.condicion - serie.at(-1 - n).condicion);
    return h("li", {}, h("span", {}, `${n} días`),
      h("b", { class: d > 0 ? "sube" : d < 0 ? "baja" : null }, `${d > 0 ? "+" : ""}${d}`));
  };

  return panel("Estado de hoy",
    h("div", { class: "numeros" },
      numero("Condición física", Math.round(ahora.condicion), "n-condicion", "Lo entrenado en las últimas 6 semanas"),
      numero("Fatiga", Math.round(ahora.fatiga), "n-fatiga", "Lo entrenado en la última semana"),
      numero("Forma", forma, `n-forma f-${color}`, NOMBRE_FORMA[color])),
    h("h4", {}, "Cambio de la condición física"),
    h("ul", { class: "cambios" }, cambio(7), cambio(28), cambio(90)));
}
