// Carreras: elegir qué añadir en un día y cuadro para crear, editar y borrar carreras.
import { estado, guardarCarrera, borrarCarrera, nuevoId } from "./estado.js";
import { fechaLarga } from "./fechas.js";
import { h } from "./utiles.js";
import { mostrar, cerrar, cabecera } from "./dialogo.js";
import { abrirEntreno } from "./entreno.js";

// Al tocar un día: ¿entreno o carrera?
export function elegirQueAnadir(fecha, alCambiar) {
  mostrar(h("div", { class: "form-entreno" },
    cabecera("¿Qué quieres añadir?"),
    h("p", { class: "dialogo-fecha" }, fechaLarga(fecha)),
    h("div", { class: "elegir" },
      h("button", { type: "button", onclick: () => abrirEntreno({ fecha }, alCambiar) }, "Entreno"),
      h("button", { type: "button", class: "boton-acento", onclick: () => abrirCarrera({ fecha }, alCambiar) }, "🏆 Carrera"))));
}

export function abrirCarrera({ id, fecha }, alCambiar) {
  const existente = id ? estado.carreras.find((c) => c.id === id) : null;
  const c = existente ? { ...existente } : { id: nuevoId(), fecha, nombre: "", prioridad: "B", km: null };
  const campo = (texto, input) => h("label", { class: "campo" }, h("span", {}, texto), input);

  const form = h("form", { class: "form-entreno" },
    cabecera(existente ? "Editar carrera" : "Nueva carrera"),
    h("p", { class: "dialogo-fecha" }, fechaLarga(c.fecha)),
    campo("Nombre", h("input", { name: "nombre", value: c.nombre, placeholder: "Ej.: Media maratón", required: true })),
    h("div", { class: "fila-2" },
      campo("Fecha", h("input", { type: "date", name: "fecha", value: c.fecha, required: true })),
      campo("Prioridad", h("select", { name: "prioridad" },
        ["A", "B", "C"].map((p) => h("option", { value: p, selected: p === c.prioridad }, p))))),
    campo("Distancia (km, opcional)", h("input", { type: "number", name: "km", min: "0", step: "0.1", inputmode: "decimal", value: c.km || "" })),
    h("footer", { class: "dialogo-pie" },
      existente && h("button", { type: "button", class: "boton-peligro", onclick: borrar }, "Borrar"),
      h("span", { class: "hueco" }),
      h("button", { type: "button", class: "boton-secundario", onclick: cerrar }, "Cancelar"),
      h("button", { type: "submit" }, "Guardar")));

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const d = new FormData(form);
    guardarCarrera({
      ...c,
      nombre: d.get("nombre").trim(),
      fecha: d.get("fecha"),
      prioridad: d.get("prioridad"),
      km: d.get("km") ? Number(d.get("km")) : null,
    });
    cerrar();
    alCambiar();
  });

  function borrar() {
    if (!confirm(`¿Borrar la carrera "${c.nombre}"? No se puede deshacer.`)) return;
    borrarCarrera(c.id);
    cerrar();
    alCambiar();
  }

  mostrar(form);
}
