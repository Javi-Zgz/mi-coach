// Datos de ejemplo: 4 semanas de un triatleta amateur alrededor de hoy
// y 14 semanas de historia antes (solo entrenos hechos) para las gráficas y la forma.
// Se generan con fechas relativas a hoy para que siempre se vean "actuales".
import { aTexto, lunesDe, sumarDias } from "./fechas.js";

// Semana tipo: [día (0 = lunes), deporte, título, minutos, km]
const SEMANA_TIPO = [
  [0, "fuerza", "Fuerza general", 40, 0],
  [1, "correr", "Series en pista", 55, 10],
  [2, "nadar", "Técnica en piscina", 45, 2],
  [3, "bici", "Rodillo con cambios de ritmo", 60, 28],
  [4, "nadar", "Resistencia aeróbica", 50, 2.5],
  [5, "bici", "Salida larga", 150, 70],
  [6, "correr", "Rodaje largo", 80, 14],
];

// Bloques de algunos entrenos de la semana tipo (por título).
// b(tipo, cantidad, zona, "min" | "km") crea un bloque; rep(veces, ...bloques) los repite.
const b = (tipo, valor, zona, modo = "min") => ({ tipo, modo, valor, zona, nota: "" });
const rep = (veces, ...bloques) => ({ tipo: "repetir", veces, bloques });

export const BLOQUES_EJEMPLO = {
  // 15 + 4 × (5 + 2) + 12 = 55 min
  "Series en pista": [b("calentamiento", 15, 1), rep(4, b("trabajo", 5, 4), b("recuperacion", 2, 1)), b("enfriamiento", 12, 1)],
  // 15 + 3 × (8 + 4) + 9 = 60 min
  "Rodillo con cambios de ritmo": [b("calentamiento", 15, 2), rep(3, b("trabajo", 8, 3), b("recuperacion", 4, 2)), b("enfriamiento", 9, 1)],
  // Por distancia: 0,5 + 4 × 0,4 + 0,4 = 2,5 km (≈ 50 min a 2 min cada 100 m)
  "Resistencia aeróbica": [b("calentamiento", 0.5, 1, "km"), rep(4, b("trabajo", 0.4, 2, "km")), b("enfriamiento", 0.4, 1, "km")],
  // 20 + 110 + 20 = 150 min
  "Salida larga": [b("calentamiento", 20, 1), b("trabajo", 110, 2), b("enfriamiento", 20, 1)],
};

// Proporción hecha / planificada para cada entreno pasado (null = no se hizo).
// Así salen todos los colores: verde, amarillo, naranja y rojo.
const PROPORCIONES = [1, 0.95, 1.1, 0.7, 1, 1.3, 0.4, null, 1.6, 1.05, 0.9, 0.6, 1, 1.15];

// Pulso medio (ppm) de cada entreno de la semana tipo cuando se hace y, en los que "vienen
// del reloj", reparto de sus minutos por zona (Z1..Z5). Fuerza no lleva pulso: cuenta su esfuerzo.
const PULSO_EJEMPLO = {
  "Series en pista": { pulso: 150, reparto: [0.35, 0.2, 0.1, 0.3, 0.05] },
  "Técnica en piscina": { pulso: 122 },
  "Rodillo con cambios de ritmo": { pulso: 141, reparto: [0.25, 0.3, 0.4, 0.05, 0] },
  "Resistencia aeróbica": { pulso: 125 },
  "Salida larga": { pulso: 131, reparto: [0.2, 0.7, 0.1, 0, 0] },
  "Rodaje largo": { pulso: 137 },
};

// Datos de pulso de un entreno de ejemplo hecho: { pulsoMedio, zonas? } (o {} si no lleva pulso).
// "semilla" (un número) mueve un poco el pulso para que no salgan todos iguales.
export function pulsoEjemplo(titulo, min, semilla = 0) {
  const p = PULSO_EJEMPLO[titulo];
  if (!p) return {};
  const datos = { pulsoMedio: p.pulso + (semilla % 3) - 1 };
  if (p.reparto) datos.zonas = p.reparto.map((x) => Math.round(min * x * 10) / 10);
  return datos;
}

// ---------- Historia: 14 semanas antes de las 4 de arriba ----------
// Así la condición física no empieza en cero y la forma de hoy sale realista.

// Horas de cada semana (de la más antigua a la más reciente): sube 3 semanas y descansa 1.
const HORAS_HISTORIA = [3.5, 4.5, 5.5, 3, 5, 6, 7, 4, 6, 7, 8, 4.5, 7, 8];
// Sesiones de la semana: [día, deporte, título, parte de las horas, pulso medio (null = sin pulso)]
const SESIONES_HISTORIA = [
  [0, "fuerza", "Fuerza general", 0.08, null],
  [1, "correr", "Series", 0.12, 154],
  [2, "nadar", "Técnica en piscina", 0.1, 128],
  [3, "bici", "Rodillo", 0.14, 146],
  [4, "nadar", "Resistencia aeróbica", 0.08, 132],
  [5, "bici", "Salida larga", 0.3, 136],
  [6, "correr", "Rodaje largo", 0.18, 143],
];
const RITMO = { correr: 5.5, bici: 2.2, nadar: 20 }; // minutos por km
// Algunos entrenos traen minutos por zona (como si vinieran del reloj): reparto Z1..Z5.
const REPARTO = { Series: [0.35, 0.2, 0.1, 0.3, 0.05], Rodillo: [0.25, 0.3, 0.4, 0.05, 0] };
// Pequeñas diferencias entre lo hecho y lo planificado (casi todo verde).
const VARIACION = [1, 0.95, 1.05, 0.9, 1.1, 1, 0.97];

