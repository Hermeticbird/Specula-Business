
/**
 * SPECULA BUSINESS
 * Central Validation Engine
 *
 * Validaciones compartidas por los módulos empresariales.
 * Diseñado inicialmente para España y preparado para
 * admitir formatos internacionales.
 */

const APP_NAME = "SPECULA BUSINESS";
const VALIDATOR_VERSION = "1.0.0";

export const VALIDATION_MESSAGES = {
  REQUIRED: "Este campo es obligatorio.",
  INVALID_EMAIL: "El correo electrónico no es válido.",
  INVALID_PHONE: "El teléfono no es válido.",
  INVALID_NIF: "El NIF/NIE/CIF no es válido.",
  INVALID_IBAN: "El IBAN no es válido.",
  INVALID_DATE: "La fecha no es válida.",
  INVALID_AMOUNT: "El importe no es válido.",
  INVALID_PERCENTAGE: "El porcentaje debe estar entre 0 y 100.",
  INVALID_POSTAL_CODE: "El código postal no es válido.",
  INVALID_INVOICE: "El número de factura no es válido.",
};

const NIF_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";
const CIF_CONTROL_LETTERS = "JABCDEFGHI";

const DEFAULT_VAT_RATES = [
  { value: 21, label: "General" },
  { value: 10, label: "Reducido" },
  { value: 4, label: "Superreducido" },
  { value: 0, label: "Exento / No sujeto" },
];

/**
 * Normaliza textos.
 */
export function normalizeText(value) {
  return String(value ?? "").trim();
}

/**
 * Normaliza documentos fiscales.
 */
export function normalizeTaxId(value) {
  return normalizeText(value)
    .toUpperCase()
    .replace(/[\s.-]/g, "");
}

/**
 * Comprueba campos obligatorios.
 */
export function isRequired(value) {
  if (value === null || value === undefined) {
    return false;
  }

  if (typeof value === "string") {
    return value.trim().length > 0;
  }

  if (Array.isArray(value)) {
    return value.length > 0;
  }

  return true;
}

/**
 * Comprueba email.
 */
export function isValidEmail(value) {
  const email = normalizeText(value);

  if (!email || email.length > 254) {
    return false;
  }

  const regex =
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

  return regex.test(email);
}

/**
 * Comprueba teléfonos españoles e internacionales.
 */
export function isValidPhone(value) {
  const phone = normalizeText(value);

  if (!phone) return false;

  const normalized = phone.replace(/[\s().-]/g, "");

  return /^\+?[0-9]{7,15}$/.test(normalized);
}

/**
 * Comprueba DNI español.
 */
export function isValidDNI(value) {
  const dni = normalizeTaxId(value);

  if (!/^[0-9]{8}[A-Z]$/.test(dni)) {
    return false;
  }

  const number = Number(dni.slice(0, 8));
  const letter = dni.charAt(8);

  return NIF_LETTERS[number % 23] === letter;
}

/**
 * Comprueba NIE español.
 */
export function isValidNIE(value) {
  const nie = normalizeTaxId(value);

  if (!/^[XYZ][0-9]{7}[A-Z]$/.test(nie)) {
    return false;
  }

  const prefix = {
    X: "0",
    Y: "1",
    Z: "2",
  }[nie.charAt(0)];

  const number = Number(prefix + nie.slice(1, 8));
  const letter = nie.charAt(8);

  return NIF_LETTERS[number % 23] === letter;
}

/**
 * Comprueba CIF de entidades españolas.
 */
