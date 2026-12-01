/**
 * ejecutar-escenarios.ts — Ejecuta los escenarios de prueba del motor de reglas
 * y muestra la evidencia con veredicto PASS/FAIL.
 *
 * Forma de ejecutarlo (Node 22.6+ ejecuta TypeScript directamente):
 *   node ejecutar-escenarios.ts
 *
 * NOTA: este archivo es solo una herramienta de evidencia; NO se compila con
 * Angular (por eso el import lleva la extensión .ts, que Node sí acepta).
 */
import assert from 'node:assert/strict';
import {
  evaluarReglas,
  evaluarZona,
  RADIO_GEOCERCA_METROS,
  type ContextoUso,
  type DecisionContexto,
} from './src/app/contexto/reglas-contexto.ts';

interface Escenario {
  id: string;
  titulo: string;
  contexto: ContextoUso;
  esperado: Partial<DecisionContexto>;
}

const escenarios: Escenario[] = [
  {
    id: 'E1',
    titulo: 'Dentro de la sede, con Internet y sesión iniciada',
    contexto: { enZonaBiblioteca: true, conectadoInternet: true, sesionActiva: true },
    esperado: {
      permitirDescarga: true, busquedaEnLinea: true, busquedaLocal: false,
      avisoWifiSala: false, modo: 'COMPLETO',
    },
  },
  {
    id: 'E2',
    titulo: 'Dentro de la sede, con Internet pero SIN sesión',
    contexto: { enZonaBiblioteca: true, conectadoInternet: true, sesionActiva: false },
    esperado: {
      permitirDescarga: false, busquedaEnLinea: true, busquedaLocal: false,
      avisoWifiSala: false, modo: 'INVITADO_EN_SEDE',
    },
  },
  {
    id: 'E3',
    titulo: 'Dentro de la sede PERO sin Internet',
    contexto: { enZonaBiblioteca: true, conectadoInternet: false, sesionActiva: true },
    esperado: {
      permitirDescarga: false, busquedaEnLinea: false, busquedaLocal: true,
      avisoWifiSala: true, modo: 'SOLO_LECTURA_SEDE',
    },
  },
  {
    id: 'E4',
    titulo: 'Fuera de la sede, con Internet',
    contexto: { enZonaBiblioteca: false, conectadoInternet: true, sesionActiva: true },
    esperado: {
      permitirDescarga: false, busquedaEnLinea: true, busquedaLocal: false,
      avisoWifiSala: false, modo: 'FUERA_ENLINEA',
    },
  },
  {
    id: 'E5',
    titulo: 'Fuera de la sede y sin Internet',
    contexto: { enZonaBiblioteca: false, conectadoInternet: false, sesionActiva: false },
    esperado: {
      permitirDescarga: false, busquedaEnLinea: false, busquedaLocal: true,
      avisoWifiSala: false, modo: 'OFFLINE_TOTAL',
    },
  },
];

const si = (b: boolean) => (b ? 'SI' : 'NO');

console.log('MOTOR DE REGLAS DE CONTEXTO - MI LECTOR');
console.log('Radio de geocerca: ' + RADIO_GEOCERCA_METROS + ' m alrededor de cada sede');
console.log('='.repeat(72));

let pasados = 0;
let fallidos = 0;

for (const e of escenarios) {
  const d = evaluarReglas(e.contexto);

  console.log(`${e.id} | ${e.titulo}`);
  console.log(`   contexto: zona=${si(e.contexto.enZonaBiblioteca)} internet=${si(e.contexto.conectadoInternet)} sesion=${si(e.contexto.sesionActiva)}`);
  console.log(`   decision: modo=${d.modo} | descargar=${si(d.permitirDescarga)} | busquedaEnLinea=${si(d.busquedaEnLinea)} | busquedaLocal=${si(d.busquedaLocal)} | avisoWifi=${si(d.avisoWifiSala)}`);
  console.log(`   reglas activas: ${d.reglasActivas.join(' / ')}`);
  if (d.mensajes.length > 0) {
    for (const m of d.mensajes) console.log(`   aviso UI: "${m}"`);
  }

  // Verificación automática contra el resultado esperado.
  const problemas: string[] = [];
  for (const [clave, valor] of Object.entries(e.esperado)) {
    const real = (d as unknown as Record<string, unknown>)[clave];
    if (real !== valor) {
      problemas.push(`${clave}: esperado=${String(valor)}, real=${String(real)}`);
    }
  }

  if (problemas.length === 0) {
    pasados++;
    console.log(`   VEREDICTO: PASS`);
  } else {
    fallidos++;
    console.log(`   VEREDICTO: FAIL -> ${problemas.join('; ')}`);
  }
  console.log('-'.repeat(72));
}

// ── Pruebas de la geocerca (variable V1) ──
console.log('GEOCERCA (variable V1)');
const enSede = evaluarZona(19.4326, -99.1332);   // zocalo CDMX = coordenada de la sede
const lejos = evaluarZona(19.4620, -99.1200);   // ~3.5 km al norte (fuera)

console.log(`   Punto en la sede CDMX   -> dentro=${si(enSede.dentro)} (a ${enSede.distanciaMetros} m de ${enSede.sede?.nombre})`);
console.log(`   Punto a ~3.5 km de la sede -> dentro=${si(lejos.dentro)} (a ${lejos.distanciaMetros} m de ${lejos.sede?.nombre})`);

assert.equal(enSede.dentro, true, 'el punto en la sede debe estar DENTRO');
assert.equal(lejos.dentro, false, 'el punto lejano debe estar FUERA');
pasados++;
console.log('   VEREDICTO: PASS (geocerca correcta)');
console.log('='.repeat(72));
console.log(`RESUMEN: ${pasados} PASS / ${fallidos} FAIL`);

if (fallidos > 0) {
  process.exit(1);
}