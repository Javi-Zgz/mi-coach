// Vista Calendario: 4 semanas (lunes a domingo) con una columna de resumen por semana.
import { estado, entrenosDelDia, carrerasDelDia, ponerFase } from "./estado.js";
import { DEPORTES, LISTA_DEPORTES } from "./deportes.js";
import { cargaPlan, cargaHecha, cumplimiento, NOMBRE_CUMPLIMIENTO } from "./calculos.js";
import { DIAS, aTexto, deTexto, sumarDias, lunesDe, hoyTexto, nombreMes } from "./fechas.js";
import { h, poner, formatoDuracion, formatoKm, redondear } from "./utiles.js";
import { abrirEntreno } from "./entreno.js";
import { elegirQueAnadir, abrirCarrera } from "./carrera.js";
import { dibujoBarras } from "./bloques.js";
import { subirArchivos } from "./subir.js";

const FASES = ["base", "construir", "pico", "carrera", "transición", "descanso"];

// Semana "en foco": la de hoy al empezar. En el móvil solo se ve esta;
// en pantallas grandes se ven 4 semanas: la anterior, la de foco y las dos siguientes.
let foco = lunesDe(new Date());
let contenedor;

export function iniciarCalendario(el) {
  contenedor = el;
  pintar();
}

function pintar() {
  const hoy = hoyTexto();
  const primerLunes = sumarDias(foco, -7);

  const cabecera = h("div", { class: "cal-cabecera" },
    h("h2", {}, nombreMes(sumarDias(foco, 3))),
    h("div", { class: "cal-botones" },
      h("button", { class: "boton-secundario", "aria-label": "Semana anterior", onclick: () => mover(-7) }, "‹"),
      h("button", { class: "boton-secundario", onclick: irAHoy }, "Hoy"),
      h("button", { class: "boton-secundario", "aria-label": "Semana siguiente", onclick: () => mover(7) }, "›"),
      // El botón abre el selector de archivos (oculto); se pueden elegir varios a la vez.
      h("button", { class: "boton-acento", onclick: () => entradaArchivos.click() }, "Subir archivo"),
      entradaArchivos));

  const nombresDias = h("div", { class: "cal-dias" },
    DIAS.map((d) => h("div", {}, d)), h("div", {}, "Semana"));

  const semanas = [0, 1, 2, 3].map((i) => pintarSemana(sumarDias(primerLunes, i * 7), hoy, i === 1));

  poner(contenedor, cabecera, nombresDias, h("div", { class: "cal-semanas" }, semanas), leyenda());
}

// Selector de archivos del reloj (.fit, .gpx, .tcx).
const entradaArchivos = h("input", { type: "file", accept: ".fit,.gpx,.tcx", multiple: true, hidden: true,
  onchange: async (ev) => {
    const archivos = [...ev.target.files];
    ev.target.value = ""; // así se puede volver a elegir el mismo archivo
    if (!archivos.length) return;
    const { fechas, fallos } = await subirArchivos(archivos);
    if (fechas.length) foco = lunesDe(deTexto(fechas.at(-1))); // saltamos a la semana del último
    pintar();
    let aviso = `Importados ${fechas.length} de ${archivos.length} archivos.`;
    if (fallos.length) aviso += "\n\nNo se han podido importar:\n" + fallos.map((f) => "• " + f).join("\n");
    alert(aviso);
  } });

function mover(dias) {
  foco = sumarDias(foco, dias);
  pintar();
}

function irAHoy() {
  foco = lunesDe(new Date());
  pintar();
}

function pintarSemana(lunes, hoy, esFoco) {
  const dias = [];
  const entrenosSemana = [];
  for (let i = 0; i < 7; i++) {
    const fecha = aTexto(sumarDias(lunes, i));
    const entrenos = entrenosDelDia(fecha);
    entrenosSemana.push(...entrenos);
    dias.push(pintarDia(fecha, i, entrenos, hoy));
  }
  return h("div", { class: "cal-semana" + (esFoco ? " foco" : "") },
    dias, pintarResumen(aTexto(lunes), entrenosSemana));
}

function pintarDia(fecha, indice, entrenos, hoy) {
  // Tocar un día pregunta qué añadir: entreno o carrera.
  const nuevo = () => elegirQueAnadir(fecha, pintar);
  const d = deTexto(fecha);
  return h("div", {
      class: "cal-dia" + (fecha === hoy ? " hoy" : "") + (fecha < hoy ? " pasado" : ""),
      tabindex: "0",
      "aria-label": `Añadir entreno o carrera el ${d.getDate()}`,
      // Tocar el hueco del día (no una tarjeta) abre un entreno nuevo.
      onclick: (ev) => { if (!ev.target.closest(".tarjeta, .carrera, button")) nuevo(); },
      onkeydown: (ev) => {
        if (ev.key === "Enter" && ev.target === ev.currentTarget) {
          ev.preventDefault(); // evita que el Intro llegue al cuadro y lo cierre al instante
          nuevo();
        }
      },
    },
    h("div", { class: "dia-num" }, h("span", { class: "dia-nombre" }, DIAS[indice]), " ", d.getDate()),
    carrerasDelDia(fecha).map((c) =>
      h("button", { class: "carrera", title: `Carrera prioridad ${c.prioridad}`, onclick: () => abrirCarrera({ id: c.id }, pintar) },
        h("span", { "aria-hidden": "true" }, "🏆 "), h("b", {}, c.prioridad), " ", c.nombre,
        c.km ? ` · ${formatoKm(c.km)}` : null)),
    entrenos.map((e) => pintarTarjeta(e, hoy)),
    h("button", { class: "dia-anadir", "aria-label": "Añadir entreno o carrera", onclick: nuevo }, "+"));
}

