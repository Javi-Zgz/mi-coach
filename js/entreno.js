// Cuadro para crear, editar, duplicar y borrar un entreno, con su constructor de bloques.
import { estado, guardarEntreno, borrarEntreno, nuevoId } from "./estado.js";
import { DEPORTES, LISTA_DEPORTES } from "./deportes.js";
import { fechaLarga } from "./fechas.js";
import { h, poner, formatoDuracion, formatoKm, redondear } from "./utiles.js";
import { mostrar, cerrar, cabecera } from "./dialogo.js";
import { TIPOS, COLOR_ZONA, nuevoBloque, totalesBloques, dibujoBarras } from "./bloques.js";
import { cargaPlan, cargaHecha } from "./calculos.js";

const num = (v) => (v === "" || v === null ? 0 : Number(v));

// Abre el cuadro. Si recibe un id, edita ese entreno; si no, crea uno nuevo en "fecha".
export function abrirEntreno({ id, fecha }, alCambiar) {
  const existente = id ? estado.entrenos.find((e) => e.id === id) : null;
  const e = existente
    ? structuredClone(existente)
    : { id: nuevoId(), fecha, deporte: "correr", titulo: "", descripcion: "", bloques: [],
        plan: { min: 0, km: 0 }, hecho: null, comentario: "", esfuerzo: null };

  // Copia de trabajo de los bloques: se edita aquí y se guarda al pulsar "Guardar".
  const bloques = structuredClone(e.bloques || []);

  // Campo con su etiqueta.
  const campo = (texto, input) => h("label", { class: "campo" }, h("span", {}, texto), input);
  const numero = (name, valor, paso = "1") =>
    h("input", { type: "number", name, min: "0", step: paso, inputmode: "decimal", value: valor || "" });

  const cajaBloques = h("div", { class: "bloques" });
  const cajaDibujo = h("div", { class: "dibujo" });
  const totalTexto = h("p", { class: "bloques-total" });
  const fechaDuplicar = h("input", { type: "date", "aria-label": "Fecha de la copia", value: e.fecha });
  const filaDuplicar = h("div", { class: "duplicar", hidden: true },
    fechaDuplicar,
    h("button", { type: "button", class: "boton-secundario", onclick: duplicar }, "Duplicar aquí"));

  // Lo hecho. En un entreno planificado y aún sin hacer, se oculta tras el botón "Marcar como hecho".
  const pendiente = Boolean(existente) && !e.hecho?.min;
  const cajaHecho = h("fieldset", { hidden: pendiente },
    h("legend", {}, existente ? "Hecho" : "Hecho (opcional)"),
    h("div", { class: "fila-2" },
      campo("Duración (min)", numero("hechoMin", e.hecho?.min)),
      campo("Distancia (km)", numero("hechoKm", e.hecho?.km, "0.1"))),
    campo("Pulso medio (ppm, opcional)", numero("hechoPulso", e.hecho?.pulsoMedio)));
  const botonHecho = pendiente
    ? h("button", { type: "button", class: "boton-secundario", onclick: marcarHecho }, "✓ Marcar como hecho")
    : null;

  const form = h("form", { class: "form-entreno" },
    cabecera(existente ? "Editar entreno" : "Nuevo entreno"),
    h("p", { class: "dialogo-fecha" }, fechaLarga(e.fecha)),
    h("div", { class: "fila-2" },
      campo("Deporte", h("select", { name: "deporte", onchange: actualizarDibujo },
        LISTA_DEPORTES.map((d) => h("option", { value: d, selected: d === e.deporte }, DEPORTES[d].nombre)))),
      campo("Fecha", h("input", { type: "date", name: "fecha", value: e.fecha, required: true }))),
    campo("Título", h("input", { name: "titulo", value: e.titulo, placeholder: "Ej.: Rodaje suave", required: true })),
    campo("Descripción", h("textarea", { name: "descripcion", rows: "2" }, e.descripcion)),
    h("fieldset", {},
      h("legend", {}, "Bloques"),
      cajaDibujo, totalTexto, cajaBloques),
    h("fieldset", {},
      h("legend", {}, "Planificado"),
      h("div", { class: "fila-2" },
        campo("Duración (min)", numero("planMin", e.plan.min)),
        campo("Distancia (km)", numero("planKm", e.plan.km, "0.1")))),
    botonHecho,
    cajaHecho,
    // Si ya está hecho: dos columnas, planificado frente a hecho.
    existente?.hecho?.min ? tablaComparar(existente) : null,
    campo("Comentario: cómo te sentiste", h("textarea", { name: "comentario", rows: "2" }, e.comentario || "")),
    campo("Esfuerzo percibido (1 = muy suave, 10 = máximo)", h("select", { name: "esfuerzo" },
      h("option", { value: "" }, "—"),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => h("option", { value: n, selected: n === e.esfuerzo }, n)))),
    existente && filaDuplicar,
    h("footer", { class: "dialogo-pie" },
      existente && h("button", { type: "button", class: "boton-peligro", onclick: borrar }, "Borrar"),
      existente?.hecho?.archivo && h("button", { type: "button", class: "boton-secundario", onclick: quitarArchivo,
        title: existente.hecho.archivo }, "Quitar archivo"),
      existente && h("button", { type: "button", class: "boton-secundario",
        onclick: () => { filaDuplicar.hidden = !filaDuplicar.hidden; } }, "Duplicar en otro día"),
      h("span", { class: "hueco" }),
      h("button", { type: "button", class: "boton-secundario", onclick: cerrar }, "Cancelar"),
      h("button", { type: "submit" }, "Guardar")));

  // ---------- Constructor de bloques ----------

  // Vuelve a pintar la lista (al añadir, mover o borrar). Al escribir solo se repinta el dibujo.
  function pintarBloques() {
    poner(cajaBloques,
      bloques.map((b, i) => filaBloque(b, i, bloques)),
      h("div", { class: "bloques-anadir" },
        Object.keys(TIPOS).map((t) => botonAnadir(TIPOS[t], () => bloques.push(nuevoBloque(t)))),
        botonAnadir("Repetir N veces", () => bloques.push(nuevoBloque("repetir")))));
    actualizarDibujo();
  }

  function botonAnadir(texto, accion) {
    return h("button", { type: "button", class: "boton-secundario boton-mini",
      onclick: () => { accion(); pintarBloques(); } }, "+ " + texto);
  }

  // Botones subir / bajar / borrar (sin arrastrar, para que funcione con el dedo).
  function controles(lista, i) {
    const mover = (paso) => {
      [lista[i], lista[i + paso]] = [lista[i + paso], lista[i]];
      pintarBloques();
    };
    return h("span", { class: "bloque-botones" },
      h("button", { type: "button", class: "boton-mini-icono", "aria-label": "Subir", disabled: i === 0, onclick: () => mover(-1) }, "↑"),
      h("button", { type: "button", class: "boton-mini-icono", "aria-label": "Bajar", disabled: i === lista.length - 1, onclick: () => mover(1) }, "↓"),
      h("button", { type: "button", class: "boton-mini-icono", "aria-label": "Borrar bloque",
        onclick: () => { lista.splice(i, 1); pintarBloques(); } }, "✕"));
  }

  function filaBloque(b, i, lista) {
    if (b.tipo === "repetir") {
      return h("div", { class: "bloque repetir" },
        h("div", { class: "bloque-fila" },
          h("label", { class: "repetir-veces" }, "Repetir ",
            h("input", { type: "number", min: "1", max: "50", value: b.veces, inputmode: "numeric",
              oninput: (ev) => { b.veces = Math.max(1, Number(ev.target.value) || 1); actualizarDibujo(); } }),
            " veces"),
          controles(lista, i)),
        b.bloques.map((hijo, k) => filaBloque(hijo, k, b.bloques)),
        h("div", { class: "bloques-anadir" },
          ["trabajo", "recuperacion"].map((t) => botonAnadir(TIPOS[t], () => b.bloques.push(nuevoBloque(t))))));
    }
    const cambiar = (clave, convertir) => (ev) => { b[clave] = convertir(ev.target.value); actualizarDibujo(); };
    return h("div", { class: "bloque", style: `border-left-color:${COLOR_ZONA[b.zona] || COLOR_ZONA[1]}` },
      h("div", { class: "bloque-fila" },
        h("select", { "aria-label": "Tipo de bloque", onchange: cambiar("tipo", String) },
          Object.entries(TIPOS).map(([k, t]) => h("option", { value: k, selected: k === b.tipo }, t))),
        controles(lista, i)),
      h("div", { class: "bloque-fila" },
        h("input", { type: "number", min: "0", step: "any", inputmode: "decimal", class: "bloque-valor",
          "aria-label": "Cantidad", value: b.valor, oninput: cambiar("valor", Number) }),
        h("select", { "aria-label": "Unidad", onchange: cambiar("modo", String) },
          h("option", { value: "min", selected: b.modo !== "km" }, "min"),
          h("option", { value: "km", selected: b.modo === "km" }, "km")),
        h("select", { "aria-label": "Zona",
            onchange: (ev) => {
              b.zona = Number(ev.target.value);
              ev.target.closest(".bloque").style.borderLeftColor = COLOR_ZONA[b.zona];
              actualizarDibujo();
            } },
          [1, 2, 3, 4, 5].map((z) => h("option", { value: z, selected: z === b.zona }, "Z" + z))),
        h("input", { class: "bloque-nota", placeholder: "Nota (opcional)", "aria-label": "Nota",
          value: b.nota || "", oninput: (ev) => { b.nota = ev.target.value; } })));
  }

  // Repinta el dibujo y calcula solos la duración total, los km y la carga planificada.
  function actualizarDibujo() {
    const deporte = form.elements.deporte.value;
    const t = totalesBloques(bloques, deporte);
    const conBloques = t.min > 0;
    poner(cajaDibujo, dibujoBarras(bloques, deporte));
    totalTexto.textContent = conBloques
      ? `Total: ${formatoDuracion(t.min)}${t.km ? " · " + formatoKm(t.km) : ""} · ${redondear(t.carga)} pc planificados`
      : "Añade bloques para dibujar el entreno, o escribe la duración a mano abajo.";
    const inMin = form.elements.planMin;
    const inKm = form.elements.planKm;
    inMin.readOnly = conBloques;
    if (conBloques) inMin.value = Math.round(t.min);
    inKm.readOnly = t.km > 0;
    if (t.km > 0) inKm.value = Math.round(t.km * 10) / 10;
  }

  // ---------- Guardar, duplicar y borrar ----------

  // Lee el formulario y devuelve el entreno (o null si falta la duración).
  function leer() {
    const d = new FormData(form);
    const hechoMin = num(d.get("hechoMin"));
    const hechoKm = num(d.get("hechoKm"));
    const planMin = num(d.get("planMin"));
    const hechoPulso = num(d.get("hechoPulso"));
    if (!planMin && !hechoMin) {
      alert("Pon al menos la duración planificada (o bloques) o la hecha.");
      return null;
    }
    return {
      ...e,
      deporte: d.get("deporte"),
      fecha: d.get("fecha"),
      titulo: d.get("titulo").trim(),
      descripcion: d.get("descripcion").trim(),
      bloques: structuredClone(bloques),
      plan: { min: planMin, km: num(d.get("planKm")) },
      // Si hay duración o distancia hecha, se guarda (conservando pulso u otros datos que ya tuviera).
      hecho: hechoMin || hechoKm
        ? { ...(e.hecho || {}), min: hechoMin, km: hechoKm, pulsoMedio: hechoPulso || null }
        : null,
      comentario: d.get("comentario").trim(),
      esfuerzo: d.get("esfuerzo") ? Number(d.get("esfuerzo")) : null,
    };
  }

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const entreno = leer();
    if (!entreno) return;
    guardarEntreno(entreno);
    cerrar();
    alCambiar();
  });

  // Copia el entreno (tal como está en el formulario) a otra fecha, sin lo hecho.
  function duplicar() {
    if (!fechaDuplicar.value) return alert("Elige la fecha de la copia.");
    const entreno = leer();
    if (!entreno) return;
    guardarEntreno({ ...entreno, id: nuevoId(), fecha: fechaDuplicar.value, hecho: null, comentario: "", esfuerzo: null });
    cerrar();
    alCambiar();
  }

  // Muestra los campos de lo hecho, rellenos con lo planificado para que solo haya que retocarlos.
  function marcarHecho(ev) {
    ev.currentTarget.remove();
    cajaHecho.hidden = false;
    const el = form.elements;
    el.hechoMin.value ||= el.planMin.value;
    el.hechoKm.value ||= el.planKm.value;
    el.hechoMin.focus();
  }

  // Borra los datos hechos que vinieron del archivo. Si el entreno solo existía por el archivo, lo borra.
  function quitarArchivo() {
    const soloArchivo = !existente.plan?.min;
    const pregunta = soloArchivo
      ? "Este entreno solo existe por el archivo. ¿Borrarlo del calendario?"
      : "¿Quitar los datos que vinieron del archivo? Lo planificado se queda.";
    if (!confirm(pregunta)) return;
    if (soloArchivo) borrarEntreno(e.id);
    else guardarEntreno({ ...existente, hecho: null });
    cerrar();
    alCambiar();
  }

  function borrar() {
    if (!confirm(`¿Borrar "${e.titulo}"? No se puede deshacer.`)) return;
    borrarEntreno(e.id);
    cerrar();
    alCambiar();
  }

  mostrar(form);
  pintarBloques();
}

