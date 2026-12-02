import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, ToastController } from '@ionic/angular';
import { LibrosService } from '../tab2/libros.service';
import { ContextRulesService } from '../contexto/context-rules.service';

@Component({
  selector: 'app-user-biblioteca',
  templateUrl: './user-biblioteca.page.html',
  styleUrls: ['./user-biblioteca.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent]
})
export class UserBibliotecaPage {
  libros: any[] = [];

  // Filtro de estantería: 'Todos' | 'Leyendo' | 'Pendiente' | 'Leído'
  filtro = 'Todos';

  // Para pintar las 5 estrellas
  readonly estrellas = [1, 2, 3, 4, 5];

  constructor(
    private librosService: LibrosService,
    private cdr: ChangeDetectorRef,
    public ctxRules: ContextRulesService,
    private toastController: ToastController
  ) {}

  get librosFiltrados(): any[] {
    return this.filtro === 'Todos'
      ? this.libros
      : this.libros.filter((l) => l.estado === this.filtro);
  }

  contar(estado: string): number {
    return this.libros.filter((l) => l.estado === estado).length;
  }

  // % de progreso acotado 0-100, para el ancho de la barra
  progreso(l: any): number {
    if (!l.paginas_totales || l.paginas_totales <= 0) return 0;
    const pct = ((Number(l.paginas_leidas) || 0) / l.paginas_totales) * 100;
    return Math.max(0, Math.min(100, pct));
  }

  ionViewWillEnter() {
    this.cargarLibros();
    this.ctxRules.iniciar();   // evalúa V1 (GPS), V2 (red) y V3 (sesión)
  }

  async cargarLibros() {
    try {
      const result = await this.librosService.obtenerLibros();
      this.libros = result.data;
      this.cdr.detectChanges();
    } catch (error) {
      console.error('Error al cargar biblioteca', error);
    }
  }

  // ── Botones de estantería: Por leer / Leyendo / Leído ──
  async cambiarEstado(l: any, estado: string) {
    if (l.estado === estado || l.actualizando) return;

    const anterior = { estado: l.estado, paginas_leidas: l.paginas_leidas };

    // Actualización optimista: la card reacciona al instante
    l.estado = estado;
    if (estado === 'Leído' && l.paginas_totales > 0) {
      l.paginas_leidas = l.paginas_totales;   // barra al 100%
    } else if (estado === 'Pendiente') {
      l.paginas_leidas = 0;                   // reinicia la barra
    }
    l.actualizando = true;
    this.cdr.detectChanges();

    try {
      await this.librosService.actualizarProgreso(l.id, {
        estado,
        paginas_leidas: Number(l.paginas_leidas) || 0,
      });
      this.presentToast(estado === 'Pendiente' ? 'Movido a "Por leer"' : `Movido a "${estado}"`);
    } catch (error: any) {
      // El servidor rechazó el cambio: revertir
      l.estado = anterior.estado;
      l.paginas_leidas = anterior.paginas_leidas;
      this.presentToast(error?.response?.data?.message || 'No se pudo cambiar el estado');
    } finally {
      l.actualizando = false;
      this.cdr.detectChanges();
    }
  }

  // ── Input de páginas leídas ──
  async guardarPaginas(l: any) {
    if (l.actualizando) return;

    const antes = l.paginas_leidas;
    let paginas = Math.max(0, Math.floor(Number(l.paginas_leidas) || 0));
    if (l.paginas_totales > 0 && paginas > l.paginas_totales) {
      paginas = l.paginas_totales;   // no pasar del final del libro
    }
    l.paginas_leidas = paginas;
    l.actualizando = true;
    this.cdr.detectChanges();

    try {
      await this.librosService.actualizarProgreso(l.id, { paginas_leidas: paginas });
      this.presentToast('Progreso guardado');
    } catch (error: any) {
      l.paginas_leidas = antes;
      this.presentToast(error?.response?.data?.message || 'No se pudo guardar el progreso');
    } finally {
      l.actualizando = false;
      this.cdr.detectChanges();
    }
  }

  // ── Libros sin total de páginas: el usuario lo captura para activar la barra ──
  async guardarTotal(l: any) {
    if (l.actualizando) return;

    const total = Math.floor(Number(l.totalInput) || 0);
    if (total <= 0) {
      this.presentToast('Escribe cuántas páginas tiene el libro');
      return;
    }

    const antes = l.paginas_totales;
    l.paginas_totales = total;
    l.actualizando = true;
    this.cdr.detectChanges();

    try {
      await this.librosService.actualizarProgreso(l.id, { paginas_totales: total });
      this.presentToast('Total de páginas guardado');
    } catch (error: any) {
      l.paginas_totales = antes;
      this.presentToast(error?.response?.data?.message || 'No se pudo guardar el total de páginas');
    } finally {
      l.actualizando = false;
      this.cdr.detectChanges();
    }
  }

  // ── Calificación con estrellas (tocar la misma estrella otra vez la quita) ──
  async calificar(l: any, estrellas: number) {
    if (l.actualizando) return;

    const anterior = Number(l.calificacion) || 0;
    const nueva = anterior === estrellas ? 0 : estrellas;

    l.calificacion = nueva;
    l.actualizando = true;
    this.cdr.detectChanges();

    try {
      await this.librosService.actualizarProgreso(l.id, { calificacion: nueva });
      this.presentToast(nueva === 0 ? 'Calificación quitada' : `Calificación guardada: ${nueva} ${nueva === 1 ? 'estrella' : 'estrellas'}`);
    } catch (error: any) {
      l.calificacion = anterior;
      this.presentToast(error?.response?.data?.message || 'No se pudo guardar la calificación');
    } finally {
      l.actualizando = false;
      this.cdr.detectChanges();
    }
  }

  async presentToast(message: string) {
    const toast = await this.toastController.create({ message, duration: 2000, position: 'bottom' });
    await toast.present();
  }
}
