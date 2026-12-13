<template>
  <div class="min-h-screen bg-gray-50 px-4 py-10">
    <div class="mx-auto max-w-lg rounded-xl bg-white p-6 shadow-sm ring-1 ring-gray-200 sm:p-8">
      <div class="mb-6 text-center">
        <h1 class="text-2xl font-semibold text-gray-900">Registrar usuario</h1>
        <p class="mt-1 text-sm text-gray-500">La cuenta se crea sin roles. Después asignalos desde Gestión de Usuarios</p>
      </div>

      <form class="flex flex-col gap-5" @submit.prevent="crearUsuario">
        <div class="grid gap-4 sm:grid-cols-2">
          <div class="flex flex-col gap-1.5">
            <label class="text-sm font-medium text-gray-700">Nombre</label>
            <input
              v-model="form.nombre"
              type="text"
              required
              class="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div class="flex flex-col gap-1.5">
            <label class="text-sm font-medium text-gray-700">Apellido</label>
            <input
              v-model="form.apellido"
              type="text"
              required
              class="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        <div class="flex flex-col gap-1.5">
          <label class="text-sm font-medium text-gray-700">Email</label>
          <input
            v-model="form.email"
            type="email"
            required
            placeholder="nombre@hospital.com"
            class="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <label class="text-sm font-medium text-gray-700">Contraseña (mínimo 10 caracteres, con mayúscula, minúscula y número)</label>
          <input
            v-model="form.password"
            type="password"
            required
            minlength="10"
            maxlength="72"
            placeholder="••••••••"
            class="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <p v-if="error" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
          {{ error }}
        </p>

        <button
          type="submit"
          :disabled="loading"
          class="mt-1 w-full rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
        >
          {{ loading ? 'Creando...' : 'Crear usuario' }}
        </button>
      </form>

      <p class="mt-6 text-center text-sm text-gray-600">
        <router-link to="/admin/usuarios" class="font-medium text-indigo-600 hover:text-indigo-500">
          Volver a Gestión de Usuarios
        </router-link>
      </p>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import iamAdminService from '@/services/iamAdminService'

const router = useRouter()
const loading = ref(false)
const error = ref('')

const form = reactive({
  nombre: '',
  apellido: '',
  email: '',
  password: ''
})

const crearUsuario = async () => {
  loading.value = true
  error.value = ''
  try {
    await iamAdminService.createUsuario(form)
    router.push('/admin/usuarios')
  } catch (err) {
    error.value = err.response?.data?.error || 'No se pudo crear el usuario'
  } finally {
    loading.value = false
  }
}
</script>
