// Estado central de la app y guardado en el navegador (localStorage).
// Todos los cambios pasan por aquí, así sabemos que siempre se guardan.
import { datosEjemplo, historiaEjemplo, pulsoEjemplo, BLOQUES_EJEMPLO } from "./ejemplo.js";
import { zonasDesdeUmbral, zonasDeMuestras } from "./calculos.js";
import { aTexto, deTexto, lunesDe } from "./fechas.js";

const CLAVE = "mi-coach-v1";

// "export let" permite que otros módulos lean siempre el valor actual.
export let estado = null;

export function cargar() {
  try {
    estado = JSON.parse(localStorage.getItem(CLAVE));
  } catch {
    estado = null; // datos estropeados: empezamos de nuevo
  }
  if (!estado || !Array.isArray(estado.entrenos)) {
    estado = datosEjemplo(); // primera vez: datos de ejemplo
    guardar();
  }
  actualizarDatos();
  return estado;
}

// Pone al día datos guardados con versiones anteriores (para que nunca se rompan).
function actualizarDatos() {
  estado.carreras ||= [];
  estado.fases ||= {};
  estado.objetivos ||= [];
  // Los objetivos son { id, texto } (si llega un texto suelto, lo convertimos).
  estado.objetivos = estado.objetivos.filter(Boolean)
    .map((o) => (typeof o === "string" ? { id: nuevoId(), texto: o } : o));
  // Valores por defecto de los ajustes (se cambian en la pantalla Ajustes).
  estado.ajustes ||= { nombre: "Deportista" };
  const a = estado.ajustes;
  a.nombre ||= "Deportista";
  a.pulsoUmbral ||= 165;
  a.pulsoMax ||= 185;
  a.deportes ||= ["correr", "bici", "nadar"];
  a.ritmoUmbral ??= "";
  a.potenciaUmbral ??= null;
  // Zonas: pulso donde empiezan Z2, Z3, Z4 y Z5 (calculadas con el umbral si faltan).
  if (!Array.isArray(a.zonas) || a.zonas.length !== 4) a.zonas = zonasDesdeUmbral(a.pulsoUmbral);
  for (const e of estado.entrenos) e.bloques ||= []; // un entreno sin bloques sigue valiendo
  if ((estado.version || 1) < 2) {
    // Versión 2: los entrenos de ejemplo ya guardados reciben sus bloques.
    for (const e of estado.entrenos) {
      if (String(e.id).startsWith("ej-") && !e.bloques.length && BLOQUES_EJEMPLO[e.titulo]) {
        e.bloques = structuredClone(BLOQUES_EJEMPLO[e.titulo]);
      }
    }
    estado.version = 2;
    guardar();
  }
  if (estado.version < 3) {
    // Versión 3: si aún están los datos de ejemplo, se añaden 14 semanas de historia antes
    // de ellos (solo una vez; los entrenos del usuario no se tocan).
    const ejemplo = estado.entrenos.filter((e) => /^ej-\d/.test(String(e.id))).map((e) => e.fecha).sort();
    const yaEsta = estado.entrenos.some((e) => String(e.id).startsWith("ej-h"));
    if (ejemplo.length && !yaEsta) {
      const historia = historiaEjemplo(lunesDe(deTexto(ejemplo[0])));
      estado.entrenos.push(...historia.entrenos);
      for (const [lunes, fase] of Object.entries(historia.fases)) estado.fases[lunes] ??= fase;
    }
    estado.version = 3;
    guardar();
  }
  if (estado.version < 4) {
    // Versión 4: los entrenos de ejemplo de las 4 semanas ya hechos reciben pulso medio (y algunos,
    // minutos por zona). Solo los que siguen tal cual se crearon: si la persona los ha editado
    // (al guardar se añade "pulsoMedio") o les ha unido un archivo, no se tocan.
    for (const e of estado.entrenos) {
      const m = /^ej-(\d+)-(\d+)$/.exec(String(e.id));
      const claves = e.hecho ? Object.keys(e.hecho).sort().join(",") : "";
      if (!m || claves !== "km,min" || !(e.hecho.min > 0)) continue;
      Object.assign(e.hecho, pulsoEjemplo(e.titulo, e.hecho.min, Number(m[1]) + Number(m[2])));
      if (!e.hecho.pulsoMedio && !e.esfuerzo) e.esfuerzo = 6; // fuerza: cuenta el esfuerzo
    }
    estado.version = 4;
    guardar();
  }
}

