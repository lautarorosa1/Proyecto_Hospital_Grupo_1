# Interacciones entre módulos

Los módulos **no se importan entre sí** salvo en dos casos acotados (ver [Reglas de dependencia](#reglas-de-dependencia)).
Se hablan de tres maneras:

1. **Eventos de dominio** (`src/shared/domain/events/DomainEvents.ts`) por un único bus (`src/shared/events`):
   para reaccionar a un hecho sin que el publicador conozca a quien escucha.
2. **Fachadas (`xModule.api`)**: cada módulo proveedor expone en su `*.module.ts` un objeto de solo lectura con lo
   mínimo que otros necesitan. No se exponen repositorios, entidades ni servicios completos.
3. **Puertos del consumidor** (`<módulo>/domain/ports.ts`): el que consume define la interfaz con los campos que usa;
   la fachada del proveedor la satisface por tipado estructural. El consumidor no conoce tipos del proveedor.

Los suscriptores y los puertos que no se pueden resolver por importación (dependencias inversas) se conectan una sola vez
en `src/shared/events/initSubscribers.ts`, la raíz de composición.

| Evento | Publica | Escucha | Efecto |
|---|---|---|---|
| `PACIENTE_INGRESADO` | Admisión (`POST /ingresos-internacion`) | Enfermería, HCE | Crea la internación y arma el protocolo con el Builder del tipo de ingreso (Pre-Op, Respiratorio, General) |
| `INTERNACION_REGISTRADA` | Enfermería | — | Hecho informativo (incluye `protocoloId`) |
| `CAMA_ASIGNADA` | Recursos (`POST /camas/:id/asignaciones`) | Enfermería | Guarda `camaId` en la internación activa |
| `CAMA_ESTADO_CAMBIADO` | Recursos | Monitores (`GET /camas/eventos/stream`) | Tiempo real del mapa de camas |
| `MEDICACION_ADMINISTRADA` | Enfermería (`POST /atencion-enfermeria/administraciones`) | Recursos, HCE | Descuento atómico del insumo del piso |
| `SIGNOS_VITALES_REGISTRADO` | Enfermería | HCE | Línea de tiempo clínica |
| `SIGNOS_VITALES_ALERTA` (T > 39 °C) | Enfermería | Guardia (`GET /guardia/alertas/stream`) | Alerta de alta prioridad con sector |
| `PACIENTE_DADO_DE_ALTA` | Enfermería (`POST /atencion-enfermeria/internaciones/:id/alta`) | Recursos, HCE | La cama pasa a "En limpieza" |
| `TURNO_CANCELADO` | Admisión | — | Además promueve al primero de la lista de espera |
| `LISTA_ESPERA_PROMOVIDA` | Admisión | Recepción (`GET /turnos/espera/alertas/stream`) | Avisar al paciente de su nuevo horario |

## Consultas síncronas entre módulos

| Consumidor | Proveedor | Fachada / puerto | Para qué |
|---|---|---|---|
| Turnos, Guardia, Ingresos, Consultorio, Historia Clínica | Pacientes | `pacienteModule.api.findById` → `IPacientesPort` | Validar que el paciente existe / está activo |
| Turnos, Guardia, Horarios, Consultorio, Historia Clínica, Enfermería | Profesionales | `profesionalModule.api` (`findById`, `findAll`, `findByUsuarioId`) → `IProfesionalesPort`, `ProfesionalesDelActor` | Validar profesional y vincular **Usuario ↔ Profesional** |
| Turnos | Horarios | `horarioModule.api` → `IHorariosPort` | Validar que el turno cae dentro de la agenda |
| Profesionales | IAM | `iamModule.directorioUsuarios` → `IUsuarioDirectorio` | Validar y vincular el usuario por id o email |
| Consultorio | Turnos | `turnoModule.api` (`getAll`, `getById`, `atender`) → `ITurnosPort` | Agenda del día y atender el turno |
| Consultorio | Recursos y Camas | `recursosCamasModule.habitaciones` → `IHabitacionesPort` | Habitaciones de tipo consultorio |
| Enfermería | Recursos y Camas | `recursosCamasModule.api.obtenerSector` → `IUbicacionInternacion` | Sector de la cama para ubicar alertas |
| Enfermería | Historia Clínica | `historiaClinicaModule.api.obtenerAlergias` → `IAlergiasPaciente` | No registrar un fármaco al que el paciente es alérgico |
| Recursos y Camas | Enfermería | `IVerificadorIngreso` (inyectado en `initSubscribers`) | Solo se asigna cama a un paciente con internación activa |
| Historia Clínica | Turnos, Enfermería, Guardia | `AccesoPacienteService.definirRelaciones` (inyectado en `initSubscribers`) | Relación asistencial: solo accede a la historia quien tiene turno con el paciente, o el paciente está internado o en guardia. Sin conexión, nadie accede |

Línea de tiempo del paciente: `GET /historia-clinica/pacientes/:id/eventos`.

## Módulo Consultorio

El profesional que atiende turnos **ocupa una habitación de tipo `CONSULTORIO`** (las habitaciones tienen `tipo`:
`INTERNACION` con camas, o `CONSULTORIO` sin camas, que no aparece en el mapa de camas).

| Endpoint (`/consultorio/...`) | Qué hace |
|---|---|
| `GET /habitaciones` · `GET /habitaciones/stream` | Consultorios y quién los ocupa (SSE: `consultorio_estado`) |
| `GET /me` | Profesional vinculado al usuario autenticado |
| `POST /ocupaciones` `{habitacionId}` | Abre el consultorio **a nombre del profesional autenticado** (409 si la sala está ocupada o ya tiene otra abierta) |
| `POST /profesionales/:id/ocupacion/cerrar` · `GET .../ocupacion` | Cierra / consulta el consultorio actual |
| `GET /profesionales/:id/agenda?fecha=` | Turnos del día con datos del paciente y contadores por estado |
| `GET /profesionales/:id/sala-espera` | Pacientes que ya llegaron (`en_sala_espera`) |
| `POST /profesionales/:id/turnos/:turnoId/atender` | Atiende el turno: exige consultorio abierto y que el turno sea del profesional |
| `GET/POST /profesionales/:id/notificaciones...` | Bandeja persistente, marcar leída(s) |
| `GET /profesionales/:id/stream` | SSE: `notificacion` y `ocupacion` |

Todas las rutas exigen sesión. El profesional sale del token (`req.user` → `Profesional.usuarioId`); el `:id` de la URL solo se acepta si es el propio o el alias `me`, y cualquier otro valor es 403.

Concurrencia: dos índices únicos **parciales** (`estado = 'activa'`) sobre `ocupaciones_consultorio` impiden, a nivel de base,
dos profesionales en una sala o un profesional en dos salas.

| Evento que escucha | Notificación al profesional |
|---|---|
| `TURNO_PACIENTE_EN_SALA_ESPERA` | Paciente en sala de espera |
| `TURNOS_REDUCIDOS` | Entreturno insertado (menos tiempo por paciente) |
| `TURNO_CANCELADO` / `LISTA_ESPERA_PROMOVIDA` | Cambios en la agenda |
| `ALERTA_RIESGO_VITAL` | Código Rojo (a los médicos destinatarios) |

Publica `CONSULTORIO_OCUPADO` y `CONSULTORIO_LIBERADO`.

## Reglas de dependencia

Un archivo de un módulo solo puede importar de **otro módulo** en dos casos:

1. **Composición**: un `*.module.ts` importa el `*.module.ts` de otro módulo y usa su fachada (`api`). El grafo es acíclico;
   donde habría un ciclo se inyecta el puerto desde `initSubscribers.ts`.
2. **Relaciones de base de datos**: una `*Entity.ts` importa otra `*Entity.ts` para declarar una clave foránea de TypeORM.
   Hoy son: Enfermería → `PacienteEntity` y `ProfesionalEntity`, e Historia Clínica → `PacienteEntity`. Es acoplamiento
   a nivel de esquema que se acepta a propósito: reemplazarlo por columnas sueltas haría perder las FK.

Todo lo demás (repositorios, servicios, DTOs o dominio de otro módulo) está prohibido. `shared/` tampoco importa módulos
(la raíz de composición es la única excepción). Las reglas las verifica `tests/arquitectura.unit.test.ts`: falla y lista cada
import prohibido. Para necesitar algo de otro módulo: evento, método nuevo en su fachada `api` más un puerto en el
`domain/ports.ts` del consumidor, o inyección desde `initSubscribers.ts`.

Utilidades puras que usan varios módulos (p. ej. fecha y hora local) viven en `src/shared`, no en un módulo.
