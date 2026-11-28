// Puertos que ESTE módulo necesita de otros. Los define el consumidor con lo mínimo que usa;
// la fachada del módulo proveedor (`xModule.api`) los satisface por tipado estructural.

export interface PacienteDeGuardia {
  id: number;
  nombre: string;
  apellido: string;
  activo: boolean;
}
export interface IPacientesPort {
  findById(id: number): Promise<PacienteDeGuardia | null>;
}

export interface ProfesionalDeGuardia {
  id: number;
  estado: string;
  tipoProfesional: string;
}
export interface IProfesionalesPort {
  findById(id: number): Promise<ProfesionalDeGuardia | null>;
  findAll(filtros?: { tipoProfesional?: string; estado?: string }): Promise<ProfesionalDeGuardia[]>;
}
