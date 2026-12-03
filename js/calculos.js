// Cálculos de la ficha: puntos de carga, cumplimiento, zonas de pulso y estado de forma.
import { totalesBloques } from "./bloques.js";
import { aTexto, deTexto, sumarDias } from "./fechas.js";

// Puntos de carga planificados. Con bloques: se suma cada bloque con la intensidad de su zona
// (Z1 0,65 · Z2 0,78 · Z3 0,88 · Z4 0,97 · Z5 1,05). Sin bloques: esfuerzo 5 → horas × (5 ÷ 7)² × 100.
export function cargaPlan(e) {
  if (e.bloques?.length) {
    const t = totalesBloques(e.bloques, e.deporte);
    if (t.min > 0) return t.carga;
  }
  const horas = (e.plan?.min || 0) / 60;
  return horas * (5 / 7) ** 2 * 100;
}

// Puntos de carga de lo hecho: con pulso, con esfuerzo percibido o, si no hay nada, esfuerzo 5.
export function cargaHecha(e, ajustes) {
  const hecho = e.hecho;
  if (!hecho || !hecho.min) return 0;
  const horas = hecho.min / 60;
  if (hecho.pulsoMedio && ajustes.pulsoUmbral) {
    return horas * (hecho.pulsoMedio / ajustes.pulsoUmbral) ** 2 * 100;
  }
  const esfuerzo = e.esfuerzo || 5;
  return horas * (esfuerzo / 7) ** 2 * 100;
}

// Devuelve el color de cumplimiento de una tarjeta (comparando la duración).
export function cumplimiento(e, hoy) {
  const plan = e.plan?.min || 0;
  const hecho = e.hecho?.min || 0;
  if (!plan && hecho) return "azul"; // hecho sin planificar
  if (!hecho) return e.fecha < hoy && plan ? "rojo" : "gris"; // pasado sin hacer / pendiente
  const r = hecho / plan;
  if (r >= 0.8 && r <= 1.2) return "verde";
  if (r >= 0.5 && r <= 1.5) return "amarillo";
  return "naranja";
}

export const NOMBRE_CUMPLIMIENTO = {
  gris: "Planificado",
  verde: "Cumplido",
  amarillo: "Algo desviado",
  naranja: "Muy desviado",
  rojo: "No hecho",
  azul: "Sin planificar",
};

// ---------- Zonas de pulso ----------

// % del pulso umbral donde empieza cada zona (ficha, Ajustes): Z2 81 %, Z3 90 %, Z4 94 %, Z5 100 %.
const PCT_ZONAS = [81, 90, 94, 100];

// Pulso (ppm) donde empiezan Z2, Z3, Z4 y Z5, calculado a partir del pulso umbral.
export const zonasDesdeUmbral = (umbral) => PCT_ZONAS.map((p) => Math.round((umbral * p) / 100));

// Zona de pulso (1-5). "limites" = [inicio de Z2, Z3, Z4, Z5] en ppm (los de Ajustes)
// o, si es un número, el pulso umbral (y se usan los porcentajes de la ficha).
export function zonaPulso(pulso, limites) {
  const l = Array.isArray(limites) ? limites : zonasDesdeUmbral(limites);
  let zona = 1;
  for (const inicio of l) if (pulso >= inicio) zona++;
  return zona;
}

// Minutos en cada zona a partir de las muestras guardadas de un archivo ({ t en s, pulso }).
// Cada muestra cuenta hasta la siguiente (máx. 30 s, por si hubo una pausa).
export function zonasDeMuestras(muestras, limites) {
  const zonas = [0, 0, 0, 0, 0];
  for (let i = 0; i < muestras.length - 1; i++) {
    const m = muestras[i];
    const seg = Math.min(30, muestras[i + 1].t - m.t);
    if (m.pulso > 0 && seg > 0) zonas[zonaPulso(m.pulso, limites) - 1] += seg / 60;
  }
  return zonas.map((n) => Math.round(n * 10) / 10);
}

// ---------- Condición física, fatiga y forma ----------

// Serie diaria entre dos fechas "AAAA-MM-DD" (las dos incluidas):
// [{ fecha, carga, condicion, fatiga, forma }]. Sirve para Inicio y para las gráficas.
// - carga: puntos de carga hechos ese día (suma de sus entrenos).
// - condicion: media exponencial de 42 días → hoy = ayer + (carga de hoy − ayer) ÷ 42.
// - fatiga: lo mismo, en 7 días.
// - forma: condición de ayer − fatiga de ayer.
// Empieza a contar desde el primer entreno hecho (aunque sea anterior a "desde").
export function serieForma(entrenos, ajustes, desde, hasta) {
  const cargaDia = {};
  for (const e of entrenos) {
    const c = cargaHecha(e, ajustes);
    if (c > 0) cargaDia[e.fecha] = (cargaDia[e.fecha] || 0) + c;
  }
  const primera = Object.keys(cargaDia).sort()[0];
  let dia = deTexto(primera && primera < desde ? primera : desde);
  let condicion = 0, fatiga = 0;
  const serie = [];
  for (let f = aTexto(dia); f <= hasta; dia = sumarDias(dia, 1), f = aTexto(dia)) {
    const carga = cargaDia[f] || 0;
    const forma = condicion - fatiga; // con los valores de ayer
    condicion += (carga - condicion) / 42;
    fatiga += (carga - fatiga) / 7;
    if (f >= desde) serie.push({ fecha: f, carga, condicion, fatiga, forma });
  }
  return serie;
}

// Color de la forma (ficha): positiva = fresco (verde), de 0 a −20 = entrenando (amarillo),
// por debajo de −20 = cargado (rojo).
export function colorForma(forma) {
  if (forma > 0) return "verde";
  if (forma >= -20) return "amarillo";
  return "rojo";
}

export const NOMBRE_FORMA = { verde: "Fresco", amarillo: "Entrenando", rojo: "Cargado" };
