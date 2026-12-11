// Puertos que ESTE módulo necesita de otros. Los define el consumidor con lo mínimo que usa;
// la fachada del módulo proveedor (`xModule.api`) los satisface por tipado estructural.

export interface PacienteDeTurno {
  id: number;
  nombre: string;
  apellido: string;
  activo: boolean;
}
export interface IPacientesPort {
  findById(id: number): Promise<PacienteDeTurno | null>;
}

export interface ProfesionalDeTurno {
  id: number;
  estado: string;
  duracionTurnoMin: number;
}
export interface IProfesionalesPort {
  findById(id: number): Promise<ProfesionalDeTurno | null>;
  findAll(filtros?: { estado?: string }): Promise<ProfesionalDeTurno[]>;
}

export interface HorarioDeTurno {
  id: number;
  profesionalId: number;
  diaSemana: number; // 1 = lunes ... 7 = domingo (ISO)
  horaDesde: string; // "HH:mm"
  horaHasta: string; // "HH:mm"
}
export interface IHorariosPort {
  findByProfesional(profesionalId: number): Promise<HorarioDeTurno[]>;
  findByProfesionalYDia(profesionalId: number, diaSemana: number): Promise<HorarioDeTurno[]>;
}
