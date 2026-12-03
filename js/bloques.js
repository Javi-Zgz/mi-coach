// Bloques de un entreno: cálculos (duración, km, carga) y dibujo de barras en SVG.
// Un bloque normal: { tipo, modo: "min" | "km", valor, zona: 1-5, nota }
// Un bloque "repetir": { tipo: "repetir", veces, bloques: [bloques normales] }

// Colores de las zonas (de la ficha), de la más suave (Z1) a la más intensa (Z5).
export const COLOR_ZONA = [null, "#CDEBD8", "#8FD3A8", "#F7D560", "#F59E5B", "#E5484D"];
// Intensidad de cada zona para los puntos de carga planificados (ficha, sección 6).
export const INTENSIDAD_ZONA = [0, 0.65, 0.78, 0.88, 0.97, 1.05];

export const TIPOS = {
  calentamiento: "Calentamiento",
  trabajo: "Trabajo",
  recuperacion: "Recuperación",
  enfriamiento: "Enfriamiento",
};

// Ritmo razonable (minutos por km) para estimar cuánto dura un bloque por distancia.
const RITMO = { correr: 5.5, bici: 2.2, nadar: 20, fuerza: 6, otro: 6 };

// Valores al añadir un bloque nuevo: [cantidad en min, zona].
const POR_DEFECTO = { calentamiento: [15, 1], trabajo: [5, 4], recuperacion: [2, 1], enfriamiento: [10, 1] };

export function nuevoBloque(tipo) {
  if (tipo === "repetir") {
    return { tipo, veces: 4, bloques: [nuevoBloque("trabajo"), nuevoBloque("recuperacion")] };
  }
  const [valor, zona] = POR_DEFECTO[tipo];
  return { tipo, modo: "min", valor, zona, nota: "" };
}

export function minutosBloque(b, deporte) {
  const valor = Number(b.valor) || 0;
  return b.modo === "km" ? valor * (RITMO[deporte] || 6) : valor;
}

// Lista plana: cada "repetir" se despliega tantas veces como diga.
export function desplegar(bloques = []) {
  const plana = [];
  for (const b of bloques) {
    if (b.tipo === "repetir") {
      for (let i = 0; i < (Number(b.veces) || 0); i++) plana.push(...(b.bloques || []));
    } else plana.push(b);
  }
  return plana;
}

const zonaValida = (z) => Math.min(5, Math.max(1, Number(z) || 1));

// Duración total (min), km de los bloques por distancia y puntos de carga planificados.
export function totalesBloques(bloques, deporte) {
  let min = 0, km = 0, carga = 0;
  for (const b of desplegar(bloques)) {
    const m = minutosBloque(b, deporte);
    min += m;
    if (b.modo === "km") km += Number(b.valor) || 0;
    carga += (m / 60) * INTENSIDAD_ZONA[zonaValida(b.zona)] ** 2 * 100;
  }
  return { min, km, carga };
}

// Dibujo de barras: ancho = duración, alto y color = zona. Devuelve null si no hay nada que dibujar.
export function dibujoBarras(bloques, deporte, { mini = false } = {}) {
  const partes = desplegar(bloques)
    .map((b) => ({ min: minutosBloque(b, deporte), zona: zonaValida(b.zona) }))
    .filter((p) => p.min > 0);
  const total = partes.reduce((s, p) => s + p.min, 0);
  if (!total) return null;

  const ancho = 300, alto = mini ? 20 : 70;
  let x = 0;
  const rects = partes.map((p) => {
    const w = (p.min / total) * ancho;
    const hz = alto * (0.12 + 0.176 * p.zona); // Z1 bajita ... Z5 a toda altura
    const r = `<rect x="${x.toFixed(2)}" y="${(alto - hz).toFixed(2)}" width="${Math.max(w - 0.8, 0.4).toFixed(2)}" height="${hz.toFixed(2)}" fill="${COLOR_ZONA[p.zona]}"><title>Z${p.zona} · ${Math.round(p.min)} min</title></rect>`;
    x += w;
    return r;
  });
  // Solo metemos números y colores nuestros en el SVG (nunca texto escrito por la persona).
  const svg = `<svg viewBox="0 0 ${ancho} ${alto}" preserveAspectRatio="none" aria-hidden="true">${rects.join("")}</svg>`;
  const span = document.createElement("span");
  span.className = "barras" + (mini ? " mini" : "");
  span.innerHTML = svg;
  return span;
}
