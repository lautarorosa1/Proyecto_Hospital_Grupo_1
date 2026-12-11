import { Repository } from 'typeorm';
import { ICargoFacturacionRepository } from '../domain/ICargoFacturacionRepository';
import { CargoFacturacion } from '../domain/CargoFacturacion';
import { CargoFacturacionEntity } from './CargoFacturacionEntity';

export class CargoFacturacionRepository implements ICargoFacturacionRepository {
  constructor(private readonly repo: Repository<CargoFacturacionEntity>) {}

  async findById(id: number): Promise<CargoFacturacion | null> {
    return this.repo.findOne({ where: { id } });
  }

  async findByEventoOrigenId(eventoOrigenId: string): Promise<CargoFacturacion | null> {
    return this.repo.findOne({ where: { eventoOrigenId } });
  }

  async findByPacienteId(pacienteId: number): Promise<CargoFacturacion[]> {
    return this.repo.find({
      where: { pacienteId },
      order: { fechaCarga: 'DESC' },
    });
  }

  async findPendientesByPacienteId(pacienteId: number): Promise<CargoFacturacion[]> {
    return this.repo.find({
      where: { pacienteId, estado: 'PENDIENTE' },
    });
  }

  async create(data: Omit<CargoFacturacion, 'id' | 'fechaCarga'>): Promise<CargoFacturacion> {
    const entity = this.repo.create({
      ...data,
      facturaId: data.facturaId ?? null,
    });
    return this.repo.save(entity);
  }

  async save(cargo: CargoFacturacion): Promise<CargoFacturacion> {
    return this.repo.save(cargo);
  }

  async saveMany(cargos: CargoFacturacion[]): Promise<CargoFacturacion[]> {
    return this.repo.save(cargos);
  }

  async remove(cargo: CargoFacturacion): Promise<void> {
    await this.repo.remove(cargo as CargoFacturacionEntity);
  }
}