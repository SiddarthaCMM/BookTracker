/**
 * reglas-contexto.ts — Motor de reglas de contexto para "Mi Lector".
 *
 * Variables de contexto (mínimo pedido: 2 — aquí son 3):
 *   V1  enZonaBiblioteca  ¿El dispositivo está dentro de la geocerca de una sede Mi Lector?
 *   V2  conectadoInternet  ¿Hay conexión a Internet? (plugin @capacitor/network)
 *   V3  sesionActiva      ¿El usuario inició sesión? (AuthService / Preferences "isLoggedIn")
 *
 * Reglas de decisión (3):
 *   R1  Descarga de libros    → SI enZonaBiblioteca Y conectadoInternet Y sesionActiva
 *                              ENTONCES habilitar "Descargar para lectura offline".
 *   R2  Búsqueda de catálogo → SI conectadoInternet ENTONCES búsqueda en línea
 *                              SI NO → búsqueda solo en la biblioteca local descargada.
 *   R3  Aviso de WiFi en sala → SI enZonaBiblioteca Y NO conectadoInternet
 *                              ENTONCES mostrar aviso "conéctate al WiFi de la sede"
 *                              y modo lectura en sala (solo libros ya descargados).
 *
 * Este archivo NO depende de Angular ni de Capacitor: es un motor puro,
 * fácil de probar (Jasmine / Node) y de reutilizar en el simulador HTML.
 */

// ────────────────────────────────────────────────────────────────
// Variables de contexto
// ────────────────────────────────────────────────────────────────

export interface ContextoUso {
  /** V1: dentro de la geocerca (radio de 150 m) de una sede Mi Lector. */
  enZonaBiblioteca: boolean;
  /** V2: hay conexión a Internet (NetworkService de @capacitor/network). */
  conectadoInternet: boolean;
  /** V3: sesión iniciada (Preferences "isLoggedIn" / token en SecureStorage). */
  sesionActiva: boolean;
}

// ────────────────────────────────────────────────────────────────
// Geocerca: sedes Mi Lector (las mismas que geolocation-modal.page.ts)
// ────────────────────────────────────────────────────────────────

export interface Sede {
  nombre: string;
  direccion: string;
  lat: number;
  lng: number;
}

export const SEDES: Sede[] = [
  { nombre: 'Mi Lector CDMX',        direccion: 'Centro Histórico, CDMX',   lat: 19.4326, lng: -99.1332 },
  { nombre: 'Mi Lector Guadalajara', direccion: 'Centro, Guadalajara',     lat: 20.6597, lng: -103.3496 },
  { nombre: 'Mi Lector Monterrey',   direccion: 'Macroplaza, Monterrey',   lat: 25.6866, lng: -100.3161 },
  { nombre: 'Mi Lector Puebla',      direccion: 'Zócalo, Puebla',         lat: 19.0434, lng: -98.1980 },
];

/** Radio (en metros) que define la "zona de biblioteca" alrededor de cada sede. */
export const RADIO_GEOCERCA_METROS = 150;

