// Vista Ajustes: datos del deportista, zonas de pulso y copias de seguridad.
import {
  estado, cambiarAjustes, recalcularZonas, reemplazarDatos, borrarTodo, borrarEjemplo, esEjemplo,
} from "./estado.js";
import { zonasDesdeUmbral } from "./calculos.js";
import { DEPORTES, LISTA_DEPORTES } from "./deportes.js";
import { hoyTexto } from "./fechas.js";
import { h, poner } from "./utiles.js";
import { COLOR_ZONA } from "./bloques.js";

let contenedor;
let aviso = ""; // mensaje corto tras un cambio (p. ej. "Zonas recalculadas...")

export function iniciarAjustes(el) {
  contenedor = el;
  aviso = "";
  pintar();
}

// Texto del rango de una zona (1-5) en ppm. a.zonas = [inicio de Z2, Z3, Z4, Z5].
export function rangoZona(z, a) {
  if (z === 1) return `menos de ${a.zonas[0]} ppm`;
  if (z === 5) return `${a.zonas[3]} ppm o más (máx. ${a.pulsoMax})`;
  return `${a.zonas[z - 2]} – ${a.zonas[z - 1] - 1} ppm`;
}

const campo = (texto, input) => h("label", { class: "campo" }, h("span", {}, texto), input);

// Campo que se guarda al cambiarlo (al salir de él o pulsar Intro), si es válido.
// "leer" convierte el texto escrito en el valor que se guarda.
function entrada(attrs, alCambiar, leer = (v) => v.trim()) {
  return h("input", {
    ...attrs,
    onchange: (ev) => {
      const input = ev.target;
      if (!input.checkValidity()) { input.reportValidity(); return; } // no guarda si no es válido
      alCambiar(leer(input.value));
    },
  });
}

function pintar() {
  const a = estado.ajustes;
  poner(contenedor,
    h("h2", {}, "Ajustes"),
    aviso && h("p", { class: "aviso", role: "status" }, aviso),
    h("div", { class: "ajustes" },
      panelDeportista(a),
      panelZonas(a),
      panelDatos()));
}

function panelDeportista(a) {
  const numero = (v) => (v === "" ? null : Number(v));
  return h("section", { class: "panel" },
    h("h3", {}, "Deportista"),
    campo("Nombre", entrada({ value: a.nombre, required: true }, (v) => cambiarAjustes({ nombre: v }))),
    h("fieldset", {},
      h("legend", {}, "Deportes que practica"),
      h("div", { class: "checks" }, LISTA_DEPORTES.map((k) =>
        h("label", { class: "check" },
          h("input", { type: "checkbox", checked: a.deportes.includes(k),
            onchange: (ev) => {
              const elegidos = new Set(estado.ajustes.deportes);
              if (ev.target.checked) elegidos.add(k); else elegidos.delete(k);
              cambiarAjustes({ deportes: LISTA_DEPORTES.filter((d) => elegidos.has(d)) });
            } }),
          h("span", { style: `color:${DEPORTES[k].color}`, html: DEPORTES[k].icono }),
          DEPORTES[k].nombre)))),
    h("div", { class: "fila-2" },
      campo("Pulso umbral (ppm)", entrada(
        { type: "number", min: "80", max: "230", required: true, inputmode: "numeric", value: a.pulsoUmbral },
        cambiarUmbral, Number)),
      campo("Pulso máximo (ppm)", entrada(
        { type: "number", min: "80", max: "240", required: true, inputmode: "numeric", value: a.pulsoMax },
        (v) => { cambiarAjustes({ pulsoMax: v }); pintar(); }, Number))),
    h("div", { class: "fila-2" },
      campo("Ritmo umbral de carrera (min/km)", entrada(
        { value: a.ritmoUmbral, placeholder: "4:30", pattern: "\\d{1,2}:[0-5]\\d", title: "Minutos y segundos, por ejemplo 4:30" },
        (v) => cambiarAjustes({ ritmoUmbral: v }))),
      campo("Potencia umbral en bici (W, opcional)", entrada(
        { type: "number", min: "30", max: "2000", inputmode: "numeric", value: a.potenciaUmbral ?? "" },
        (v) => cambiarAjustes({ potenciaUmbral: v }), numero))));
}

// Al cambiar el umbral, las zonas se calculan otra vez y se recalculan los entrenos importados.
function cambiarUmbral(umbral) {
  cambiarAjustes({ pulsoUmbral: umbral, zonas: zonasDesdeUmbral(umbral) });
  zonasCambiadas();
}

function zonasCambiadas() {
  const n = recalcularZonas();
  aviso = n
    ? `Zonas actualizadas. Se han recalculado los minutos por zona de ${n} entreno${n === 1 ? "" : "s"} importado${n === 1 ? "" : "s"}.`
    : "Zonas actualizadas.";
  pintar();
}

