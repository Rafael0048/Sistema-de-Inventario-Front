import axios from 'axios'
import router from '@/router'
import { useAuthStore } from '../stores/authStore'

async function apiCall (method = 'get', url, data = null, headers = {}) {
  const authStore = useAuthStore()
  const token = localStorage.getItem('userToken')
  const httpMethod = method.toLowerCase()
  try {
    const config = {
      method: method.toLowerCase(),
      url: `${import.meta.env.VITE_URL_DIRECTION}${url}`,
      headers: {
        ...headers,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(httpMethod === 'get' ? { params: data } : { data }),
    }

    const response = await axios(config)
    return response
  } catch (error) {
    if (error.response) {
      const status = error.response.status || error.response.data?.status
      // 401: sesión inválida, expirada o usuario desactivado → cerrar sesión.
      // 403: sesión válida pero sin permisos → solo se muestra el mensaje.
      if (status === 401) {
        authStore.logout()
        router.push('/login')
      }
      // Siempre se lanza un objeto con { message } (el backend responde { message, error })
      const data = error.response.data
      throw (data && typeof data === 'object')
        ? { ...data, message: data.message || data.error || 'Error del servidor' }
        : { message: data ? String(data) : 'Error del servidor' }
    } else {
      throw { message: 'Error de conexión con el servidor' }
    }
  }
}

export default apiCall
