// Lectores de archivos del reloj: .gpx y .tcx (texto XML) y .fit (binario).
// Todos devuelven el mismo resumen:
// { fecha, deporte, duracionMin, distanciaKm, pulsoMedio, pulsoMax, potenciaMedia, desnivel,
//   minutosPorZona: [Z1..Z5], muestras: [{ t (s desde el inicio), pulso, potencia }] }
import { aTexto } from "./fechas.js";
import { zonaPulso } from "./calculos.js";

// Lee un archivo elegido con <input type="file">. Lanza un error con un motivo claro si no puede.
// "umbral" puede ser el pulso umbral o la lista de zonas de Ajustes (ver zonaPulso en calculos.js).
export async function leerArchivo(archivo, umbral) {
  const ext = archivo.name.split(".").pop().toLowerCase();
  if (ext === "fit") return leerFit(await archivo.arrayBuffer(), umbral);
  if (ext === "gpx" || ext === "tcx") return leerXml(await archivo.text(), ext, umbral);
  throw new Error("solo se admiten archivos .fit, .gpx o .tcx");
}

// Pasa el nombre del deporte del archivo (en inglés o español) a nuestros deportes.
function deporteDeTexto(t) {
  t = String(t || "").toLowerCase();
  if (/run|correr|carrera/.test(t)) return "correr";
  if (/bik|cycl|ride|bici/.test(t)) return "bici";
  if (/swim|nata|nadar/.test(t)) return "nadar";
  if (/strength|fuerza|gym/.test(t)) return "fuerza";
  return t ? "otro" : null; // null = el archivo no dice el deporte
}

const redondeo1 = (n) => Math.round(n * 10) / 10;
const media = (lista) => (lista.length ? lista.reduce((s, x) => s + x, 0) / lista.length : null);

// Resumen común. "puntos" = [{ t (ms), pulso, potencia, dist (m acumulados), alt (m) }].
// "tot" = totales que ya trae el archivo (tienen prioridad sobre lo calculado con los puntos).
export function resumir({ inicio, deporte, puntos, tot = {} }, umbral) {
  puntos = puntos.filter((p) => Number.isFinite(p.t));
  const t0 = puntos.length ? puntos[0].t : inicio;
  inicio ??= t0;
  if (!Number.isFinite(inicio)) throw new Error("no trae la fecha del entreno");

  const durSeg = tot.durSeg ?? (puntos.length > 1 ? (puntos.at(-1).t - t0) / 1000 : 0);
  if (!durSeg) throw new Error("no trae datos de duración");

  const pulsos = puntos.map((p) => p.pulso).filter((x) => x > 0);
  const potencias = puntos.map((p) => p.potencia).filter((x) => x != null);
  const distancias = puntos.map((p) => p.dist).filter((x) => x != null);

  // Desnivel positivo: suma de las subidas entre puntos seguidos.
  let subida = 0, altAnterior = null;
  for (const p of puntos) {
    if (p.alt == null) continue;
    if (altAnterior != null && p.alt > altAnterior) subida += p.alt - altAnterior;
    altAnterior = p.alt;
  }

  // Minutos en cada zona de pulso: el tiempo hasta el punto siguiente (máx. 30 s, por si hay pausas).
  const zonas = [0, 0, 0, 0, 0];
  for (let i = 0; i < puntos.length - 1; i++) {
    const p = puntos[i];
    if (!(p.pulso > 0) || !umbral) continue;
    const seg = Math.min(30, (puntos[i + 1].t - p.t) / 1000);
    if (seg > 0) zonas[zonaPulso(p.pulso, umbral) - 1] += seg / 60;
  }

  // Muestras para gráficas futuras: como mucho una cada 10 segundos.
  const muestras = [];
  let ultima = -Infinity;
  for (const p of puntos) {
    const t = Math.round((p.t - t0) / 1000);
    if (t - ultima < 10 || (p.pulso == null && p.potencia == null)) continue;
    muestras.push({ t, pulso: p.pulso || null, potencia: p.potencia ?? null });
    ultima = t;
  }

  const distM = tot.distM ?? (distancias.length ? Math.max(...distancias) : 0);
  const potencia = tot.potencia ?? media(potencias);
  return {
    fecha: aTexto(new Date(inicio)),
    deporte,
    duracionMin: redondeo1(durSeg / 60),
    distanciaKm: Math.round(distM / 10) / 100,
    pulsoMedio: tot.pulsoMedio ?? (pulsos.length ? Math.round(media(pulsos)) : null),
    pulsoMax: tot.pulsoMax ?? (pulsos.length ? Math.max(...pulsos) : null),
    potenciaMedia: potencia ? Math.round(potencia) : null,
    desnivel: Math.round(tot.desnivel ?? subida),
    minutosPorZona: zonas.map(redondeo1),
    muestras,
  };
}

