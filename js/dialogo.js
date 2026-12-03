// Cuadro (ventana) compartido por entrenos y carreras.
import { h, poner } from "./utiles.js";

export const dialogo = document.getElementById("dialogo");

// Cerrar al hacer clic en el fondo oscuro (fuera del cuadro). Solo cierra: no afecta al clic siguiente.
// Se exige que el clic empiece y acabe en el fondo: así, seleccionar texto de un campo y soltar
// el ratón fuera del cuadro no lo cierra sin querer.
let empiezaEnFondo = false;
dialogo.addEventListener("pointerdown", (ev) => { empiezaEnFondo = ev.target === dialogo; });
dialogo.addEventListener("click", (ev) => {
  if (ev.target === dialogo && empiezaEnFondo) dialogo.close();
  empiezaEnFondo = false;
});

// Cambia el contenido y lo abre (si ya estaba abierto, solo cambia el contenido).
export function mostrar(contenido) {
  poner(dialogo, contenido);
  if (!dialogo.open) dialogo.showModal();
}

export const cerrar = () => dialogo.close();

// Título con botón de cerrar.
export const cabecera = (titulo) =>
  h("header", { class: "dialogo-cabecera" },
    h("h2", {}, titulo),
    h("button", { type: "button", class: "boton-icono", "aria-label": "Cerrar", onclick: cerrar }, "×"));
