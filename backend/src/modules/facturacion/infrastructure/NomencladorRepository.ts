import { Repository } from 'typeorm';
import { INomencladorRepository } from '../domain/INomencladorRepository';
import { NomencladorPrestacion } from '../domain/NomencladorPrestacion';
import { NomencladorPrestacionEntity } from './NomencladorPrestacionEntity';

export class NomencladorRepository implements INomencladorRepository {
  constructor(private readonly repo: Repository<NomencladorPrestacionEntity>) {}

  async findAllActivos(): Promise<NomencladorPrestacion[]> {
    return this.repo.find({
      where: { activo: true },
      order: { codigo: 'ASC' },
    });
  }

  async findActivoById(id: number): Promise<NomencladorPrestacion | null> {
    return this.repo.findOne({ where: { id, activo: true } });
  }

  async findByCodigo(codigo: string): Promise<NomencladorPrestacion | null> {
    return this.repo.findOne({ where: { codigo } });
  }

  async findActivoByCodigo(codigo: string): Promise<NomencladorPrestacion | null> {
    return this.repo.findOne({ where: { codigo, activo: true } });
  }

  async findActivoByDescripcion(descripcion: string): Promise<NomencladorPrestacion | null> {
    return this.repo.findOne({ where: { descripcion, activo: true } });
  }

  async create(data: Omit<NomencladorPrestacion, 'id' | 'creadoEn'>): Promise<NomencladorPrestacion> {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }

  async save(prestacion: NomencladorPrestacion): Promise<NomencladorPrestacion> {
    return this.repo.save(prestacion);
  }
}