export function isValidCIF(value) {
  const cif = normalizeTaxId(value);

  if (!/^[ABCDEFGHJNPQRSUVW][0-9]{7}[0-9A-J]$/.test(cif)) {
    return false;
  }

  const digits = cif.slice(1, 8);

  let evenSum = 0;
  let oddSum = 0;

  for (let i = 0; i < digits.length; i++) {
    const digit = Number(digits[i]);

    if (i % 2 === 0) {
      const doubled = digit * 2;

      oddSum +=
        Math.floor(doubled / 10) +
        (doubled % 10);
    } else {
      evenSum += digit;
    }
  }

  const control = (10 - ((evenSum + oddSum) % 10)) % 10;

  const controlNumber = String(control);
  const controlLetter = CIF_CONTROL_LETTERS[control];

  const finalCharacter = cif.charAt(8);

  const letterRequired = "KPQS";
  const numberRequired = "ABEH";

  if (letterRequired.includes(cif.charAt(0))) {
    return finalCharacter === controlLetter;
  }

  if (numberRequired.includes(cif.charAt(0))) {
    return finalCharacter === controlNumber;
  }

  return (
    finalCharacter === controlNumber ||
    finalCharacter === controlLetter
  );
}

/**
 * Comprueba NIF, NIE o CIF.
 */
export function isValidTaxId(value) {
  const normalized = normalizeTaxId(value);

  return (
    isValidDNI(normalized) ||
    isValidNIE(normalized) ||
    isValidCIF(normalized)
  );
}

/**
 * Comprueba un IBAN mediante MOD 97.
 */
export function isValidIBAN(value) {
  const iban = normalizeText(value)
    .toUpperCase()
    .replace(/\s/g, "");

  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]+$/.test(iban)) {
    return false;
  }

  if (iban.length < 15 || iban.length > 34) {
    return false;
  }

  // Longitudes oficiales por país.
  const countryLengths = {
    ES: 24,
    DE: 22,
    FR: 27,
    GB: 22,
    IT: 27,
    PT: 25,
    NL: 18,
    BE: 16,
    IE: 22,
    CH: 21,
    AT: 20,
    LU: 20,
    PL: 28,
    GR: 27,
    SE: 24,
    NO: 15,
    DK: 18,
    FI: 18,
  };

  const expectedLength = countryLengths[iban.slice(0, 2)];

  if (expectedLength && iban.length !== expectedLength) {
    return false;
  }

  const rearranged = iban.slice(4) + iban.slice(0, 4);

  let numeric = "";

  for (const character of rearranged) {
    if (/[A-Z]/.test(character)) {
      numeric += String(character.charCodeAt(0) - 55);
    } else {
      numeric += character;
    }
  }

  let remainder = 0;

  for (const digit of numeric) {
    remainder = (remainder * 10 + Number(digit)) % 97;
  }

  return remainder === 1;
}

/**
 * Comprueba códigos postales españoles.
 */
export function isValidSpanishPostalCode(value) {
  const postalCode = normalizeText(value);

  return /^[0-5][0-9]{4}$/.test(postalCode);
}

/**
 * Comprueba fechas reales.
 *
 * Admite Date, YYYY-MM-DD y fechas ISO.
 */
export function isValidDate(value) {
  if (value instanceof Date) {
    return !Number.isNaN(value.getTime());
  }

  if (typeof value !== "string" || !value.trim()) {
    return false;
  }

  const date = value.trim();

  const match = date.match(
    /^(\d{4})-(\d{2})-(\d{2})$/
  );

  if (match) {
    const [, year, month, day] = match;
    const parsed = new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    );

    return (
      parsed.getFullYear() === Number(year) &&
      parsed.getMonth() === Number(month) - 1 &&
      parsed.getDate() === Number(day)
    );
  }

  return !Number.isNaN(Date.parse(date));
}

/**
 * Comprueba que una fecha no está en el futuro.
 */
export function isNotFutureDate(value) {
  if (!isValidDate(value)) return false;

  const date = new Date(value);
  const now = new Date();

  return date.getTime() <= now.getTime();
}

/**
 * Comprueba que una fecha no está en el pasado.
 */
export function isNotPastDate(value) {
  if (!isValidDate(value)) return false;

  const date = new Date(value);
  const today = new Date();

  today.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);

  return date.getTime() >= today.getTime();
}

/**
 * Comprueba rangos de fechas.
 */
export function isValidDateRange(start, end) {
  if (!isValidDate(start) || !isValidDate(end)) {
    return false;
  }

  return new Date(start).getTime() <= new Date(end).getTime();
}