// ---------- GPX y TCX (XML) ----------

// Distancia en metros entre dos puntos GPS (fórmula del semiverseno).
function metrosEntre(a, b) {
  const rad = Math.PI / 180, R = 6371000;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export function leerXml(texto, tipo, umbral) {
  const doc = new DOMParser().parseFromString(texto, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("el archivo está dañado o no es XML");
  // Buscamos por nombre sin prefijo (gpxtpx:hr → "hr"), venga del espacio de nombres que venga.
  const todos = (el, n) => [...el.getElementsByTagNameNS("*", n)];
  const uno = (el, n) => el.getElementsByTagNameNS("*", n)[0];
  const hijo = (el, n) => [...el.children].find((c) => c.localName === n);
  const numero = (el) => {
    const v = el ? parseFloat(el.textContent) : NaN;
    return Number.isFinite(v) ? v : null;
  };
  const hora = (el) => {
    const t = el ? Date.parse(el.textContent.trim()) : NaN;
    return Number.isFinite(t) ? t : null;
  };

  if (tipo === "gpx") {
    const pts = todos(doc, "trkpt");
    if (!pts.length) throw new Error("no tiene ningún punto de recorrido");
    let dist = 0, anterior = null;
    const puntos = pts.map((p) => {
      const pos = { lat: parseFloat(p.getAttribute("lat")), lon: parseFloat(p.getAttribute("lon")) };
      if (anterior && Number.isFinite(pos.lat + pos.lon)) dist += metrosEntre(anterior, pos);
      if (Number.isFinite(pos.lat + pos.lon)) anterior = pos;
      return { t: hora(uno(p, "time")), pulso: numero(uno(p, "hr")), potencia: numero(uno(p, "power")),
        alt: numero(uno(p, "ele")), dist };
    });
    const trk = uno(doc, "trk");
    return resumir({ deporte: deporteDeTexto(trk && hijo(trk, "type")?.textContent), puntos }, umbral);
  }

  // TCX: las vueltas ("Lap") traen el tiempo y la distancia totales.
  const actividad = uno(doc, "Activity");
  const vueltas = todos(doc, "Lap");
  const puntos = todos(doc, "Trackpoint").map((p) => ({
    t: hora(hijo(p, "Time")),
    pulso: numero(hijo(p, "HeartRateBpm") && uno(hijo(p, "HeartRateBpm"), "Value")),
    potencia: numero(uno(p, "Watts")),
    alt: numero(hijo(p, "AltitudeMeters")),
    dist: numero(hijo(p, "DistanceMeters")),
  }));
  const suma = (n) => vueltas.reduce((s, v) => s + (numero(hijo(v, n)) || 0), 0);
  const tot = vueltas.length ? { durSeg: suma("TotalTimeSeconds") || undefined, distM: suma("DistanceMeters") || undefined } : {};
  const inicio = Date.parse(vueltas[0]?.getAttribute("StartTime") || "");
  return resumir({
    inicio: Number.isFinite(inicio) ? inicio : undefined,
    deporte: deporteDeTexto(actividad?.getAttribute("Sport")),
    puntos, tot,
  }, umbral);
}

// ---------- FIT (binario) ----------
// Formato público: cabecera, después mensajes. Cada mensaje empieza con un byte de cabecera:
// - "definición": describe qué campos (y de qué tamaño) traerán los mensajes de un tipo local (0-15).
// - "datos": los valores, en el orden de su definición.
// - "datos con hora comprimida": como datos, pero con 5 bits de hora en la propia cabecera.

const FIT_EPOCA = 631065600; // segundos entre 1970-01-01 y 1989-12-31 (inicio del reloj FIT)
const DEPORTE_FIT = { 1: "correr", 2: "bici", 5: "nadar", 10: "fuerza" };

// Tipos numéricos: [tamaño en bytes, función de DataView, valor que significa "no válido"].
const TIPO_FIT = {
  0: [1, "getUint8", 0xff], 1: [1, "getInt8", 0x7f], 2: [1, "getUint8", 0xff],
  3: [2, "getInt16", 0x7fff], 4: [2, "getUint16", 0xffff],
  5: [4, "getInt32", 0x7fffffff], 6: [4, "getUint32", 0xffffffff],
  10: [1, "getUint8", 0], 11: [2, "getUint16", 0], 12: [4, "getUint32", 0],
};

function leerValor(dv, pos, campo, littleEndian) {
  const tipo = TIPO_FIT[campo.tipo & 0x1f];
  if (!tipo || campo.tam < tipo[0]) return null; // texto, decimales u otros: no los necesitamos
  const v = dv[tipo[1]](pos, littleEndian);
  return v === tipo[2] ? null : v;
}

export function leerFit(buffer, umbral) {
  const dv = new DataView(buffer);
  if (dv.byteLength < 12) throw new Error("el archivo .fit está vacío o cortado");
  const tamCabecera = dv.getUint8(0);
  const firma = String.fromCharCode(dv.getUint8(8), dv.getUint8(9), dv.getUint8(10), dv.getUint8(11));
  if (firma !== ".FIT") throw new Error("no es un archivo .fit válido");
  const fin = Math.min(dv.byteLength, tamCabecera + dv.getUint32(4, true));

  const definiciones = [];
  const records = [];
  let session = null, creado = null, ultimaHora = 0;
  let pos = tamCabecera;

  try {
    while (pos < fin) {
      const cab = dv.getUint8(pos++);
      let local, horaComprimida = null;

      if (cab & 0x80) {
        // Datos con hora comprimida: bits 5-6 = tipo local, bits 0-4 = segundos (vuelta cada 32).
        local = (cab >> 5) & 0x03;
        const desfase = cab & 0x1f;
        horaComprimida = ultimaHora - (ultimaHora % 32) + desfase;
        if (desfase < ultimaHora % 32) horaComprimida += 32;
        ultimaHora = horaComprimida;
      } else if (cab & 0x40) {
        // Definición: reservado, arquitectura (0 = little endian, 1 = big endian), nº global y campos.
        const conDesarrollador = cab & 0x20;
        const le = dv.getUint8(pos + 1) === 0;
        const global = dv.getUint16(pos + 2, le);
        const n = dv.getUint8(pos + 4);
        pos += 5;
        const campos = [];
        for (let i = 0; i < n; i++, pos += 3) {
          campos.push({ num: dv.getUint8(pos), tam: dv.getUint8(pos + 1), tipo: dv.getUint8(pos + 2) });
        }
        let extra = 0; // los campos de desarrollador solo se saltan
        if (conDesarrollador) {
          const nd = dv.getUint8(pos++);
          for (let i = 0; i < nd; i++, pos += 3) extra += dv.getUint8(pos + 1);
        }
        definiciones[cab & 0x0f] = { le, global, campos, extra };
        continue;
      } else {
        local = cab & 0x0f;
      }

      // Mensaje de datos: leemos sus campos según la definición.
      const def = definiciones[local];
      if (!def) throw new Error("mensaje sin definición");
      const v = {};
      for (const c of def.campos) {
        v[c.num] = leerValor(dv, pos, c, def.le);
        pos += c.tam;
      }
      pos += def.extra;
      if (v[253] != null) ultimaHora = v[253]; // 253 = hora, en cualquier mensaje
      const hora = v[253] ?? horaComprimida;

      if (def.global === 20) {
        // record: un punto del recorrido
        const altura = v[78] ?? v[2]; // enhanced_altitude o altitude
        records.push({
          t: hora != null ? (hora + FIT_EPOCA) * 1000 : NaN,
          pulso: v[3],
          potencia: v[7],
          dist: v[5] != null ? v[5] / 100 : null,
          alt: altura != null ? altura / 5 - 500 : null,
          velocidad: (v[73] ?? v[6]) != null ? (v[73] ?? v[6]) / 1000 : null, // m/s (por ahora sin usar)
        });
      } else if (def.global === 18 && !session) {
        session = v; // session: totales de la actividad (usamos la primera)
      } else if (def.global === 0 && v[4] != null) {
        creado = (v[4] + FIT_EPOCA) * 1000; // file_id.time_created, por si no hay otra fecha
      }
    }
  } catch (err) {
    // Archivo cortado o raro: si ya hemos leído algo útil lo aprovechamos; si no, avisamos.
    if (!records.length && !session) throw new Error("el archivo .fit está dañado (" + err.message + ")");
  }

  if (!records.length && !session) throw new Error("el archivo .fit no tiene datos de actividad");

  const s = session || {};
  const tot = {
    durSeg: s[8] != null ? s[8] / 1000 : undefined,
    distM: s[9] != null ? s[9] / 100 : undefined,
    pulsoMedio: s[16] ?? undefined,
    pulsoMax: s[17] ?? undefined,
    potencia: s[20] ?? undefined,
    desnivel: s[22] ?? undefined,
  };
  return resumir({
    inicio: s[2] != null ? (s[2] + FIT_EPOCA) * 1000 : (records.find((r) => Number.isFinite(r.t))?.t ?? creado ?? undefined),
    deporte: s[5] != null ? DEPORTE_FIT[s[5]] || "otro" : null,
    puntos: records,
    tot,
  }, umbral);
}
