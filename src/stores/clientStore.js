import { defineStore } from 'pinia'
import { ref } from 'vue'
import apiCall from '../utiliy/ApiCall'
import { useAlertStore } from './alertStore'
export const useClientStore = defineStore('client', () => {
  const alertStore = useAlertStore()
  const url = '/clientes'
  const items = ref([])
  const itemCount = ref(0)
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
      alertStore.showAlert('error', error?.message, 'Fallo al obtener los clientes')
    }
  }
  async function addItem (item) {
    try {
      const response = await apiCall('post', url, item)
      await reload()
      const name = item?.name || response.data?.name
      alertStore.showAlert(
        'success',
        name ? `Se ha agregado al cliente ${name}` : 'Se ha agregado el cliente correctamente',
        'Cliente agregado correctamente',
      )
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al agregar el cliente')
      throw error
    }
  }
  async function editItem (item) {
    try {
      await apiCall('put', `${url}/${item.clientId}`, item)
      await reload()
      const name = item?.name
      alertStore.showAlert(
        'success',
        name ? `Se ha editado al cliente ${name}` : 'Se ha editado el cliente correctamente',
        'Cliente editado correctamente',
      )
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al editar el cliente')
      throw error
    }
  }
  async function deleteItem (item) {
    try {
      await apiCall('delete', `${url}/${item.clientId}`)
      await reload()
      const name = item?.name
      alertStore.showAlert(
        'success',
        name ? `Se ha eliminado al cliente ${name}` : 'Se ha eliminado el cliente correctamente',
        'Cliente eliminado correctamente',
      )
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al eliminar el cliente')
      throw error
    }
  }

  return { reload, items, itemCount, getItem, addItem, editItem, deleteItem }
})
