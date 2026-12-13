import { AsignarCamaDto } from './dtos/AsignarCamaDto';
import { CambiarEstadoCamaDto } from './dtos/CambiarEstadoCamaDto';
import { CreateCamaDto } from './dtos/CreateCamaDto';
import { FiltrosMapaCamaDto } from './dtos/FiltrosMapaCamaDto';
import { MoverCamaDto } from './dtos/MoverCamaDto';
import { ResponseAsignarCamaDto } from './dtos/ResponseAsignarCamaDto';
import { ResponseCamaDto } from './dtos/ResponseCamaDto';
import { ResponseCamaMapaDto } from './dtos/ResponseCamaMapaDto';
import { ResponseCambioEstadoCamaDto } from './dtos/ResponseCambioEstadoCamaDto';

export interface ICamaService {
  crear(dto: CreateCamaDto): Promise<ResponseCamaDto>;
  obtener(id: number): Promise<ResponseCamaDto>;
  mapa(filtro: FiltrosMapaCamaDto): Promise<ResponseCamaMapaDto[]>;
  mover(id: number, dto: MoverCamaDto): Promise<ResponseCamaMapaDto>;
  /** `usuarioId`: usuario autenticado (req.user), nunca el que mande el cliente. */
  asignar(id: number, dto: AsignarCamaDto, usuarioId: string): Promise<ResponseAsignarCamaDto>;
  cambiarEstado(
    id: number,
    dto: CambiarEstadoCamaDto,
    usuarioId: string,
  ): Promise<ResponseCambioEstadoCamaDto>;
  pasarAEnLimpieza(id: number, usuarioId: string): Promise<ResponseCambioEstadoCamaDto>;
}