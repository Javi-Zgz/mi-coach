// Subir archivos del reloj: leerlos y colocarlos en su día (uniéndolos a lo planificado si encaja).
import { estado, guardarEntreno, nuevoId } from "./estado.js";
import { DEPORTES } from "./deportes.js";
import { leerArchivo } from "./archivos.js";

// Devuelve { fechas: [fechas importadas], fallos: ["archivo: motivo"] }. Nunca lanza errores.
export async function subirArchivos(archivos) {
  const fechas = [], fallos = [];
  for (const archivo of archivos) {
    try {
      const r = await leerArchivo(archivo, estado.ajustes.zonas); // zonas de Ajustes
      if (colocar(r, archivo.name)) fechas.push(r.fecha);
      else fallos.push(`${archivo.name}: ya estaba importado`);
    } catch (err) {
      fallos.push(`${archivo.name}: ${err.message}`);
    }
  }
  return { fechas, fallos };
}

// Guarda solo el resumen (no el archivo). Devuelve false si ese archivo ya estaba en ese día.
function colocar(r, nombre) {
  const delDia = estado.entrenos.filter((e) => e.fecha === r.fecha);
  if (delDia.some((e) => e.hecho?.archivo === nombre && e.hecho.min === r.duracionMin)) return false;

  const hecho = {
    min: r.duracionMin, km: r.distanciaKm,
    pulsoMedio: r.pulsoMedio, pulsoMax: r.pulsoMax, potencia: r.potenciaMedia, desnivel: r.desnivel,
    zonas: r.minutosPorZona, muestras: r.muestras,
    archivo: nombre, // marca que estos datos vinieron de un archivo (para "Quitar archivo")
  };
  // ¿Hay un entreno planificado ese día, del mismo deporte y sin hacer? (si el archivo no dice
  // el deporte, vale el primero sin hacer)
  const plan = delDia.find((e) => !e.hecho?.min && e.plan?.min && (!r.deporte || e.deporte === r.deporte));
  if (plan) {
    guardarEntreno({ ...plan, hecho });
  } else {
    const deporte = r.deporte || "otro";
    guardarEntreno({ id: nuevoId(), fecha: r.fecha, deporte, titulo: DEPORTES[deporte].nombre, descripcion: "",
      bloques: [], plan: { min: 0, km: 0 }, hecho, comentario: "", esfuerzo: null });
  }
  return true;
}
