/**
 * context-rules.service.ts — Servicio Angular que alimenta el motor de reglas
 * con las variables de contexto REALES de Mi Lector y expone las decisiones
 * a la interfaz (componentes/páginas).
 *
 * Fuente de cada variable:
 *   V1 enZonaBiblioteca → GPS (web: navigator.geolocation / nativo: @capacitor/geolocation)
 *                         comparado contra SEDES con evaluarZona() (geocerca de 150 m).
 *   V2 conectadoInternet → NetworkService (tu servicio existente, @capacitor/network).
 *   V3 sesionActiva      → Preferences "isLoggedIn" (clave que usa tu AuthService).
 *
 * Uso básico en una página (p. ej. user-biblioteca o user-inicio):
 *   constructor(public ctxRules: ContextRulesService) {}
 *   ionViewWillEnter() { this.ctxRules.iniciar(); }
 *   // en la plantilla: *ngIf="ctxRules.decisiones$ | async as d" → d.permitirDescarga
 */
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Preferences } from '@capacitor/preferences';
import { Geolocation } from '@capacitor/geolocation';
import { NetworkService } from '../network.service';
import {
  ContextoUso,
  DecisionContexto,
  InfoZona,
  evaluarReglas,
  evaluarZona,
} from './reglas-contexto';

@Injectable({ providedIn: 'root' })
export class ContextRulesService {
  /** Contexto actual (las 3 variables). */
  private contexto: ContextoUso = {
    enZonaBiblioteca: false,
    conectadoInternet: true,
    sesionActiva: false,
  };

  /** Decisiones resultantes de evaluar las 3 reglas. */
  private decisiones = new BehaviorSubject<DecisionContexto>(
    evaluarReglas(this.contexto),
  );
  decisiones$: Observable<DecisionContexto> = this.decisiones.asObservable();

  /** Información de geocerca (sede más cercana y distancia), para la UI. */
  private zona = new BehaviorSubject<InfoZona | null>(null);
  zona$: Observable<InfoZona | null> = this.zona.asObservable();

  constructor(private network: NetworkService) {
    // V2: reaccionar en tiempo real a los cambios de red.
    this.network.isOnline$.subscribe((online) => {
      this.contexto.conectadoInternet = online;
      this.recalcular();
    });
  }

  /** Punto de arranque: refresca sesión y ubicación. Llamarlo al entrar a la app/página. */
  async iniciar(): Promise<void> {
    await this.refrescarSesion();
    await this.refrescarUbicacion();
  }

  /** V3: leer la sesión desde Preferences (clave usada por AuthService.guardarSesion). */
  async refrescarSesion(): Promise<void> {
    try {
      const { value } = await Preferences.get({ key: 'isLoggedIn' });
      this.contexto.sesionActiva = value === 'true';
    } catch {
      this.contexto.sesionActiva = false;
    }
    this.recalcular();
  }

  /** V1: obtener el GPS y evaluar la geocerca de las sedes Mi Lector. */
  async refrescarUbicacion(): Promise<void> {
    try {
      let lat: number;
      let lng: number;

      const esWeb = !(window as any)?.Capacitor?.isNativePlatform?.();

      if (esWeb) {
        // ── WEB: API de HTML5 (mismo patrón que geolocation-modal.page.ts) ──
        if (!navigator.geolocation) {
          throw new Error('Geolocalización no soportada');
        }
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0,
          });
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } else {
        // ── NATIVO (Android/iOS): @capacitor/geolocation ──
        const permiso = await Geolocation.checkPermissions();
        if (permiso.location !== 'granted') {
          const req = await Geolocation.requestPermissions({ permissions: ['location'] });
          if (req.location !== 'granted') {
            throw new Error('Permiso de ubicación denegado');
          }
        }
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      }

      const info = evaluarZona(lat, lng);
      this.zona.next(info);
      this.contexto.enZonaBiblioteca = info.dentro; // sin GPS/permiso → fuera de zona
    } catch {
      // Permiso denegado, GPS apagado o timeout: se asume FUERA de la zona.
      this.contexto.enZonaBiblioteca = false;
    }
    this.recalcular();
  }

  /**
   * Para pruebas (Cypress) o depuración: fuerza parte del contexto y
   * recalcula las reglas. Ej.: forzarContexto({ conectadoInternet: false }).
   */
  forzarContexto(parcial: Partial<ContextoUso>): void {
    this.contexto = { ...this.contexto, ...parcial };
    this.recalcular();
  }

  /** Última decisión emitida (útil fuera de plantillas). */
  obtenerDecisiones(): DecisionContexto {
    return this.decisiones.value;
  }

  private recalcular(): void {
    this.decisiones.next(evaluarReglas(this.contexto));
  }
}   