import type { EstadoCama } from './EstadoCama';

export interface HistorialEstadoCama {
  id: number;
  cama_id: number;
  estado_anterior: EstadoCama;
  estado_nuevo: EstadoCama;
  fecha_cambio: string;
  /** Id (uuid) del usuario autenticado que hizo el cambio. */
  usuario_id: string;
}