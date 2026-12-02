import { Injectable } from '@angular/core';
import axios from 'axios';
import { Storage } from '@ionic/storage-angular';

export interface Libro {
  id?: string;
  titulo: string;
  autor: string;
  isbn: string;
  paginas_totales: number;
  paginas_leidas?: number;
  estado: string;
  calificacion?: number;
  portada_url: string;
  // Solo llegan en la biblioteca general del admin:
  usuario_id?: number | string;
  usuario_nombre?: string;
  usuario_email?: string;
}

/**
 * La BD guarda los estados en inglés ('want_to_read' | 'reading' | 'completed')
 * pero la app trabaja en español. Traduce cualquier estado que llegue.
 * (Esto arregla el "want_to_read" aunque el backend devuelva el valor crudo.)
 */
export function normalizarEstado(estado: any): string {
  const mapa: Record<string, string> = {
    want_to_read: 'Pendiente',
    reading: 'Leyendo',
    completed: 'Leído',
  };
  const e = String(estado ?? '').trim();
  return mapa[e] ?? (e || 'Pendiente');
}

/**
 * PHP/PDO suele devolver los números como texto ("300"). Los convertimos aquí una sola vez
 * para que los select, las barras de progreso y las comparaciones funcionen bien.
 */
export function normalizarLibro(l: any): Libro {
  return {
    ...l,
    isbn: l.isbn ?? '',
    portada_url: l.portada_url ?? '',
    paginas_totales: Number(l.paginas_totales) || 0,
    paginas_leidas: Number(l.paginas_leidas) || 0,
    calificacion: Number(l.calificacion) || 0,
    estado: normalizarEstado(l.estado),
  };
}

@Injectable({
  providedIn: 'root',
})
export class LibrosService {
  private apiUrl = 'libros_api.php';
  private STORAGE_KEY = 'libros_cache';
  private ready: Promise<Storage>;

  constructor(private storage: Storage) {
    this.ready = this.storage.create();
  }

  // El token lo agrega automáticamente el interceptor de axios (app.component.ts)
  async obtenerLibros(): Promise<{ data: Libro[]; fromCache: boolean }> {
    const storage = await this.ready;
    try {
      const res = await axios.get(this.apiUrl);
      const data: Libro[] = (res.data.data || []).map(normalizarLibro);
      await storage.set(this.STORAGE_KEY, data);
      return { data, fromCache: false };
    } catch (error: any) {
      if (error?.response) {
        throw error; // el servidor respondió con error: no es un problema de red
      }
      console.warn('Sin red. Cargando libros desde almacenamiento local...');
      const localData = await storage.get(this.STORAGE_KEY);
      return { data: (localData || []).map(normalizarLibro), fromCache: true };
    }
  }

  async crearLibro(libro: Libro): Promise<any> {
    const res = await axios.post(this.apiUrl, libro);
    return res.data;
  }

  async actualizarLibro(id: string, libro: Libro): Promise<any> {
    const res = await axios.patch(`${this.apiUrl}?id=${encodeURIComponent(id)}`, libro);
    return res.data;
  }

  /**
   * PATCH ligero para la card de biblioteca: cambia estado, páginas,
   * calificación o total de páginas sin mandar el libro completo.
   */
  async actualizarProgreso(
    id: string,
    cambios: { estado?: string; paginas_leidas?: number; paginas_totales?: number; calificacion?: number }
  ): Promise<any> {
    const res = await axios.patch(`${this.apiUrl}?id=${encodeURIComponent(id)}`, cambios);
    return res.data;
  }

  async eliminarLibro(id: string): Promise<any> {
    const res = await axios.delete(`${this.apiUrl}?id=${encodeURIComponent(id)}`);
    return res.data;
  }
}