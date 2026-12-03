// Deportes con su nombre, color e icono (iconos sencillos dibujados en SVG por nosotros).

const trazo = (d) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const DEPORTES = {
  correr: {
    nombre: "Correr",
    color: "#F97316",
    icono: trazo('<circle cx="14" cy="4" r="2"/><path d="M8 21l3-6 3 2v4M6 12l3-3 4 1 3 3h3M11 15l1-5"/>'),
  },
  bici: {
    nombre: "Bici",
    color: "#0F766E",
    icono: trazo('<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="M6 16l4-7h5l3 7M10 9l2 7M14 5h3"/>'),
  },
  nadar: {
    nombre: "Nadar",
    color: "#0EA5E9",
    icono: trazo('<circle cx="17" cy="6" r="2"/><path d="M3 17c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0M6 13l5-4 3 3"/>'),
  },
  fuerza: {
    nombre: "Fuerza",
    color: "#64748B",
    icono: trazo('<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>'),
  },
  otro: {
    nombre: "Otro",
    color: "#94A3B8",
    icono: trazo('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'),
  },
};

export const LISTA_DEPORTES = Object.keys(DEPORTES);
