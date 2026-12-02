import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent } from '@ionic/angular';
import { LibrosService, Libro } from '../tab2/libros.service';

interface FilaCalificacion {
  estrellas: number;
  cantidad: number;
  pct: number;
}

@Component({
  selector: 'app-user-dashboard',
  templateUrl: './user-dashboard.page.html',
  styleUrls: ['./user-dashboard.page.scss'],
  standalone: true,
  imports: [CommonModule, IonContent],
})
export class UserDashboardPage {
  cargando = true;
  desdeCache = false;

  libros: Libro[] = [];
  leyendo: Libro[] = [];
  porLeer: Libro[] = [];

  total = 0;
  numLeyendo = 0;
  numLeidos = 0;
  numPendientes = 0;
  paginasLeidas = 0;
  promedio = 0;
  calificados = 0;
  calificaciones: FilaCalificacion[] = [];

  constructor(
    private librosService: LibrosService,
    private cdr: ChangeDetectorRef
  ) {}

  ionViewWillEnter() {
    this.cargar();
  }

  async cargar() {
    try {
      // Solo los libros del propio usuario (el token lo agrega el interceptor de axios)
      const result = await this.librosService.obtenerLibros();
      this.libros = result.data;
      this.desdeCache = result.fromCache;
      this.calcular();
    } catch (error) {
      console.error('Error al cargar el dashboard del usuario', error);
    } finally {
      this.cargando = false;
      this.cdr.detectChanges();
    }
  }

  private calcular() {
    const l = this.libros;

    this.total = l.length;
    this.leyendo = l.filter((x) => x.estado === 'Leyendo');
    this.porLeer = l.filter((x) => x.estado === 'Pendiente');
    this.numLeyendo = this.leyendo.length;
    this.numPendientes = this.porLeer.length;
    this.numLeidos = l.filter((x) => x.estado === 'Leído').length;

    // Un libro "Leído" cuenta completo aunque no tenga las páginas registradas
    this.paginasLeidas = l.reduce((suma, x) => {
      const totales = Number(x.paginas_totales) || 0;
      const leidas = Number(x.paginas_leidas) || 0;
      if (x.estado === 'Leído') {
        return suma + Math.max(leidas, totales);
      }
      return suma + (totales > 0 ? Math.min(leidas, totales) : leidas);
    }, 0);

    // Calificaciones (solo libros calificados)
    const calificados = l.filter((x) => (Number(x.calificacion) || 0) > 0);
    this.calificados = calificados.length;
    this.promedio = calificados.length
      ? calificados.reduce((s, x) => s + (Number(x.calificacion) || 0), 0) / calificados.length
      : 0;

    const conteo = [5, 4, 3, 2, 1].map((estrellas) => ({
      estrellas,
      cantidad: calificados.filter((x) => Number(x.calificacion) === estrellas).length,
    }));
    const max = Math.max(1, ...conteo.map((c) => c.cantidad));
    this.calificaciones = conteo.map((c) => ({ ...c, pct: (c.cantidad / max) * 100 }));
  }

  /** % de un estado sobre el total de la biblioteca (para la barra apilada) */
  pctEstado(cantidad: number): number {
    return this.total > 0 ? (cantidad / this.total) * 100 : 0;
  }

  /** % de progreso de un libro, acotado a 0-100 */
  progreso(l: Libro): number {
    const totales = Number(l.paginas_totales) || 0;
    if (totales <= 0) return 0;
    const pct = ((Number(l.paginas_leidas) || 0) / totales) * 100;
    return Math.max(0, Math.min(100, pct));
  }
}