import api from '@/shared/services/api'

// El backend deriva al profesional del usuario autenticado (token). Nunca se manda un
// profesionalId desde acá: las rutas usan el alias `me` y el servidor valida la pertenencia.
const MIO = '/consultorio/profesionales/me'

// Profesional vinculado a mi usuario: { id, nombre, apellido, tipoProfesional }.
// 403 si el usuario no está vinculado a un profesional activo.
export const obtenerMiProfesional = async () => (await api.get('/consultorio/me')).data

// ---------- Consultorios (habitaciones de tipo CONSULTORIO) ----------

// Consultorios con su ocupación actual: { id, numero, piso, sector, ocupacion | null }
export const listarConsultorios = async () => (await api.get('/consultorio/habitaciones')).data

// Abro un consultorio a mi nombre. 409 si la sala ya está ocupada o si ya tengo otra abierta.
export const abrirConsultorio = async (habitacionId) =>
  (await api.post('/consultorio/ocupaciones', { habitacionId })).data

// { ocupacion: { id, habitacion: { numero, piso, sector }, iniciadaEn } | null }
export const obtenerOcupacion = async () => (await api.get(`${MIO}/ocupacion`)).data.ocupacion

export const cerrarConsultorio = async () => (await api.post(`${MIO}/ocupacion/cerrar`)).data

// ---------- Mis turnos ----------

// { fecha, turnos: [{ ..., paciente }], resumen: { programado, confirmado, en_sala_espera, atendido, cancelado } }
export const obtenerAgenda = async (fecha) =>
  (await api.get(`${MIO}/agenda`, { params: { fecha } })).data

// Pacientes que ya llegaron y esperan (turnos en estado en_sala_espera)
export const obtenerSalaEspera = async (fecha) =>
  (await api.get(`${MIO}/sala-espera`, { params: { fecha } })).data

// Requiere un consultorio abierto; el turno debe estar en sala de espera y ser mío
export const atenderTurno = async (turnoId) =>
  (await api.post(`${MIO}/turnos/${turnoId}/atender`)).data

// ---------- Notificaciones ----------

// { notificaciones: [...], noLeidas }
export const listarNotificaciones = async (soloNoLeidas = false) =>
  (await api.get(`${MIO}/notificaciones`, { params: { soloNoLeidas } })).data

export const marcarLeida = (notificacionId) => api.post(`${MIO}/notificaciones/${notificacionId}/leer`)

export const marcarTodasLeidas = async () => (await api.post(`${MIO}/notificaciones/leer-todas`)).data

// ---------- Tiempo real (SSE autenticado, ver useEventStream) ----------

// Eventos míos: `notificacion` y `ocupacion`
export const urlStreamProfesional = () => `${api.defaults.baseURL}${MIO}/stream`

// Eventos generales: `consultorio_estado` cuando alguien abre o cierra una sala
export const urlStreamConsultorios = () => `${api.defaults.baseURL}/consultorio/habitaciones/stream`