/**
 * Comprueba importes numéricos.
 *
 * No acepta separadores de miles ambiguos.
 */
export function isValidAmount(value, {
  allowNegative = false,
  maxDecimals = 2,
} = {}) {
  if (value === null || value === undefined || value === "") {
    return false;
  }

  const amount = String(value).trim();

  const decimalPart = amount.split(".")[1];

  if (
    decimalPart &&
    decimalPart.length > maxDecimals
  ) {
    return false;
  }

  if (!/^-?\d+(\.\d+)?$/.test(amount)) {
    return false;
  }

  const number = Number(amount);

  if (!Number.isFinite(number)) {
    return false;
  }

  if (!allowNegative && number < 0) {
    return false;
  }

  return true;
}

/**
 * Comprueba porcentajes.
 */
export function isValidPercentage(value, {
  min = 0,
  max = 100,
} = {}) {
  const number = Number(value);

  return (
    value !== "" &&
    value !== null &&
    value !== undefined &&
    Number.isFinite(number) &&
    number >= min &&
    number <= max
  );
}

/**
 * Comprueba tipos de IVA configurados.
 *
 * Las tarifas son configurables: no se consideran
 * una determinación automática del tratamiento fiscal.
 */
export function isValidVATRate(value, rates = DEFAULT_VAT_RATES) {
  const number = Number(value);

  return (
    Number.isFinite(number) &&
    rates.some((rate) => Number(rate.value) === number)
  );
}

/**
 * Calcula una cuota de IVA.
 */
export function calculateVAT(base, rate) {
  if (!isValidAmount(base) || !isValidPercentage(rate)) {
    throw new Error("La base o el tipo de IVA no son válidos.");
  }

  return roundMoney(
    Number(base) * Number(rate) / 100
  );
}

/**
 * Redondea importes a dos decimales.
 */
export function roundMoney(value) {
  if (!Number.isFinite(Number(value))) {
    throw new Error("No se puede redondear un importe inválido.");
  }

  return Math.round(
    (Number(value) + Number.EPSILON) * 100
  ) / 100;
}

/**
 * Calcula una factura sencilla.
 */
export function calculateInvoice({
  base = 0,
  vatRate = 21,
  withholdingRate = 0,
} = {}) {
  if (!isValidAmount(base)) {
    throw new Error("La base imponible no es válida.");
  }

  if (!isValidPercentage(vatRate)) {
    throw new Error("El IVA no es válido.");
  }

  if (!isValidPercentage(withholdingRate)) {
    throw new Error("La retención no es válida.");
  }

  const taxableBase = roundMoney(Number(base));

  const vat = calculateVAT(taxableBase, vatRate);

  const withholding = roundMoney(
    taxableBase * Number(withholdingRate) / 100
  );

  const total = roundMoney(
    taxableBase + vat - withholding
  );

  return {
    base: taxableBase,
    vatRate: Number(vatRate),
    vat,
    withholdingRate: Number(withholdingRate),
    withholding,
    total,
  };
}

/**
 * Comprueba numeración de facturas.
 */
export function isValidInvoiceNumber(value) {
  const invoice = normalizeText(value);

  if (!invoice || invoice.length > 100) {
    return false;
  }

  return /^[A-Za-z0-9][A-Za-z0-9/_-]*$/.test(invoice);
}

/**
 * Comprueba que una cadena tiene una longitud permitida.
 */
export function isValidLength(value, {
  min = 0,
  max = 255,
} = {}) {
  const text = normalizeText(value);

  return (
    text.length >= min &&
    text.length <= max
  );
}

/**
 * Comprueba identificadores.
 */
export function isValidIdentifier(value) {
  const text = normalizeText(value);

  return (
    text.length > 0 &&
    text.length <= 150 &&
    /^[a-zA-Z0-9_-]+$/.test(text)
  );
}

/**
 * Comprueba una URL HTTP/HTTPS.
 */
export function isValidURL(value) {
  try {
    const url = new URL(normalizeText(value));

    return (
      url.protocol === "http:" ||
      url.protocol === "https:"
    );
  } catch {
    return false;
  }
}

