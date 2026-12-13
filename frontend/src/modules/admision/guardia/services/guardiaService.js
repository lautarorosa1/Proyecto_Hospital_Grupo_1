import api from '@/shared/services/api'

// Ingreso a guardia (HU 3.1): { pacienteId, nivelTriaje, motivoConsulta, observaciones? } (el enfermero es el usuario autenticado)
// nivelTriaje: rojo (Riesgo Vital) | naranja | amarillo | verde | azul
// Responde { ingreso, desplazados, medicosAlertados }. Con rojo, el backend alerta a los médicos.
export const registrarIngreso = (datos) => api.post('/guardia/ingresos', datos)

export const getIngresoGuardia = (id) => api.get(`/guardia/ingresos/${id}`)

// Cola de espera ya ordenada (prioridad y llegada). Cada item trae su `posicion`.
export const getColaGuardia = () => api.get('/guardia/cola')

// URL del canal SSE de alertas (autenticado, ver useEventStream). Con `soloMias` solo llegan
// las alertas dirigidas a mi usuario; sin él, es el monitor general de la guardia.
// El backend no permite escuchar las alertas de otro profesional.
export const urlAlertasStream = (soloMias = false) => {
  const base = `${api.defaults.baseURL}/guardia/alertas/stream`
  return soloMias ? `${base}?profesionalId=me` : base
}
