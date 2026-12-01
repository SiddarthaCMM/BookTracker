import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonApp, IonRouterOutlet, ToastController } from '@ionic/angular';
import axios from 'axios';
import { Preferences } from '@capacitor/preferences';
import { AuthService } from './services/auth.service';
import { buildApiUrl } from './api-config';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  standalone: true,
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent implements OnInit {
  private router = inject(Router);
  private authService = inject(AuthService);
  private toastController = inject(ToastController);

  constructor() {
    axios.defaults.baseURL = buildApiUrl(null);
    axios.defaults.timeout = 15000;
    this.configurarInterceptores();
  }

  async ngOnInit() {
    const { value: ipGuardada } = await Preferences.get({ key: 'api_ip' });
    axios.defaults.baseURL = buildApiUrl(ipGuardada);
  }

  private configurarInterceptores() {
    // 1. Adjunta el token (leído del almacenamiento seguro) a TODAS las
    //    peticiones a nuestra API (nunca a sitios externos).
    axios.interceptors.request.use(async (config) => {
      const esExterna = /^https?:\/\//i.test(config.url ?? '');
      if (!esExterna) {
        const token = await this.authService.obtenerToken();
        if (token) {
          config.headers.set('X-Auth-Token', token);
        }
      }
      return config;
    });

    // 2. RF-AUT-06: manejo diferenciado de 401 y 403.
    axios.interceptors.response.use(
      (response) => response,
      async (error) => {
        const url: string = error?.config?.url ?? '';
        const esExterna = /^https?:\/\//i.test(url);

        // Endpoints públicos o de auth que NO disparan cierre de sesión:
        const esPublico =
          url.includes('login.php') ||
          url.includes('register.php') ||
          url.includes('forgot_password.php') ||
          url.includes('reset_password.php') ||
          url.includes('logout.php');

        const status = error?.response?.status;

        // ---- 401: sesión expirada o token inválido ----
        // Limpia sesión + caché, muestra toast y redirige a /login.
        if (status === 401 && !esExterna && !esPublico) {
          await this.authService.cerrarSesion();
          await this.presentToast('Tu sesión expiró');
          this.router.navigateByUrl('/login');
        }

        // ---- 403: acción prohibida (rol insuficiente o cuenta desactivada) ----
        // NO cierra sesión. Solo muestra un toast.
        // El usuario sigue logueado; se le niega esta acción concreta.
        else if (status === 403 && !esExterna && !esPublico) {
          const msg = error?.response?.data?.message || 'No tienes permiso para esta acción';
          await this.presentToast(msg);
        }

        return Promise.reject(error);
      }
    );
  }

  private async presentToast(message: string): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2500,
      position: 'bottom',
      color: 'danger',
    });
    await toast.present();
  }
}