import { ref, computed } from 'vue'
import { useEventStream } from '@/shared/composables/useEventStream'
import { urlAlertasStream } from '../services/guardiaService'

// Escucha por SSE las alertas que el backend emite hacia los monitores de guardia:
//   - `riesgo_vital`:   triaje Código Rojo en la guardia (Admisión).
//   - `signos_vitales`: temperatura > 39 °C en un paciente internado (Enfermería).
// soloMias (valor o ref): si es true, las de riesgo vital llegan solo a mi usuario.
// La conexión lleva el token de sesión; el servidor la corta cada tanto y se reconecta sola.
// onAlerta / onAlertaClinica: callbacks opcionales para refrescar datos cuando llega una alerta.
export function useAlertasGuardia(soloMias, { onAlerta, onAlertaClinica } = {}) {
  const alertas = ref([])
  const alertasClinicas = ref([])

  const { conectado } = useEventStream(
    computed(() => urlAlertasStream(Boolean(soloMias?.value ?? soloMias))),
    {
      riesgo_vital: (alerta) => {
        // si el stream reenvía una alerta ya vista, no se duplica
        if (!alertas.value.some((a) => a.ingresoId === alerta.ingresoId)) {
          alertas.value.unshift(alerta)
        }
        onAlerta?.(alerta)
      },
      signos_vitales: (alerta) => {
        if (!alertasClinicas.value.some((a) => a.signosVitalesId === alerta.signosVitalesId)) {
          alertasClinicas.value.unshift(alerta)
        }
        onAlertaClinica?.(alerta)
      }
    }
  )

  const descartar = (ingresoId) => {
    alertas.value = alertas.value.filter((a) => a.ingresoId !== ingresoId)
  }

  const descartarClinica = (signosVitalesId) => {
    alertasClinicas.value = alertasClinicas.value.filter(
      (a) => a.signosVitalesId !== signosVitalesId
    )
  }

  return { alertas, alertasClinicas, conectado, descartar, descartarClinica }
}
