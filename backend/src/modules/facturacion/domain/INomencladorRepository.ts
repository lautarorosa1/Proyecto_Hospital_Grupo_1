import { NomencladorPrestacion } from './NomencladorPrestacion';

export interface INomencladorRepository {
  findAllActivos(): Promise<NomencladorPrestacion[]>;
  findActivoById(id: number): Promise<NomencladorPrestacion | null>;
  findByCodigo(codigo: string): Promise<NomencladorPrestacion | null>;
  findActivoByCodigo(codigo: string): Promise<NomencladorPrestacion | null>;
  findActivoByDescripcion(descripcion: string): Promise<NomencladorPrestacion | null>;
  create(data: Omit<NomencladorPrestacion, 'id' | 'creadoEn'>): Promise<NomencladorPrestacion>;
  save(prestacion: NomencladorPrestacion): Promise<NomencladorPrestacion>;
}