// Puertos que ESTE módulo necesita de otros. Los define el consumidor con lo mínimo que usa;
// la fachada del módulo proveedor (`xModule.api`) los satisface por tipado estructural.

export interface ProfesionalDeHorario {
  id: number;
  duracionTurnoMin: number;
}
export interface IProfesionalesPort {
  findById(id: number): Promise<ProfesionalDeHorario | null>;
}
