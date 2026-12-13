// Puertos que ESTE módulo necesita de otros. Los define el consumidor con lo mínimo que usa;
// la fachada del módulo proveedor (`xModule.api`) los satisface por tipado estructural.

export interface PacienteDeIngreso {
  id: number;
  activo: boolean;
}
export interface IPacientesPort {
  findById(id: number): Promise<PacienteDeIngreso | null>;
}
