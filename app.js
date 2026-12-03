// Punto de entrada: carga los datos guardados y muestra Inicio.
// La barra de navegación cambia de sección.
import { cargar } from "./js/estado.js";
import { iniciarInicio } from "./js/inicio.js";
import { iniciarCalendario } from "./js/calendario.js";
import { iniciarAjustes } from "./js/ajustes.js";
import { iniciarGraficas } from "./js/graficas.js";

const VISTAS = { inicio: iniciarInicio, calendario: iniciarCalendario, graficas: iniciarGraficas, ajustes: iniciarAjustes };
const vista = document.getElementById("vista");

// Pinta una sección y marca su botón como activo.
function ir(nombre) {
  for (const boton of document.querySelectorAll(".nav-boton[data-vista]")) {
    const activo = boton.dataset.vista === nombre;
    boton.classList.toggle("activo", activo);
    if (activo) boton.setAttribute("aria-current", "page");
    else boton.removeAttribute("aria-current");
  }
  VISTAS[nombre](vista);
  window.scrollTo(0, 0);
}

document.querySelector(".nav").addEventListener("click", (ev) => {
  const boton = ev.target.closest(".nav-boton[data-vista]");
  if (boton && !boton.disabled) ir(boton.dataset.vista);
});

cargar();
ir("inicio");
