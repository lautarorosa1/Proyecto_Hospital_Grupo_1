import { CargoFacturacion } from './CargoFacturacion';

export interface ICargoFacturacionRepository {
  findById(id: number): Promise<CargoFacturacion | null>;
  findByEventoOrigenId(eventoOrigenId: string): Promise<CargoFacturacion | null>;
  findByPacienteId(pacienteId: number): Promise<CargoFacturacion[]>;
  findPendientesByPacienteId(pacienteId: number): Promise<CargoFacturacion[]>;
  create(data: Omit<CargoFacturacion, 'id' | 'fechaCarga'>): Promise<CargoFacturacion>;
  save(cargo: CargoFacturacion): Promise<CargoFacturacion>;
  saveMany(cargos: CargoFacturacion[]): Promise<CargoFacturacion[]>;
  remove(cargo: CargoFacturacion): Promise<void>;
}