/** Distancia en metros entre dos coordenadas (fórmula de Haversine). */
export function distanciaHaversineMetros(
  lat1: number, lng1: number, lat2: number, lng2: number,
): number {
  const R = 6371000; // radio terrestre en metros
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export interface InfoZona {
  dentro: boolean;
  distanciaMetros: number;
  sede: Sede | null;
}

/**
 * Evalúa si una coordenada GPS cae dentro de la zona de alguna sede
 * (la sede más cercana y a menos de RADIO_GEOCERCA_METROS).
 */
export function evaluarZona(
  lat: number,
  lng: number,
  radio: number = RADIO_GEOCERCA_METROS,
): InfoZona {
  let sede: Sede | null = null;
  let distancia = Number.POSITIVE_INFINITY;

  for (const s of SEDES) {
    const d = distanciaHaversineMetros(lat, lng, s.lat, s.lng);
    if (d < distancia) {
      distancia = d;
      sede = s;
    }
  }

  return {
    dentro: distancia <= radio,
    distanciaMetros: Math.round(distancia),
    sede,
  };
}

// ────────────────────────────────────────────────────────────────
// Reglas de decisión
// ────────────────────────────────────────────────────────────────

/** Modo global de la app derivado del contexto. */
export type ModoApp =
  | 'COMPLETO'           // en sede + Internet + sesión
  | 'INVITADO_EN_SEDE'   // en sede + Internet, sin sesión
  | 'SOLO_LECTURA_SEDE'  // en sede sin Internet (R3)
  | 'FUERA_ENLINEA'      // fuera de sede con Internet
  | 'OFFLINE_TOTAL';     // fuera de sede sin Internet

export interface DecisionContexto {
  /** R1: botón "Descargar para lectura offline" habilitado. */
  permitirDescarga: boolean;
  /** R2 (rama SI): búsqueda en catálogo en línea habilitada. */
  busquedaEnLinea: boolean;
  /** R2 (rama SI NO): búsqueda restringida a la biblioteca local. */
  busquedaLocal: boolean;
  /** R3: mostrar aviso "conéctate al WiFi de la biblioteca". */
  avisoWifiSala: boolean;
  /** Modo global de la app. */
  modo: ModoApp;
  /** Reglas que se cumplieron, para la UI y la evidencia de pruebas. */
  reglasActivas: string[];
  /** Mensajes explicativos para el usuario (por qué se bloquea algo). */
  mensajes: string[];
}

/**
 * Evalúa las 3 reglas de decisión a partir del contexto.
 * Función pura: misma entrada → misma salida (fácil de probar).
 */
export function evaluarReglas(ctx: ContextoUso): DecisionContexto {
  const reglasActivas: string[] = [];
  const mensajes: string[] = [];

  // R1 — Descarga de libros para lectura offline.
  const permitirDescarga =
    ctx.enZonaBiblioteca && ctx.conectadoInternet && ctx.sesionActiva;

  if (permitirDescarga) {
    reglasActivas.push('R1 · descarga de libros habilitada');
  } else {
    // Motivo del bloqueo (solo cuando la red no es la explicación obvia).
    if (!ctx.enZonaBiblioteca) {
      mensajes.push('Las descargas solo están disponibles dentro de una sede Mi Lector.');
    } else if (!ctx.sesionActiva && ctx.conectadoInternet) {
      mensajes.push('Inicia sesión para descargar libros en la sede.');
    }
  }

  // R2 — Búsqueda de catálogo: en línea o local.
  const busquedaEnLinea = ctx.conectadoInternet;
  const busquedaLocal = !ctx.conectadoInternet;
  reglasActivas.push(
    busquedaEnLinea ? 'R2 · búsqueda en línea' : 'R2 · búsqueda local',
  );
  if (busquedaLocal) {
    mensajes.push('Sin conexión: la búsqueda se limita a tu biblioteca descargada.');
  }

  // R3 — Aviso de WiFi dentro de la sede sin Internet.
  const avisoWifiSala = ctx.enZonaBiblioteca && !ctx.conectadoInternet;
  if (avisoWifiSala) {
    reglasActivas.push('R3 · aviso WiFi en sala');
    mensajes.push('Estás en la biblioteca: conéctate al WiFi de la sede para descargar.');
  }

  // Modo global resultante.
  const modo: ModoApp =
    ctx.enZonaBiblioteca && ctx.conectadoInternet && ctx.sesionActiva ? 'COMPLETO'
    : ctx.enZonaBiblioteca && ctx.conectadoInternet               ? 'INVITADO_EN_SEDE'
    : ctx.enZonaBiblioteca                                        ? 'SOLO_LECTURA_SEDE'
    : ctx.conectadoInternet                                       ? 'FUERA_ENLINEA'
    :                                                                'OFFLINE_TOTAL';

  return {
    permitirDescarga,
    busquedaEnLinea,
    busquedaLocal,
    avisoWifiSala,
    modo,
    reglasActivas,
    mensajes,
  };
}