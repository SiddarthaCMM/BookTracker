import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent, IonHeader, IonToolbar, IonTitle, IonList, IonItem, IonThumbnail, IonLabel } from '@ionic/angular';
import { LibrosService } from '../tab2/libros.service';
import { ContextRulesService } from '../contexto/context-rules.service';

@Component({
  selector: 'app-user-biblioteca',
  templateUrl: './user-biblioteca.page.html',
  styleUrls: ['./user-biblioteca.page.scss'],
  standalone: true,
  imports: [CommonModule, IonContent, IonHeader, IonToolbar, IonTitle, IonList, IonItem, IonThumbnail, IonLabel]
})
export class UserBibliotecaPage {
  libros: any[] = [];

  // Filtro de estantería: 'Todos' | 'Leyendo' | 'Pendiente' | 'Leído'
  filtro = 'Todos';

  constructor(
    private librosService: LibrosService,
    private cdr: ChangeDetectorRef,
    public ctxRules: ContextRulesService
  ) {}

  get librosFiltrados(): any[] {
    return this.filtro === 'Todos'
      ? this.libros
      : this.libros.filter((l) => l.estado === this.filtro);
  }

  contar(estado: string): number {
    return this.libros.filter((l) => l.estado === estado).length;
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
}