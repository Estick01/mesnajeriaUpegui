export function formatDate(value?: string | null) {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sin fecha";
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatCardDate(value?: string | null) {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sin fecha";
  const day = new Intl.DateTimeFormat("es-CO", { day: "2-digit" }).format(date);
  const month = new Intl.DateTimeFormat("es-CO", { month: "long" }).format(date);
  return `${day} ${month}`;
}

export function formatCardDateWithYear(value?: string | null) {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sin fecha";
  const day = new Intl.DateTimeFormat("es-CO", { day: "2-digit" }).format(date);
  const month = new Intl.DateTimeFormat("es-CO", { month: "long" }).format(date);
  const year = new Intl.DateTimeFormat("es-CO", { year: "numeric" }).format(date);
  return `${day} ${month}, ${year}`;
}

export function formatTime(value?: string | null) {
  if (!value) return "--:--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--:--";
  return new Intl.DateTimeFormat("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDateTime(value?: string | null) {
  if (!value) return "Sin fecha registrada";
  return `${formatDate(value)} - ${formatTime(value)}`;
}

export function formatMoney(value?: string | number | null) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return "Sin valor registrado";
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(parsed);
}

export function formatWeight(value?: string | number | null) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return "No registrado";
  return `${parsed.toLocaleString("es-CO", { maximumFractionDigits: 2 })} kg`;
}
