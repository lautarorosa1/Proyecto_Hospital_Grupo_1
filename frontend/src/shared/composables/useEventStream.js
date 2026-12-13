import { ref, unref, watch, onMounted, onBeforeUnmount } from 'vue'

const REINTENTO_MS = 3000

// `EventSource` no permite mandar el header Authorization, y los canales en tiempo real
// ahora exigen sesión. Por eso se lee el stream (Server-Sent Events) con `fetch` y el
// token en el header, nunca en la URL (la URL queda en logs, historial y proxies).

// Un bloque SSE son líneas `campo: valor` separadas del siguiente por una línea en blanco.
function leerBloque(bloque) {
  let evento = 'message'
  const datos = []
  for (const linea of bloque.split('\n')) {
    if (linea === '' || linea.startsWith(':')) continue // vacía o comentario (heartbeat)
    const i = linea.indexOf(':')
    const campo = i === -1 ? linea : linea.slice(0, i)
    const valor = i === -1 ? '' : linea.slice(i + 1).replace(/^ /, '')
    if (campo === 'event') evento = valor
    else if (campo === 'data') datos.push(valor)
  }
  return datos.length ? { evento, datos: datos.join('\n') } : null
}

// Escucha un canal Server-Sent Events del backend (monitores en tiempo real).
//   url:      string o ref con la URL del stream (si cambia, se reconecta)
//   handlers: { nombreEvento: (datos) => void }
// Reintenta solo; `conectado` permite mostrar "reconectando…".
export function useEventStream(url, handlers = {}) {
  const conectado = ref(false)
  let controlador = null
  let temporizador = null

  const cerrar = () => {
    clearTimeout(temporizador)
    temporizador = null
    controlador?.abort()
    controlador = null
    conectado.value = false
  }

  const despachar = ({ evento, datos }) => {
    const manejador = handlers[evento]
    if (!manejador) return
    try {
      manejador(JSON.parse(datos))
    } catch (error) {
      console.error(`Evento "${evento}" inválido:`, error)
    }
  }

  const sesionVencida = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('usuario')
    if (window.location.pathname !== '/login') window.location.href = '/login?sesion=expirada'
  }

  // Devuelve false si no tiene sentido reintentar (sin permiso, no existe...)
  const leer = async (destino, ctrl) => {
    const token = localStorage.getItem('token')
    const respuesta = await fetch(destino, {
      headers: { Accept: 'text/event-stream', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      cache: 'no-store',
      signal: ctrl.signal
    })

    if (respuesta.status === 401) {
      sesionVencida()
      return false
    }
    if (respuesta.status >= 400 && respuesta.status < 500 && ![408, 429].includes(respuesta.status)) {
      console.error(`El canal en tiempo real respondió ${respuesta.status}`)
      return false
    }
    if (!respuesta.ok || !respuesta.body) throw new Error(`Stream respondió ${respuesta.status}`)

    conectado.value = true
    const lector = respuesta.body.getReader()
    const decodificador = new TextDecoder()
    let pendiente = ''
    for (;;) {
      const { done, value } = await lector.read()
      if (done) break
      pendiente += decodificador.decode(value, { stream: true }).replace(/\r\n?/g, '\n')
      const bloques = pendiente.split('\n\n')
      pendiente = bloques.pop() ?? ''
      for (const bloque of bloques) {
        const mensaje = leerBloque(bloque)
        if (mensaje) despachar(mensaje)
      }
    }
    return true
  }

  const abrir = () => {
    cerrar()
    const destino = unref(url)
    if (!destino) return // nada que escuchar todavía

    const ctrl = new AbortController()
    controlador = ctrl

    const ciclo = async () => {
      let reintentar = true
      try {
        reintentar = await leer(destino, ctrl)
      } catch (error) {
        if (ctrl.signal.aborted) return
        console.error('Se cortó el canal en tiempo real:', error)
      }
      conectado.value = false
      if (reintentar && !ctrl.signal.aborted) temporizador = setTimeout(ciclo, REINTENTO_MS)
    }
    ciclo()
  }

  onMounted(abrir)
  onBeforeUnmount(cerrar)
  watch(() => unref(url), abrir)

  return { conectado, cerrar }
}
