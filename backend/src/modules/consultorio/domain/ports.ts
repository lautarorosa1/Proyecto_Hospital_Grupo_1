// Puertos que ESTE módulo necesita de otros. Los define el consumidor con lo mínimo que usa;
// la fachada del módulo proveedor (`xModule.api`) los satisface por tipado estructural.

export interface PacienteDeConsultorio {
  id: number;
  nombre: string;
  apellido: string;
  dni: string;
}
export interface IPacientesPort {
  findById(id: number): Promise<PacienteDeConsultorio | null>;
}

export interface ProfesionalDeConsultorio {
  id: number;
  nombre: string;
  apellido: string;
  estado: string;
}
export interface IProfesionalesPort {
  findById(id: number): Promise<ProfesionalDeConsultorio | null>;
}

export interface HabitacionDeConsultorio {
  id: number;
  numero: string;
  piso: string;
  sector: string;
  tipo?: 'INTERNACION' | 'CONSULTORIO';
}
export interface IHabitacionesPort {
  findAll(): Promise<HabitacionDeConsultorio[]>;
  findById(id: number): Promise<HabitacionDeConsultorio | null>;
}

/** Turno tal como lo ve el consultorio (copia de lo que consume, no el DTO de Turnos). */
export interface TurnoDeAgenda {
  id: number;
  profesionalId: number;
  pacienteId?: number;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  duracionMin: number;
  estado: string;
  version: number;
  esEntreturno: boolean;
  reducido: boolean;
  duracionOriginalMin?: number;
  reducidoPorEntreturnoId?: number;
  advertencia?: string;
  promovidoDesdeEspera?: { esperaId: number; turnoId: number; pacienteId: number };
}
export interface ITurnosPort {
  getAll(filtros?: { profesionalId?: number; fecha?: string }): Promise<TurnoDeAgenda[]>;
  getById(id: number): Promise<TurnoDeAgenda>;
  atender(id: number): Promise<TurnoDeAgenda>;
}