// Se exporta para reutilizarla en Inicio (alCambiar = qué repintar al cerrar el cuadro).
export function pintarTarjeta(e, hoy, alCambiar = pintar) {
  const color = cumplimiento(e, hoy);
  const dep = DEPORTES[e.deporte] || DEPORTES.otro;
  const hecho = e.hecho?.min ? e.hecho : null;
  const carga = hecho ? cargaHecha(e, estado.ajustes) : cargaPlan(e);
  const min = hecho ? hecho.min : e.plan.min;
  const km = hecho ? hecho.km : e.plan.km;
  return h("button", {
      class: `tarjeta c-${color}`,
      title: NOMBRE_CUMPLIMIENTO[color],
      onclick: () => abrirEntreno({ id: e.id }, alCambiar),
    },
    h("span", { class: "tarjeta-cabeza" },
      h("span", { class: "tarjeta-icono", style: `color:${dep.color}`, html: dep.icono }),
      h("span", { class: "tarjeta-titulo" }, e.titulo || dep.nombre)),
    h("span", { class: "tarjeta-datos" },
      h("span", {}, formatoDuracion(min)),
      km ? h("span", {}, formatoKm(km)) : null,
      h("span", {}, `${redondear(carga)} pc`)),
    // Mini dibujo de barras si el entreno tiene bloques.
    e.bloques?.length ? dibujoBarras(e.bloques, e.deporte, { mini: true }) : null);
}

function pintarResumen(lunesTexto, entrenos) {
  const t = { planMin: 0, hechoMin: 0, planCarga: 0, hechaCarga: 0 };
  const porDeporte = {};
  for (const e of entrenos) {
    t.planMin += e.plan.min || 0;
    t.hechoMin += e.hecho?.min || 0;
    t.planCarga += cargaPlan(e);
    t.hechaCarga += cargaHecha(e, estado.ajustes);
    const d = (porDeporte[e.deporte] ||= { planMin: 0, hechoMin: 0, planKm: 0, hechoKm: 0 });
    d.planMin += e.plan.min || 0;
    d.hechoMin += e.hecho?.min || 0;
    d.planKm += e.plan.km || 0;
    d.hechoKm += e.hecho?.km || 0;
  }

  const filasDeporte = LISTA_DEPORTES.filter((k) => porDeporte[k]).map((k) => {
    const d = porDeporte[k];
    const pct = d.planMin ? Math.min(100, (d.hechoMin / d.planMin) * 100) : (d.hechoMin ? 100 : 0);
    const kmTexto = d.planKm || d.hechoKm ? ` · ${formatoKm(d.hechoKm) || "0 km"} / ${formatoKm(d.planKm) || "0 km"}` : "";
    return h("div", { class: "res-deporte" },
      h("div", { class: "res-deporte-texto" },
        h("span", { style: `color:${DEPORTES[k].color}`, html: DEPORTES[k].icono }),
        h("span", {}, `${formatoDuracion(d.hechoMin)} / ${formatoDuracion(d.planMin)}${kmTexto}`)),
      h("div", { class: "barra" }, h("div", { style: `width:${pct}%;background:${DEPORTES[k].color}` })));
  });

  const fase = estado.fases[lunesTexto] || "";
  return h("div", { class: "cal-resumen" },
    h("select", {
        class: "fase", "aria-label": "Fase de la semana",
        onchange: (ev) => ponerFase(lunesTexto, ev.target.value),
      },
      h("option", { value: "" }, "Sin fase"),
      FASES.map((f) => h("option", { value: f, selected: f === fase }, f[0].toUpperCase() + f.slice(1)))),
    h("div", { class: "res-total" },
      h("span", {}, "Duración"), h("b", {}, `${formatoDuracion(t.hechoMin)} / ${formatoDuracion(t.planMin)}`)),
    h("div", { class: "res-total" },
      h("span", {}, "Carga"), h("b", {}, `${redondear(t.hechaCarga)} / ${redondear(t.planCarga)} pc`)),
    filasDeporte);
}

function leyenda() {
  return h("div", { class: "leyenda" },
    Object.entries(NOMBRE_CUMPLIMIENTO).map(([c, texto]) =>
      h("span", {}, h("i", { class: `punto c-${c}` }), texto)),
    h("span", {}, "pc = puntos de carga"));
}