/**
 * Validación genérica de formularios.
 *
 * Ejemplo:
 *
 * validateForm({
 *   name: "Empresa",
 *   email: "empresa@example.com"
 * }, {
 *   name: [{ type: "required" }],
 *   email: [{ type: "email" }]
 * });
 */
export function validateForm(values = {}, schema = {}) {
  const errors = {};
  const validatedValues = {};

  for (const [field, rules] of Object.entries(schema)) {
    const value = values[field];
    const fieldErrors = [];

    for (const rule of rules) {
      const options =
        typeof rule === "string"
          ? { type: rule }
          : rule;

      let valid = true;

      switch (options.type) {
        case "required":
          valid = isRequired(value);
          break;

        case "email":
          valid = !isRequired(value) || isValidEmail(value);
          break;

        case "phone":
          valid = !isRequired(value) || isValidPhone(value);
          break;

        case "taxId":
          valid = !isRequired(value) || isValidTaxId(value);
          break;

        case "iban":
          valid = !isRequired(value) || isValidIBAN(value);
          break;

        case "date":
          valid = !isRequired(value) || isValidDate(value);
          break;

        case "amount":
          valid =
            !isRequired(value) ||
            isValidAmount(value, options);
          break;

        case "percentage":
          valid =
            !isRequired(value) ||
            isValidPercentage(value, options);
          break;

        case "postalCode":
          valid =
            !isRequired(value) ||
            isValidSpanishPostalCode(value);
          break;

        case "invoiceNumber":
          valid =
            !isRequired(value) ||
            isValidInvoiceNumber(value);
          break;

        case "minLength":
          valid =
            !isRequired(value) ||
            normalizeText(value).length >= options.value;
          break;

        case "maxLength":
          valid =
            !isRequired(value) ||
            normalizeText(value).length <= options.value;
          break;

        case "custom":
          valid = options.validator(value, values);
          break;

        default:
          throw new Error(
            `Regla de validación desconocida: ${options.type}`
          );
      }

      if (!valid) {
        fieldErrors.push(
          options.message ??
          VALIDATION_MESSAGES[
            `INVALID_${String(options.type).toUpperCase()}`
          ] ??
          `El campo ${field} no es válido.`
        );
      }
    }

    if (fieldErrors.length > 0) {
      errors[field] = fieldErrors;
    } else {
      validatedValues[field] = value;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    values: validatedValues,
  };
}

/**
 * Valida los datos fiscales de una empresa.
 */
export function validateCompany(company = {}) {
  return validateForm(company, {
    legalName: [
      "required",
      { type: "minLength", value: 2 },
      { type: "maxLength", value: 200 },
    ],

    taxId: [
      "required",
      "taxId",
    ],

    email: [
      "email",
    ],

    phone: [
      "phone",
    ],

    postalCode: [
      "postalCode",
    ],
  });
}

/**
 * Valida los datos de un cliente.
 */
export function validateCustomer(customer = {}) {
  return validateForm(customer, {
    name: [
      "required",
      { type: "minLength", value: 2 },
      { type: "maxLength", value: 200 },
    ],

    taxId: [
      { type: "custom", validator: (value) =>
        !isRequired(value) || isValidTaxId(value)
      },
    ],

    email: [
      "email",
    ],

    phone: [
      "phone",
    ],
  });
}

/**
 * Valida los datos básicos de un proveedor.
 */
export function validateSupplier(supplier = {}) {
  return validateForm(supplier, {
    name: [
      "required",
      { type: "minLength", value: 2 },
    ],

    taxId: [
      { type: "custom", validator: (value) =>
        !isRequired(value) || isValidTaxId(value)
      },
    ],

    email: [
      "email",
    ],

    phone: [
      "phone",
    ],

    iban: [
      "iban",
    ],
  });
}

/**
 * Configuración pública del motor.
 */
export const VALIDATOR_CONFIG = {
  APP_NAME,
  VALIDATOR_VERSION,
  DEFAULT_VAT_RATES,
  NIF_LETTERS,
};
