// Utilidades de fechas. Guardamos las fechas como texto "AAAA-MM-DD" (fácil de comparar y de guardar).

export const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

// Date -> "AAAA-MM-DD" usando la hora local (no UTC, para no cambiar de día sin querer).
export function aTexto(d) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${dia}`;
}

// "AAAA-MM-DD" -> Date a medianoche local.
export function deTexto(s) {
  const [a, m, d] = s.split("-").map(Number);
  return new Date(a, m - 1, d);
}

export function sumarDias(d, n) {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  r.setDate(r.getDate() + n);
  return r;
}

// Lunes de la semana de una fecha (las semanas van de lunes a domingo).
export function lunesDe(d) {
  const diaSemana = (d.getDay() + 6) % 7; // 0 = lunes ... 6 = domingo
  return sumarDias(d, -diaSemana);
}

export const hoyTexto = () => aTexto(new Date());

export function nombreMes(d) {
  const t = d.toLocaleDateString("es-ES", { month: "long", year: "numeric" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function fechaLarga(s) {
  return deTexto(s).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
}
