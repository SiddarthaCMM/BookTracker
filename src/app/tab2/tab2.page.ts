import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonButton, IonModal, IonHeader, IonToolbar, IonTitle, IonButtons, IonInput, IonItem, IonIcon, ToastController, AlertController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { bookOutline, createOutline, trashOutline, closeCircle, personOutline } from 'ionicons/icons';
import { LibrosService, Libro, normalizarLibro } from './libros.service';

/**
 * Biblioteca general (ADMIN).
 * El admin NO lee libros: aquí solo administra el catálogo (editar datos
 * del libro o eliminarlo). El estado, el progreso y la calificación son
 * de cada lector y no se tocan desde esta pantalla.
 */
@Component({
  selector: 'app-tab2',
  templateUrl: 'tab2.page.html',
  styleUrls: ['tab2.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonButton, IonModal, IonHeader, IonToolbar, IonTitle, IonButtons, IonInput, IonItem, IonIcon],
})
export class Tab2Page {
  libros: Libro[] = [];
  isModalOpen = false;
  libroEditando: Libro | null = null;
  guardando = false;

  constructor(
    private toastController: ToastController,
    private alertController: AlertController,
    private cdr: ChangeDetectorRef,
    private librosService: LibrosService
  ) {
    addIcons({ 'book-outline': bookOutline, 'create-outline': createOutline, 'trash-outline': trashOutline, 'close-circle': closeCircle, 'person-outline': personOutline });
  }

  ionViewWillEnter() {
    this.obtenerLibros();
  }

  async obtenerLibros() {
    try {
      const result = await this.librosService.obtenerLibros();
      this.libros = result.data;
      this.cdr.markForCheck();
      if (result.fromCache) {
        this.presentToast('Sin conexión: mostrando libros guardados localmente.');
      }
    } catch (error: any) {
      this.presentToast(error.response?.data?.message || 'Error al cargar libros.');
    }
  }

  /** Nombre de a quién pertenece el ejemplar (para mostrarlo en pantalla y alertas) */
  duenio(libro: Libro): string {
    return libro.usuario_nombre || libro.usuario_email || '';
  }

  abrirModalEditar(libro: Libro) {
    // Copia: si cancela, la fila de la tabla no cambia
    this.libroEditando = normalizarLibro({ ...libro });
    this.isModalOpen = true;
  }

  cerrarModal() {
    this.isModalOpen = false;
  }

  async guardarLibro() {
    if (this.guardando || !this.libroEditando) {
      return;
    }
    const l = this.libroEditando;
    l.titulo = (l.titulo ?? '').trim();
    l.autor = (l.autor ?? '').trim();

    if (!l.titulo || !l.autor) {
      this.presentToast('Título y autor son obligatorios');
      return;
    }

    // ion-input type="number" puede devolver texto: lo normalizamos
    l.paginas_totales = Math.max(0, Math.floor(Number(l.paginas_totales) || 0));

    // No se puede dejar el libro con menos páginas de las que el lector ya avanzó
    const leidas = Number(l.paginas_leidas) || 0;
    if (l.paginas_totales > 0 && leidas > l.paginas_totales) {
      this.presentToast(`El lector ya leyó ${leidas} páginas: el total no puede ser menor`);
      return;
    }

    this.guardando = true;
    try {
      // Estado, páginas leídas y calificación viajan sin cambios (son del lector)
      await this.librosService.actualizarLibro(l.id || '', l);
      this.presentToast('Libro actualizado');
      this.cerrarModal();
      await this.obtenerLibros();
    } catch (error: any) {
      this.presentToast(error.response?.data?.message || 'Error en el servidor');
    } finally {
      this.guardando = false;
    }
  }

  async eliminarLibro(libro: Libro) {
    if (!libro.id) {
      return;
    }
    const id = libro.id;
    const quien = this.duenio(libro);
    const alert = await this.alertController.create({
      header: 'Confirmar',
      message: quien
        ? `¿Eliminar "${libro.titulo}" de la biblioteca de ${quien}?`
        : `¿Eliminar "${libro.titulo}"?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            try {
              await this.librosService.eliminarLibro(id);
              this.presentToast('Libro eliminado');
              await this.obtenerLibros();
            } catch (error: any) {
              this.presentToast(error.response?.data?.message || 'Error al eliminar');
            }
          },
        },
      ],
    });
    await alert.present();
  }

  async presentToast(message: string) {
    const toast = await this.toastController.create({ message, duration: 2000, position: 'bottom' });
    await toast.present();
  }
}
