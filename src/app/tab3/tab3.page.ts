import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent, ToastController } from '@ionic/angular';
import { UsuariosService, Usuario } from '../tab1/usuarios.service';
import { LibrosService, Libro } from '../tab2/libros.service';

interface DiaRegistro {
  etiqueta: string;
  cantidad: number;
  pct: number;
}
interface FilaRanking {
  titulo: string;
  detalle: string;
  cantidad: number;
  pct: number;
}
interface FilaCatalogo {
  etiqueta: string;
  cantidad: number;
  pct: number;
}

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

/**
 * Dashboard del ADMIN: información general de la plataforma
 * (usuarios y catálogo de libros). No muestra estados de lectura:
 * eso es información de cada lector, no de la plataforma.
 */
@Component({
  selector: 'app-tab3',
  templateUrl: 'tab3.page.html',
  styleUrls: ['tab3.page.scss'],
  standalone: true,
  imports: [CommonModule, IonContent],
})
export class Tab3Page {
  cargando = true;
  desdeCache = false;

  // Indicadores
  totalUsuarios = 0;
  nuevosSemana = 0;
  totalLibros = 0;
  titulosDistintos = 0;
  usuariosConLibros = 0;
  catalogoIncompleto = 0;

  // Secciones
  semana: DiaRegistro[] = [];
  topLibros: FilaRanking[] = [];
  topUsuarios: FilaRanking[] = [];
  calidad: FilaCatalogo[] = [];

  constructor(
    private usuariosService: UsuariosService,
    private librosService: LibrosService,
    private cdr: ChangeDetectorRef,
    private toastController: ToastController
  ) {}

  ionViewWillEnter() {
    this.cargar();
  }

  async cargar() {
    try {
      const [usuarios, libros] = await Promise.all([
        this.usuariosService.obtenerUsuarios(),
        this.librosService.obtenerLibros(),
      ]);
      this.desdeCache = usuarios.fromCache || libros.fromCache;
      this.calcular(usuarios.data, libros.data);
    } catch (error: any) {
      console.error('Error al cargar el dashboard del admin', error);
      this.presentToast(error?.response?.data?.message || 'No se pudo cargar el dashboard');
    } finally {
      this.cargando = false;
      this.cdr.detectChanges();
    }
  }

  private calcular(usuarios: Usuario[], libros: Libro[]) {
    // ── Usuarios ──
    this.totalUsuarios = usuarios.length;
    this.semana = this.registrosUltimaSemana(usuarios);
    this.nuevosSemana = this.semana.reduce((s, d) => s + d.cantidad, 0);

    // ── Catálogo ──
    this.totalLibros = libros.length;

    const porTitulo = new Map<string, { libro: Libro; cantidad: number }>();
    for (const l of libros) {
      const clave = this.claveLibro(l);
      const previo = porTitulo.get(clave);
      if (previo) {
        previo.cantidad++;
      } else {
        porTitulo.set(clave, { libro: l, cantidad: 1 });
      }
    }
    this.titulosDistintos = porTitulo.size;
    this.topLibros = this.aRanking(
      [...porTitulo.values()].map((x) => ({ titulo: x.libro.titulo, detalle: x.libro.autor, cantidad: x.cantidad }))
    );

    // ── Usuarios con más libros (solo cuántos tienen, no qué leen) ──
    const porUsuario = new Map<string, { nombre: string; cantidad: number }>();
    for (const l of libros) {
      const id = String(l.usuario_id ?? l.usuario_email ?? '');
      if (!id) continue;
      const nombre = l.usuario_nombre || l.usuario_email || `Usuario #${l.usuario_id}`;
      const previo = porUsuario.get(id);
      if (previo) {
        previo.cantidad++;
      } else {
        porUsuario.set(id, { nombre, cantidad: 1 });
      }
    }
    this.usuariosConLibros = porUsuario.size;
    this.topUsuarios = this.aRanking(
      [...porUsuario.values()].map((x) => ({ titulo: x.nombre, detalle: '', cantidad: x.cantidad }))
    );

    // ── Calidad del catálogo (qué datos le faltan a los libros) ──
    const sinPortada = libros.filter((l) => !l.portada_url).length;
    const sinPaginas = libros.filter((l) => !(Number(l.paginas_totales) > 0)).length;
    const sinIsbn = libros.filter((l) => !(l.isbn ?? '').trim()).length;
    this.catalogoIncompleto = libros.filter(
      (l) => !l.portada_url || !(Number(l.paginas_totales) > 0) || !(l.isbn ?? '').trim()
    ).length;

    const pct = (n: number) => (this.totalLibros > 0 ? (n / this.totalLibros) * 100 : 0);
    this.calidad = [
      { etiqueta: 'Sin portada', cantidad: sinPortada, pct: pct(sinPortada) },
      { etiqueta: 'Sin número de páginas', cantidad: sinPaginas, pct: pct(sinPaginas) },
      { etiqueta: 'Sin ISBN', cantidad: sinIsbn, pct: pct(sinIsbn) },
    ];
  }

  /** Un mismo libro agregado por varios usuarios cuenta como un solo título */
  private claveLibro(l: Libro): string {
    const isbn = (l.isbn ?? '').trim().toLowerCase();
    return isbn || `${(l.titulo ?? '').trim().toLowerCase()}|${(l.autor ?? '').trim().toLowerCase()}`;
  }

  private aRanking(filas: { titulo: string; detalle: string; cantidad: number }[]): FilaRanking[] {
    const top = filas.sort((a, b) => b.cantidad - a.cantidad).slice(0, 5);
    const max = Math.max(1, ...top.map((f) => f.cantidad));
    return top.map((f) => ({ ...f, pct: (f.cantidad / max) * 100 }));
  }

  private claveDia(d: Date): string {
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }

  /** Registros de usuarios por día en los últimos 7 días (incluye hoy) */
  private registrosUltimaSemana(usuarios: Usuario[]): DiaRegistro[] {
    const dias: { clave: string; etiqueta: string }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dias.push({ clave: this.claveDia(d), etiqueta: `${DIAS[d.getDay()]} ${d.getDate()}` });
    }
    const conteo = dias.map((dia) => ({
      etiqueta: dia.etiqueta,
      cantidad: usuarios.filter((u) => (u.created_at ?? '').slice(0, 10) === dia.clave).length,
    }));
    const max = Math.max(1, ...conteo.map((c) => c.cantidad));
    return conteo.map((c) => ({ ...c, pct: (c.cantidad / max) * 100 }));
  }

  private async presentToast(message: string) {
    const toast = await this.toastController.create({ message, duration: 2500, position: 'bottom' });
    await toast.present();
  }
}
