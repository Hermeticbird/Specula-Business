
/**
 * SPECULA BUSINESS
 * Central Formatting Engine
 *
 * Formatos unificados para todos los módulos.
 */

const APP_NAME = "SPECULA BUSINESS";
const FORMATTER_VERSION = "1.0.0";

const DEFAULT_LOCALE = "es-ES";
const DEFAULT_CURRENCY = "EUR";
const DEFAULT_TIMEZONE = "Europe/Madrid";

const currencyCache = new Map();
const numberCache = new Map();
const dateCache = new Map();

/**
 * Normaliza valores numéricos.
 */
function toNumber(value, fallback = 0) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return fallback;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : fallback;
}

/**
 * Formatea moneda.
 */
export function formatCurrency(value, {
  currency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
  minimumFractionDigits = 2,
  maximumFractionDigits = 2,
  compact = false,
} = {}) {
  const number = toNumber(value);

  const cacheKey = JSON.stringify({
    currency,
    locale,
    minimumFractionDigits,
    maximumFractionDigits,
    compact,
  });

  if (!currencyCache.has(cacheKey)) {
    currencyCache.set(
      cacheKey,
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        minimumFractionDigits,
        maximumFractionDigits,
        notation: compact ? "compact" : "standard",
      })
    );
  }

  return currencyCache.get(cacheKey).format(number);
}

/**
 * Formatea números.
 */
export function formatNumber(value, {
  locale = DEFAULT_LOCALE,
  minimumFractionDigits = 0,
  maximumFractionDigits = 2,
  compact = false,
} = {}) {
  const cacheKey = JSON.stringify({
    locale,
    minimumFractionDigits,
    maximumFractionDigits,
    compact,
  });

  if (!numberCache.has(cacheKey)) {
    numberCache.set(
      cacheKey,
      new Intl.NumberFormat(locale, {
        minimumFractionDigits,
        maximumFractionDigits,
        notation: compact ? "compact" : "standard",
      })
    );
  }

  return numberCache.get(cacheKey).format(
    toNumber(value)
  );
}

/**
 * Formatea porcentajes.
 */
export function formatPercentage(value, {
  locale = DEFAULT_LOCALE,
  maximumFractionDigits = 2,
  minimumFractionDigits = 0,
  multiplier = 1,
} = {}) {
  const number = toNumber(value) * multiplier;

  return new Intl.NumberFormat(locale, {
    style: "percent",
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(number / 100);
}

/**
 * Formatea una fecha.
 */
export function formatDate(value, {
  locale = DEFAULT_LOCALE,
  timezone = DEFAULT_TIMEZONE,
  dateStyle = "short",
} = {}) {
  const date = parseDate(value);

  if (!date) return "—";

  return new Intl.DateTimeFormat(locale, {
    dateStyle,
    timeZone: timezone,
  }).format(date);
}

/**
 * Formatea fecha larga.
 */
export function formatLongDate(value, options = {}) {
  return formatDate(value, {
    ...options,
    dateStyle: "long",
  });
}

/**
 * Formatea fecha y hora.
 */
export function formatDateTime(value, {
  locale = DEFAULT_LOCALE,
  timezone = DEFAULT_TIMEZONE,
  dateStyle = "short",
  timeStyle = "short",
} = {}) {
  const date = parseDate(value);

  if (!date) return "—";

  return new Intl.DateTimeFormat(locale, {
    dateStyle,
    timeStyle,
    timeZone: timezone,
  }).format(date);
}

/**
 * Formatea únicamente la hora.
 */
export function formatTime(value, {
  locale = DEFAULT_LOCALE,
  timezone = DEFAULT_TIMEZONE,
} = {}) {
  const date = parseDate(value);

  if (!date) return "—";

  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  }).format(date);
}

/**
 * Interpreta fechas sin inventar valores.
 *
 * Las cadenas YYYY-MM-DD se interpretan como fechas
 * de calendario, evitando desplazamientos de día.
 */
function parseDate(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  const text = value.trim();

  const calendarMatch = text.match(
    /^(\d{4})-(\d{2})-(\d{2})$/
  );

  if (calendarMatch) {
    const [, year, month, day] = calendarMatch;

    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      12
    );

    if (
      date.getFullYear() !== Number(year) ||
      date.getMonth() !== Number(month) - 1 ||
      date.getDate() !== Number(day)
    ) {
      return null;
    }

    return date;
  }

  const date = new Date(text);

  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Devuelve una fecha en formato ISO de calendario.
 */
export function toISODate(value) {
  const date = parseDate(value);

  if (!date) return null;

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/**
 * Devuelve una fecha y hora ISO UTC.
 */
export function toISOString(value) {
  const date = parseDate(value);

  return date ? date.toISOString() : null;
}

/**
 * Formatea un IBAN agrupando caracteres.
 */
export function formatIBAN(value) {
  return String(value ?? "")
    .replace(/\s/g, "")
    .toUpperCase()
    .replace(/(.{4})/g, "$1 ")
    .trim();
}

/**
 * Formatea NIF, NIE o CIF.
 */
export function formatTaxId(value) {
  return String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s.-]/g, "");
}

/**
 * Formatea teléfonos.
 */