let avisadoSinGuardar = false; // para no repetir el mensaje en cada cambio

export function guardar() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(estado));
  } catch {
    // Pasa si el navegador no deja guardar (modo privado estricto) o no le queda espacio.
    if (!avisadoSinGuardar) {
      avisadoSinGuardar = true;
      alert("No se han podido guardar los cambios en este navegador (puede que no le quede espacio o no lo permita). Exporta una copia de seguridad en Ajustes para no perderlos.");
    }
  }
}

export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Crea o actualiza un entreno.
export function guardarEntreno(entreno) {
  const i = estado.entrenos.findIndex((e) => e.id === entreno.id);
  if (i >= 0) estado.entrenos[i] = entreno;
  else estado.entrenos.push(entreno);
  guardar();
}

export function borrarEntreno(id) {
  estado.entrenos = estado.entrenos.filter((e) => e.id !== id);
  guardar();
}

export function ponerFase(lunesTexto, fase) {
  if (fase) estado.fases[lunesTexto] = fase;
  else delete estado.fases[lunesTexto];
  guardar();
}

// Crea o actualiza una carrera.
export function guardarCarrera(carrera) {
  const i = estado.carreras.findIndex((c) => c.id === carrera.id);
  if (i >= 0) estado.carreras[i] = carrera;
  else estado.carreras.push(carrera);
  guardar();
}

export function borrarCarrera(id) {
  estado.carreras = estado.carreras.filter((c) => c.id !== id);
  guardar();
}

export const entrenosDelDia = (fecha) => estado.entrenos.filter((e) => e.fecha === fecha);
export const carrerasDelDia = (fecha) => estado.carreras.filter((c) => c.fecha === fecha);

// ---------- Objetivos personales ----------
export function anadirObjetivo(texto) {
  estado.objetivos.push({ id: nuevoId(), texto });
  guardar();
}

export function borrarObjetivo(id) {
  estado.objetivos = estado.objetivos.filter((o) => o.id !== id);
  guardar();
}

// ---------- Ajustes y copias de seguridad ----------

// Cambia uno o varios ajustes, por ejemplo cambiarAjustes({ nombre: "Ana" }).
export function cambiarAjustes(cambios) {
  Object.assign(estado.ajustes, cambios);
  guardar();
}

// Vuelve a calcular los minutos por zona de los entrenos importados que guardan muestras
// (por ejemplo, tras cambiar el pulso umbral). Devuelve cuántos ha recalculado.
export function recalcularZonas() {
  let n = 0;
  for (const e of estado.entrenos) {
    if (e.hecho?.muestras?.length) {
      e.hecho.zonas = zonasDeMuestras(e.hecho.muestras, estado.ajustes.zonas);
      n++;
    }
  }
  guardar();
  return n;
}

// Sustituye todos los datos (al importar una copia ya validada).
export function reemplazarDatos(datos) {
  estado = datos;
  actualizarDatos();
  guardar();
}

// Borra todo y deja la app vacía (sin datos de ejemplo).
export function borrarTodo() {
  reemplazarDatos({ version: 4, ajustes: null, entrenos: [], fases: {}, carreras: [], objetivos: [] });
}

// Los datos de ejemplo tienen id "ej-..." (entrenos) y "car-..." (carreras). Devuelve cuántos había.
export const esEjemplo = (x) => /^(ej|car)-/.test(String(x.id));
// También quita la fase de las semanas que tenían entrenos de ejemplo y se quedan vacías.
export function borrarEjemplo() {
  const antes = estado.entrenos.length + estado.carreras.length;
  const lunesDeEntreno = (e) => aTexto(lunesDe(deTexto(e.fecha)));
  const semanasEjemplo = new Set(estado.entrenos.filter(esEjemplo).map(lunesDeEntreno));
  estado.entrenos = estado.entrenos.filter((e) => !esEjemplo(e));
  estado.carreras = estado.carreras.filter((c) => !esEjemplo(c));
  const semanasConEntrenos = new Set(estado.entrenos.map(lunesDeEntreno));
  for (const lunes of semanasEjemplo) if (!semanasConEntrenos.has(lunes)) delete estado.fases[lunes];
  guardar();
  return antes - estado.entrenos.length - estado.carreras.length;
}
