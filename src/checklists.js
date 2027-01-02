// Basado en el Anexo II del RIPCI (RD 513/2017), resumido. Un técnico habilitado debe contrastarlo con el texto vigente
// y las normas UNE que apliquen (23007-14, 23120, 671-3, 12845...).
export const EQUIPMENT = [
  ["Central de incendios", "Panel y alimentación"], ["Detectores", "Ópticos, térmicos y otros"], ["Pulsadores", "Pulsadores manuales"],
  ["Módulos", "Entrada, salida y control"], ["Sirenas", "Aviso acústico y óptico"], ["Maniobras", "Retenciones y automatismos"],
  ["BIEs", "Bocas de incendio equipadas"], ["Extintores", "Extintores portátiles"], ["Puestos de control", "Válvulas y señalización"],
  ["Grupo de presión", "Diésel, eléctrica o jockey"], ["Instalación de tubo", "Canalización y soportación"], ["Canalización detección", "Tubo, bandeja y recorrido"],
  ["Rociadores", "Sprinklers y difusores"], ["Hidrantes", "Columna o enterrado"], ["Columna seca", "Tomas y válvulas"],
  ["Extinción automática", "Gas, espuma, polvo, aerosol"], ["Abastecimiento de agua", "Depósito y válvulas"],
  ["Señalización y alumbrado", "Luminiscente y emergencia"], ["Control de humos", "Exutorios y barreras"],
];
export const PUMPS = ["Bomba eléctrica", "Bomba diésel", "Bomba jockey"];
// Elementos que cuelgan de una central.
export const CHILDREN = ["Detectores", "Pulsadores", "Módulos", "Sirenas", "Maniobras"];

const T = "Trimestral", S = "Semestral", A = "Anual", Q = "Quinquenal";
const build = (t = [], s = [], a = [], q = []) => [...t.map((x) => [x, T]), ...s.map((x) => [x, S]), ...a.map((x) => [x, A]), ...q.map((x) => [x, Q])];

const PUMP = build(
  ["Inspección de motobomba, mandos y señales", "Arranque automático y manual", "Acumuladores y niveles (combustible, agua, aceite)", "Accesibilidad y ventilación de la sala"],
  ["Accionamiento y engrase de válvulas, prensaestopas", "Velocidad de motores y alimentación eléctrica"],
  ["Curva de abastecimiento con cada fuente y energía", "Limpieza de filtros y estado de baterías"]);
const EXTING = build(
  ["Boquillas o difusores libres de obstáculos", "Inspección visual y limpieza de componentes", "Lectura de manómetros", "Circuitos de señalización, pilotos y mandos de paro y disparo"],
  [], ["Respuesta a activación manual y automática", "Agente extintor: cantidad y estado", "Estanquidad / suministro según el sistema"]);