function panelZonas(a) {
  // Cada zona (Z2-Z5) empieza en un pulso que se puede editar; debe ser mayor que el de la anterior.
  const cambiarInicio = (z, valor) => {
    const zonas = [...a.zonas];
    zonas[z - 2] = valor;
    if (zonas.some((x, i) => i > 0 && x <= zonas[i - 1])) {
      alert("Cada zona tiene que empezar en un pulso más alto que la anterior.");
      pintar(); // vuelve a poner los valores guardados
      return;
    }
    cambiarAjustes({ zonas });
    zonasCambiadas();
  };

  return h("section", { class: "panel" },
    h("h3", {}, "Zonas de pulso"),
    h("p", { class: "nota" }, "Se calculan solas con el pulso umbral (Z2 desde el 81 %, Z3 90 %, Z4 94 %, Z5 100 %). Puedes cambiar dónde empieza cada zona."),
    h("table", { class: "tabla-zonas" },
      h("thead", {}, h("tr", {}, h("th", {}, "Zona"), h("th", {}, "Empieza en (ppm)"), h("th", {}, "Rango"))),
      h("tbody", {}, [1, 2, 3, 4, 5].map((z) =>
        h("tr", {},
          h("th", {}, h("i", { class: "zona-color", style: `background:${COLOR_ZONA[z]}` }), `Z${z}`),
          h("td", {}, z === 1 ? "—" : entrada(
            { type: "number", min: "40", max: "240", required: true, inputmode: "numeric", class: "zona-inicio",
              value: a.zonas[z - 2], "aria-label": `Pulso donde empieza Z${z}` },
            (v) => cambiarInicio(z, v), Number)),
          h("td", {}, rangoZona(z, a)))))),
    h("button", { class: "boton-secundario", onclick: () => cambiarUmbral(a.pulsoUmbral) }, "Volver a calcular con el umbral"));
}

// ---------- Copias de seguridad y borrar ----------

function panelDatos() {
  const entradaCopia = h("input", { type: "file", accept: ".json,application/json", hidden: true, onchange: importar });
  const hayEjemplo = estado.entrenos.some(esEjemplo) || estado.carreras.some(esEjemplo);
  return h("section", { class: "panel" },
    h("h3", {}, "Tus datos"),
    h("p", { class: "nota" }, "Todo se guarda solo en este navegador. Descarga una copia de vez en cuando para no perderlo."),
    h("div", { class: "botones-datos" },
      h("button", { onclick: exportar }, "Exportar copia de seguridad"),
      h("button", { class: "boton-secundario", onclick: () => entradaCopia.click() }, "Importar copia"),
      entradaCopia,
      hayEjemplo && h("button", { class: "boton-secundario", onclick: quitarEjemplo }, "Borrar los datos de ejemplo"),
      h("button", { class: "boton-peligro", onclick: borrarTodoConfirmando }, "Borrar todos los datos")));
}

// Descarga todos los datos en un archivo mi-coach-AAAA-MM-DD.json.
function exportar() {
  const archivo = new Blob([JSON.stringify(estado, null, 1)], { type: "application/json" });
  const url = URL.createObjectURL(archivo);
  const enlace = h("a", { href: url, download: `mi-coach-${hoyTexto()}.json` });
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Comprueba que el archivo parece una copia de Mi Coach. Devuelve el problema o "" si está bien.
function problemaDeCopia(d) {
  const esFecha = (f) => typeof f === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f);
  const esObjeto = (x) => x && typeof x === "object" && !Array.isArray(x);
  if (!esObjeto(d) || !Array.isArray(d.entrenos)) return "no tiene la lista de entrenos.";
  if (d.entrenos.some((e) => !esObjeto(e) || !e.id || !esFecha(e.fecha) || !esObjeto(e.plan))) return "hay entrenos incompletos.";
  if (d.carreras != null && (!Array.isArray(d.carreras) || d.carreras.some((c) => !esObjeto(c) || !c.id || !esFecha(c.fecha)))) return "hay carreras incompletas.";
  if (d.ajustes != null && !esObjeto(d.ajustes)) return "los ajustes no son válidos.";
  if (d.fases != null && !esObjeto(d.fases)) return "las fases no son válidas.";
  if (d.objetivos != null && !Array.isArray(d.objetivos)) return "los objetivos no son válidos.";
  return "";
}

async function importar(ev) {
  const archivo = ev.target.files[0];
  ev.target.value = ""; // así se puede volver a elegir el mismo archivo
  if (!archivo) return;
  let datos;
  try {
    datos = JSON.parse(await archivo.text());
  } catch {
    alert("No se puede importar: el archivo no es una copia de Mi Coach (no es un JSON válido).");
    return;
  }
  const problema = problemaDeCopia(datos);
  if (problema) {
    alert(`No se puede importar: ${problema}`);
    return;
  }
  const resumen = `${datos.entrenos.length} entrenos y ${datos.carreras?.length || 0} carreras`;
  if (!confirm(`La copia "${archivo.name}" tiene ${resumen}.\n\nSe reemplazarán TODOS los datos actuales. ¿Seguir?`)) return;
  reemplazarDatos(datos);
  aviso = `Copia importada: ${resumen}.`;
  pintar();
}

function quitarEjemplo() {
  if (!confirm("¿Borrar los entrenos, carreras y fases de ejemplo? Lo que hayas creado tú se queda.")) return;
  const n = borrarEjemplo();
  aviso = `Datos de ejemplo borrados (${n}).`;
  pintar();
}

function borrarTodoConfirmando() {
  if (!confirm("¿Borrar TODOS los datos (entrenos, carreras, objetivos y ajustes)? No se puede deshacer.\n\nSi quieres guardarlos, exporta antes una copia.")) return;
  borrarTodo();
  aviso = "Se han borrado todos los datos.";
  pintar();
}
