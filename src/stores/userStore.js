import { defineStore } from 'pinia'
import { ref } from 'vue'
import apiCall from '../utiliy/ApiCall'
import { useAlertStore } from './alertStore'
export const useUserStore = defineStore('user', () => {
  const alertStore = useAlertStore()
  const url = '/usuarios'
  const items = ref([])
  const itemCount = ref(0)

  async function addItem (user) {
    try {
      const response = await apiCall('post', `${url}/register`, user)
      await reload()
      alertStore.showAlert('success', 'El usuario se ha registrado con exito', 'Registro completado')
      return response.data.message
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al registrar el usuario')
      throw error
    }
  }
  let lastArgs = []
  const reload = () => getItem(...lastArgs)
  async function getItem (page, itemsPerPage, search, sortBy) {
    lastArgs = Array.from(arguments)
    try {
      const params = {
        page,
        itemsPerPage,
        search,
        sortBy,
      }
      const response = await apiCall('get', url, params)
      items.value = response.data.rows
      itemCount.value = response.data.count
    } catch (error) {
      alertStore.showAlert('error', error.message, 'Fallo al obtener los usuarios')
    }
  }
  async function editItem (user) {
    try {
      await apiCall('put', `${url}/${user.userId}`, {
        name: user.name,
        userName: user.userName,
        role: user.role,
        // Vacío = no cambiar la contraseña
        password: user.password || undefined,
      })
      await reload()
      const name = user?.name || user?.userName
      alertStore.showAlert(
        'success',
        name ? `Se ha editado el usuario ${name}` : 'Se ha editado el usuario correctamente',
        'Usuario editado correctamente',
      )
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al editar el usuario')
      throw error
    }
  }
  async function changePassword (currentPassword, newPassword) {
    try {
      await apiCall('put', `${url}/me/password`, { currentPassword, newPassword })
      alertStore.showAlert('success', 'Tu contraseña se actualizó correctamente', 'Contraseña actualizada')
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al cambiar la contraseña')
      throw error
    }
  }
  async function deleteItem (item) {
    try {
      await apiCall('delete', `${url}/${item.userId}`)
      await reload()
      const name = item?.name || item?.userName
      alertStore.showAlert(
        'success',
        name ? `Se ha eliminado el usuario ${name}` : 'Se ha eliminado el usuario correctamente',
        'Usuario eliminado correctamente',
      )
    } catch (error) {
      console.log(error)
      alertStore.showAlert('error', error?.message, 'Fallo al eliminar el usuario')
      throw error
    }
  }

  return { reload, addItem, getItem, items, itemCount, deleteItem, editItem, changePassword }
})
