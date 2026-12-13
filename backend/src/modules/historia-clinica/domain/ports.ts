// Puertos que ESTE módulo necesita de otros. Los define el consumidor con lo mínimo que usa;
// la fachada del módulo proveedor (`xModule.api`) los satisface por tipado estructural.

/** Historia Clínica solo necesita saber si el paciente existe. */
export interface IPacientesPort {
  findById(id: number): Promise<{ id: number } | null>;
}
