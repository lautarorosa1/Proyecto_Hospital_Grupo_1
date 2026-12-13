import { Repository } from 'typeorm';
import { IFacturaRepository } from '../domain/IFacturaRepository';
import { Factura } from '../domain/Factura';
import { FacturaEntity } from './FacturaEntity';

export class FacturaRepository implements IFacturaRepository {
  constructor(private readonly repo: Repository<FacturaEntity>) {}

  async findAll(): Promise<Factura[]> {
    return this.repo.find({
      order: { fechaEmision: 'DESC' },
    });
  }

  async count(): Promise<number> {
    return this.repo.count();
  }

  async create(data: Omit<Factura, 'id' | 'fechaEmision'>): Promise<Factura> {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }
}