// Tabla de dos columnas: planificado / hecho.
function tablaComparar(e) {
  const p = e.plan || {};
  const x = e.hecho;
  const fila = (nombre, plan, hecho) =>
    h("tr", {}, h("th", {}, nombre), h("td", {}, plan || "—"), h("td", {}, hecho || "—"));
  const ppm = (v) => (v ? `${Math.round(v)} ppm` : "");
  return h("table", { class: "comparar" },
    h("thead", {}, h("tr", {}, h("th", {}), h("th", {}, "Planificado"), h("th", {}, "Hecho"))),
    h("tbody", {},
      fila("Duración", p.min ? formatoDuracion(p.min) : "", formatoDuracion(x.min)),
      fila("Distancia", formatoKm(p.km), formatoKm(x.km)),
      fila("Pulso medio", "", ppm(x.pulsoMedio)),
      fila("Pulso máximo", "", ppm(x.pulsoMax)),
      fila("Potencia media", "", x.potencia ? `${Math.round(x.potencia)} W` : ""),
      fila("Desnivel", "", x.desnivel ? `${Math.round(x.desnivel)} m` : ""),
      fila("Puntos de carga", p.min ? `${redondear(cargaPlan(e))} pc` : "", `${redondear(cargaHecha(e, estado.ajustes))} pc`),
      x.zonas?.some((m) => m > 0)
        ? h("tr", {}, h("th", {}, "Minutos por zona"), h("td", { colspan: "2" }, barrasZonas(x.zonas)))
        : null));
}

// Una barrita por zona de pulso (con su color), larga según los minutos.
function barrasZonas(zonas) {
  const max = Math.max(...zonas);
  return h("div", { class: "zonas" },
    zonas.map((m, i) => h("div", { class: "zona-fila" },
      h("span", {}, "Z" + (i + 1)),
      h("span", { class: "zona-barra" }, h("span", { style: `width:${(m / max) * 100}%;background:${COLOR_ZONA[i + 1]}` })),
      h("span", {}, `${Math.round(m)} min`))));
}