const CHECKS = {
  "Central de incendios": build(
    ["Cambios o modificaciones desde la última revisión", "Funcionamiento con cada fuente de suministro", "Indicadores, pilotos y registro de eventos", "Acumuladores: bornas y estado", "Transmisión de alarma"],
    ["Baterías: conmutación por fallo de red y detección de avería"],
    ["Maniobras programadas por zona", "Versión de software según fabricante", "Maniobras asociadas (avisadores, paros, compuertas, extracción)"]),
  "Detectores": build(["Estado físico, limpieza y ausencia de obstáculos"], [],
    ["Espacio libre mínimo de 500 mm", "Fijación y estado", "Prueba funcional individual", "Vida útil dentro de plazo (fabricante o 10 años)"]),
  "Pulsadores": build(["Ubicación, visibilidad y señalización", "Accesibilidad y estado físico"], [], ["Prueba funcional y recepción en central"]),
  "Sirenas": build(["Prueba de aviso acústico y óptico"], [], ["Activación desde la central según programación"]),
  "Módulos": build(["Estado físico y fijación"], [], ["Actuación y señalización en central"]),
  "Maniobras": build(["Sin obstrucciones ni cambios que afecten"], [], ["Actuación completa desde la central"]),
  "Extintores": build(
    ["Ubicación asignada, visible y accesible", "Señalización", "Sin daños; adecuado al riesgo", "Instrucciones legibles", "Presión en zona de operación", "Precintos, partes metálicas y manguera", "No descargado ni activado"],
    [], ["Mantenimiento según UNE 23120 (etiqueta de la mantenedora)"], ["Retimbrado: prueba de nivel C (equipos a presión)"]),
  "BIEs": build(["Señalización y accesibilidad", "Presión en manómetro", "Lanza, válvula y manguera en buen estado"], [],
    ["Inspección y mantenimiento según UNE-EN 671-3", "Manguera con menos de 20 años o certificada"], ["Prueba de la manguera según UNE-EN 671-3"]),
  "Hidrantes": build(["Accesibilidad y señalización", "Inspección visual y estanquidad", "Tapas, roscas engrasadas y juntas", "Apertura y cierre; drenaje"], ["Engrase de tuerca de accionamiento o aceite"],
    ["Estanquidad de los tapones"], ["Cambio de juntas de racores"]),
  "Columna seca": build(["Accesibilidad, señalización, tapas y cierres", "Maniobra de todas las llaves", "Siamesas cerradas, válvulas de seccionamiento abiertas", "Tapas de racores colocadas"], [], ["Prueba de la instalación en condiciones de recepción"]),
  "Rociadores": build(["Rociadores libres de obstáculos", "Tuberías sin corrosión", "Válvulas abiertas", "Manómetros"], [], ["Comprobación anual según UNE-EN 12845", "Respuesta de alarma"]),
  "Puestos de control": build(["Válvulas en posición correcta y señalizadas", "Manómetros", "Señales a central"], [], ["Prueba de alarma y funcionamiento"]),
  "Extinción automática": EXTING,
  "Grupo de presión": PUMP,
  "Abastecimiento de agua": build(["Depósitos, válvulas y señales", "Accesibilidad de la sala"], ["Accionamiento y engrase de válvulas"], ["Reserva de agua", "Limpieza de filtros", "Curvas de abastecimiento"]),
  "Señalización y alumbrado": build([], [], ["Señales visibles y en buen estado", "Alumbrado de emergencia enciende y mantiene autonomía"], ["Luminancia de señales fotoluminiscentes (vida útil 10 años)"]),
  "Control de humos": build(["Sin obstrucciones ni cambios de geometría", "Inspección visual general"], ["Activación manual y limpieza"], ["Posiciones de activación y reposo, tiempo de respuesta", "Alimentación principal y auxiliar", "Engrase y señales con la detección"]),
};
const DEFAULT = build(["Estado físico, limpieza y ausencia de daños", "Fijación, accesibilidad y señalización"], [], ["Correspondencia con la documentación", "Prueba funcional según fabricante"]);

export const checksFor = (equipment) => CHECKS[equipment] || DEFAULT;
// Trimestral: solo lo trimestral. Semestral: además lo semestral. Anual: todo (la quinquenal se marca N/A si no toca).
export const checksForKind = (equipment, kind) => checksFor(equipment).filter(([, p]) => kind === "anual" || p === T || (kind === "semestral" && p === S));

export const WORK_TYPES = ["Mantenimiento trimestral", "Mantenimiento semestral", "Mantenimiento anual", "Primera revisión", "Suministro", "Instalación", "Suministro e instalación", "Reparación", "Retimbrado", "Recarga", "Sustitución", "Puesta en marcha", "Visita técnica"];
export const OPERATIONS = ["Suministro", "Instalación", "Suministro e instalación", "Reparación", "Mantenimiento", "Retimbrado", "Recarga", "Sustitución", "Desmontaje y retirada", "Traslado o reubicación", "Puesta en marcha", "Mano de obra", "Desplazamiento", "Legalización y documentación"];
export const ACTIONS = ["Reparación", "Nueva soportación", "Equipo nuevo", "Sustitución de pieza", "Recarga", "Retimbrado", "Limpieza", "Reubicación", "Nueva señalización", "Ajuste y prueba"];
export const kindOfWork = (t = "") => t.includes("trimestral") ? "trimestral" : t.includes("semestral") ? "semestral" : "anual";

// Familias para ordenar los informes grandes.
export const FAMILIES = [
  ["Detección y alarma", ["Central de incendios", "Detectores", "Pulsadores", "Módulos", "Sirenas", "Maniobras", "Canalización detección"]],
  ["Extintores", ["Extintores"]],
  ["Sistemas de agua", ["BIEs", "Rociadores", "Hidrantes", "Columna seca", "Puestos de control", "Grupo de presión", "Abastecimiento de agua", "Instalación de tubo"]],
  ["Extinción automática", ["Extinción automática"]],
  ["Señalización y control de humos", ["Señalización y alumbrado", "Control de humos"]],
];
export const familyOf = (type) => FAMILIES.find(([, t]) => t.includes(type))?.[0] || "Otros equipos";