export function formatPhone(value) {
  const phone = String(value ?? "").trim();

  if (!phone) return "—";

  const normalized = phone.replace(/[\s().-]/g, "");

  if (/^\+34\d{9}$/.test(normalized)) {
    return `+34 ${normalized.slice(3, 6)} ${normalized.slice(6, 9)} ${normalized.slice(9)}`;
  }

  if (/^\d{9}$/.test(normalized)) {
    return `${normalized.slice(0, 3)} ${normalized.slice(3, 6)} ${normalized.slice(6)}`;
  }

  return phone;
}

/**
 * Formatea códigos postales.
 */
export function formatPostalCode(value) {
  const text = String(value ?? "").trim();

  return text || "—";
}

/**
 * Formatea referencias.
 */
export function formatReference(value, {
  prefix = "",
  uppercase = true,
} = {}) {
  let text = String(value ?? "").trim();

  if (uppercase) {
    text = text.toUpperCase();
  }

  return text ? `${prefix}${text}` : "—";
}

/**
 * Formatea números de factura.
 */
export function formatInvoiceNumber(value) {
  return formatReference(value);
}

/**
 * Formatea estados conocidos.
 */
const STATUS_LABELS = {
  draft: "Borrador",
  pending: "Pendiente",
  paid: "Pagada",
  partially_paid: "Parcialmente pagada",
  overdue: "Vencida",
  cancelled: "Anulada",
  refunded: "Reembolsada",
  issued: "Emitida",
  sent: "Enviada",
  accepted: "Aceptada",
  rejected: "Rechazada",
  active: "Activa",
  inactive: "Inactiva",
  suspended: "Suspendida",
  completed: "Completada",
  processing: "En proceso",
  failed: "Fallida",
  approved: "Aprobada",
  archived: "Archivada",
  unpaid: "Sin pagar",
  conform: "Conforme",
  defect: "Defecto",
  na: "No aplica",
};

export function formatStatus(value) {
  const status = String(value ?? "").trim();

  if (!status) return "Sin estado";

  return (
    STATUS_LABELS[status.toLowerCase()] ??
    status.charAt(0).toUpperCase() + status.slice(1)
  );
}

/**
 * Devuelve una categoría visual para estados.
 */
const STATUS_VARIANTS = {
  paid: "success",
  active: "success",
  approved: "success",
  completed: "success",
  conform: "success",

  pending: "warning",
  partially_paid: "warning",
  processing: "warning",
  draft: "neutral",

  overdue: "danger",
  failed: "danger",
  rejected: "danger",
  defect: "danger",
  suspended: "danger",

  cancelled: "neutral",
  archived: "neutral",
  inactive: "neutral",
  na: "neutral",
};

export function getStatusVariant(value) {
  const status = String(value ?? "").toLowerCase();

  return STATUS_VARIANTS[status] ?? "neutral";
}

/**
 * Formatea un tamaño de archivo.
 */
export function formatFileSize(bytes, {
  decimals = 2,
} = {}) {
  const size = Number(bytes);

  if (!Number.isFinite(size) || size < 0) {
    return "—";
  }

  if (size === 0) return "0 Bytes";

  const units = [
    "Bytes",
    "KB",
    "MB",
    "GB",
    "TB",
  ];

  const index = Math.min(
    Math.floor(Math.log(size) / Math.log(1024)),
    units.length - 1
  );

  const result = size / Math.pow(1024, index);

  return `${result.toFixed(decimals)} ${units[index]}`;
}

/**
 * Formatea duraciones.
 */
export function formatDuration(seconds) {
  const value = Number(seconds);

  if (!Number.isFinite(value) || value < 0) {
    return "—";
  }

  const totalSeconds = Math.floor(value);

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const remainingSeconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours} h ${minutes} min`;
  }

  if (minutes > 0) {
    return `${minutes} min ${remainingSeconds} s`;
  }

  return `${remainingSeconds} s`;
}

/**
 * Formatea un nombre de persona.
 */
export function formatPersonName({
  firstName = "",
  lastName = "",
  surname = "",
} = {}) {
  return [
    firstName,
    lastName,
    surname,
  ]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean)
    .join(" ");
}

/**
 * Abrevia un texto.
 */
export function truncateText(value, maxLength = 50) {
  const text = String(value ?? "");

  if (text.length <= maxLength) {
    return text;
  }

  if (maxLength <= 3) {
    return ".".repeat(Math.max(0, maxLength));
  }

  return `${text.slice(0, maxLength - 3)}...`;
}

/**
 * Convierte un importe a texto de presentación.
 */
export function formatFinancialSummary({
  base = 0,
  vat = 0,
  withholding = 0,
  total = 0,
  currency = DEFAULT_CURRENCY,
} = {}) {
  return {
    base: formatCurrency(base, { currency }),
    vat: formatCurrency(vat, { currency }),
    withholding: formatCurrency(withholding, { currency }),
    total: formatCurrency(total, { currency }),
  };
}

/**
 * Devuelve configuración regional del sistema.
 */
export const FORMATTER_CONFIG = {
  APP_NAME,
  FORMATTER_VERSION,
  DEFAULT_LOCALE,
  DEFAULT_CURRENCY,
  DEFAULT_TIMEZONE,
};
