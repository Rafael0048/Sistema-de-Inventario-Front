import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import apiCall from '../utiliy/ApiCall'
import { useAlertStore } from './alertStore'

export const useAuthStore = defineStore('auth', () => {
  const alertStore = useAlertStore()

  const token = ref(localStorage.getItem('userToken') || null)

  const activeUser = computed(() => {
    if (!token.value) {
      return { userName: null, role: null }
    }

    try {
      // El JWT usa base64url (- y _ sin relleno): se convierte a base64 estándar antes de atob
      const payloadBase64Url = token.value.split('.', 2)[1]
      const base64 = payloadBase64Url.replaceAll('-', '+').replaceAll('_', '/')
      const padded = base64.padEnd(base64.length + (4 - base64.length % 4) % 4, '=')
      const bytes = Uint8Array.from(atob(padded), c => c.codePointAt(0))
      const jsonPayload = new TextDecoder().decode(bytes)

      const decoded = JSON.parse(jsonPayload)

      return {
        userName: decoded.userName || decoded.username || null,
        role: decoded.role || decoded.rol || null,
        id: decoded.userId || null,
      }
    } catch (error) {
      console.error('Error al decodificar el token:', error)
      return { userName: null, role: null, id: null }
    }
  })

  const isAuthenticated = computed(() => !!token.value)

  function hasRole (requiredRoles) {
    if (!activeUser.value.role) {
      return false
    }

    if (Array.isArray(requiredRoles)) {
      return requiredRoles.includes(activeUser.value.role)
    }

    return activeUser.value.role === requiredRoles
  }

  async function loginUser (user) {
    const response = await apiCall('post', `/usuarios/login`, user)

    const newToken = response.data.token
    localStorage.setItem('userToken', newToken)
    token.value = newToken

    alertStore.showAlert('success', `Bienvenido ${activeUser.value.userName}`, 'Sesión iniciada')
    return response.data.message
  }

  function logout () {
    token.value = null
    localStorage.removeItem('userToken')
  }

  return {
    token,
    activeUser,
    isAuthenticated,
    hasRole,
    loginUser,
    logout,
  }
})
