    /**
 * reglas-contexto.spec.ts — Evidencia automatizada de los escenarios de prueba.
 * Se ejecuta con:  ng test  (Karma + Jasmine, ya configurado en el proyecto).
 *
 * Cubre los 3 escenarios pedidos y 2 adicionales, más la geocerca.
 */
import {
  evaluarReglas,
  evaluarZona,
  distanciaHaversineMetros,
  RADIO_GEOCERCA_METROS,
} from './reglas-contexto';

describe('Motor de reglas de contexto — Mi Lector', () => {
  // ── ESCENARIO 1 (pedido): en la sede, con Internet y sesión iniciada ──
  it('E1: en sede + Internet + sesión → habilita descarga y búsqueda en línea', () => {
    const d = evaluarReglas({ enZonaBiblioteca: true, conectadoInternet: true, sesionActiva: true });

    expect(d.permitirDescarga).toBeTrue();            // R1 se cumple
    expect(d.busquedaEnLinea).toBeTrue();            // R2 rama SI
    expect(d.busquedaLocal).toBeFalse();
    expect(d.avisoWifiSala).toBeFalse();             // R3 no aplica
    expect(d.modo).toBe('COMPLETO');
    expect(d.reglasActivas).toContain('R1 · descarga de libros habilitada');
    expect(d.reglasActivas).toContain('R2 · búsqueda en línea');
    expect(d.mensajes.length).toBe(0);               // nada bloqueado → sin avisos
  });

  // ── ESCENARIO 2 (pedido): en la sede, con Internet pero SIN sesión ──
  it('E2: en sede + Internet + sin sesión → bloquea descarga, mantiene búsqueda', () => {
    const d = evaluarReglas({ enZonaBiblioteca: true, conectadoInternet: true, sesionActiva: false });

    expect(d.permitirDescarga).toBeFalse();          // R1 no se cumple (falta sesión)
    expect(d.busquedaEnLinea).toBeTrue();            // R2 sigue en línea
    expect(d.modo).toBe('INVITADO_EN_SEDE');
    expect(d.mensajes.join(' ')).toContain('Inicia sesión');
  });

  // ── ESCENARIO 3 (pedido): en la sede PERO sin Internet ──
  it('E3: en sede + sin Internet → aviso de WiFi de la biblioteca y búsqueda local', () => {
    const d = evaluarReglas({ enZonaBiblioteca: true, conectadoInternet: false, sesionActiva: true });

    expect(d.permitirDescarga).toBeFalse();          // sin red no hay descarga
    expect(d.busquedaEnLinea).toBeFalse();           // R2 rama SI NO
    expect(d.busquedaLocal).toBeTrue();
    expect(d.avisoWifiSala).toBeTrue();              // R3 se dispara
    expect(d.modo).toBe('SOLO_LECTURA_SEDE');
    expect(d.reglasActivas).toContain('R3 · aviso WiFi en sala');
  });

  // ── ESCENARIO 4 (extra): fuera de la sede con Internet ──
  it('E4: fuera de sede + Internet → descargas bloqueadas con motivo, búsqueda en línea', () => {
    const d = evaluarReglas({ enZonaBiblioteca: false, conectadoInternet: true, sesionActiva: true });

    expect(d.permitirDescarga).toBeFalse();          // R1 falla por zona
    expect(d.busquedaEnLinea).toBeTrue();
    expect(d.avisoWifiSala).toBeFalse();
    expect(d.modo).toBe('FUERA_ENLINEA');
    expect(d.mensajes.join(' ')).toContain('dentro de una sede');
  });

  // ── ESCENARIO 5 (extra): fuera de la sede y sin Internet ──
  it('E5: fuera de sede + sin Internet → modo offline total, solo biblioteca local', () => {
    const d = evaluarReglas({ enZonaBiblioteca: false, conectadoInternet: false, sesionActiva: false });

    expect(d.permitirDescarga).toBeFalse();
    expect(d.busquedaEnLinea).toBeFalse();
    expect(d.busquedaLocal).toBeTrue();
    expect(d.avisoWifiSala).toBeFalse();             // no está en la sede
    expect(d.modo).toBe('OFFLINE_TOTAL');
  });

  // ── Geocerca (V1) ──
  it('geocerca: el zócalo de CDMX está dentro de la sede Mi Lector CDMX', () => {
    const z = evaluarZona(19.4326, -99.1332);
    expect(z.dentro).toBeTrue();
    expect(z.sede?.nombre).toBe('Mi Lector CDMX');
    expect(z.distanciaMetros).toBeLessThan(RADIO_GEOCERCA_METROS + 1);
  });

  it('geocerca: un punto a ~4 km queda fuera de la zona', () => {
    const z = evaluarZona(19.4600, -99.1300); // Polanco/Condesa ≈ 3–4 km del centro
    expect(z.dentro).toBeFalse();
    expect(z.distanciaMetros).toBeGreaterThan(RADIO_GEOCERCA_METROS);
  });

  it('Haversine: distancia 0 entre coordenadas idénticas', () => {
    expect(distanciaHaversineMetros(19.4326, -99.1332, 19.4326, -99.1332)).toBe(0);
  });
});