export interface NomencladorPrestacion {
  id: number;
  codigo: string;
  descripcion: string;
  precioBase: number;
  activo: boolean;
  creadoEn: Date;
}