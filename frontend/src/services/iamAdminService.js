import api from './api'

export const getRoles = () => api.get('/auth/roles')

export const createRol = (data) => api.post('/auth/roles', data)

export const updateRol = (id, data) => api.put(`/auth/roles/${id}`, data)

export const deleteRol = (id) => api.delete(`/auth/roles/${id}`)

export const getUsuarios = () => api.get('/auth/usuarios')

export const createUsuario = (data) => api.post('/auth/usuarios', data)

export const getUsuarioById = (id) => api.get(`/auth/usuarios/${id}`)

export const updateUsuario = (id, data) => api.put(`/auth/usuarios/${id}`, data)

export const toggleEstadoUsuario = (id, activo) =>
  api.patch(`/auth/usuarios/${id}/estado`, { activo })

export const assignRoles = (id, payload) =>
  api.post(`/auth/usuarios/${id}/roles`, payload)

export const removeRol = (id, rolId) =>
  api.delete(`/auth/usuarios/${id}/roles/${rolId}`)

export default {
  getRoles,
  createRol,
  updateRol,
  deleteRol,
  getUsuarios,
  createUsuario,
  getUsuarioById,
  updateUsuario,
  toggleEstadoUsuario,
  assignRoles,
  removeRol
}