// Devuelve { entrenos, fases } de las 14 semanas anteriores al lunes "primerLunes" (Date).
export function historiaEjemplo(primerLunes) {
  const entrenos = [];
  const fases = {};
  HORAS_HISTORIA.forEach((horas, i) => {
    const lunes = sumarDias(primerLunes, (i - HORAS_HISTORIA.length) * 7);
    fases[aTexto(lunes)] = i % 4 === 3 ? "descanso" : i < 8 ? "base" : "construir";
    SESIONES_HISTORIA.forEach(([dia, deporte, titulo, parte, pulso], j) => {
      const plan = Math.max(10, Math.round((horas * 60 * parte) / 5) * 5);
      const min = Math.round(plan * VARIACION[(i + j) % VARIACION.length]);
      const km = (m) => (RITMO[deporte] ? Math.round((m / RITMO[deporte]) * 10) / 10 : 0);
      const hecho = { min, km: km(min) };
      if (pulso) hecho.pulsoMedio = pulso + ((i + j) % 3) - 1;
      if (REPARTO[titulo]) hecho.zonas = REPARTO[titulo].map((p) => Math.round(min * p * 10) / 10);
      entrenos.push({
        id: `ej-h${i}-${dia}`,
        fecha: aTexto(sumarDias(lunes, dia)), deporte, titulo,
        descripcion: "", bloques: [],
        plan: { min: plan, km: km(plan) },
        hecho,
        comentario: "",
        esfuerzo: pulso ? null : 6,
      });
    });
  });
  return { entrenos, fases };
}

export function datosEjemplo() {
  const hoy = new Date();
  const hoyT = aTexto(hoy);
  const primerLunes = sumarDias(lunesDe(hoy), -14);
  const entrenos = [];
  let n = 0;

  for (let semana = 0; semana < 4; semana++) {
    const lunes = sumarDias(primerLunes, semana * 7);
    for (const [dia, deporte, titulo, min, km] of SEMANA_TIPO) {
      const fecha = aTexto(sumarDias(lunes, dia));
      let hecho = null;
      if (fecha < hoyT) {
        const p = PROPORCIONES[n++ % PROPORCIONES.length];
        if (p !== null) {
          const minHecho = Math.round(min * p);
          hecho = { min: minHecho, km: Math.round(km * p * 10) / 10, ...pulsoEjemplo(titulo, minHecho, semana + dia) };
        }
      }
      entrenos.push({
        id: `ej-${semana}-${dia}`,
        fecha, deporte, titulo,
        descripcion: "",
        bloques: structuredClone(BLOQUES_EJEMPLO[titulo] || []),
        plan: { min, km },
        hecho,
        comentario: "",
        esfuerzo: hecho && !hecho.pulsoMedio ? 6 : null, // sin pulso (fuerza) cuenta el esfuerzo
      });
    }
  }

  // Un entreno hecho sin planificar (azul): un trote suave el miércoles pasado.
  entrenos.push({
    id: "ej-extra",
    fecha: aTexto(sumarDias(primerLunes, 9)),
    deporte: "correr",
    titulo: "Trote suave con amigos",
    descripcion: "",
    bloques: [],
    plan: { min: 0, km: 0 },
    hecho: { min: 35, km: 6, pulsoMedio: 138 },
    comentario: "",
    esfuerzo: null,
  });

  const historia = historiaEjemplo(primerLunes);
  entrenos.push(...historia.entrenos);

  return {
    version: 4,
    ajustes: { nombre: "Deportista", pulsoUmbral: 165, pulsoMax: 188 },
    entrenos,
    // Fase de cada semana, guardada con la fecha de su lunes.
    fases: {
      ...historia.fases,
      [aTexto(primerLunes)]: "base",
      [aTexto(sumarDias(primerLunes, 7))]: "construir",
      [aTexto(sumarDias(primerLunes, 14))]: "construir",
      [aTexto(sumarDias(primerLunes, 21))]: "descanso",
    },
    carreras: [
      { id: "car-b", fecha: aTexto(sumarDias(lunesDe(hoy), 13)), nombre: "Triatlón sprint local", prioridad: "B", km: null },
      { id: "car-a", fecha: aTexto(sumarDias(lunesDe(hoy), 34)), nombre: "10 km de la ciudad", prioridad: "A", km: 10 },
    ],
    objetivos: [],
  };
}
