import { defineStore } from 'pinia'
import { ref } from 'vue'
import apiCall from '../utiliy/ApiCall'
import { useAlertStore } from './alertStore'
export const useProductStore = defineStore('product', () => {
  const alertStore = useAlertStore()
  const url = '/productos'
  const items = ref([])
  const itemCount = ref(0)
  let lastArgs = []
  const reload = () => getItem(...lastArgs)
  async function getItem (page, itemsPerPage, search, sortBy, noZeroStock) {
    lastArgs = Array.from(arguments)
    try {
      const params = {
        page,
        itemsPerPage,
        search,
        sortBy,
        noZeroStock,
      }
      const response = await apiCall('get', url, params)

      const itemsRows = response.data.rows
      itemCount.value = response.data.count
      // El servidor calcula stock, costos y precios (ver utils/pricing.js en la API)
      for (const product of itemsRows) {
        const pricing = product.pricing || {}
        product.quantity = pricing.stock ?? 0
        product.cost = pricing.baseCost
        product.lastCost = pricing.lastCost
        product.lastBaseCost = pricing.lastBaseCost ?? pricing.lastCost
        product.recommendedPrice = pricing.recommendedPrice
        product.price = pricing.effectivePrice ?? 0
        product.priceSource = pricing.priceSource
        product.belowCost = pricing.belowCost
        product.lowStock = pricing.lowStock
      }
      items.value = itemsRows
    } catch (error) {
      console.log(error)
      alertStore.showAlert('error', error.message, 'Fallo al cargar los productos')
    }
  }
  async function addItem (item) {
    try {
      await apiCall('post', url, item)
      await reload()
      const name = item?.name
      alertStore.showAlert(
        'success',
        name ? `Se ha agregado el producto ${name}` : 'Se ha agregado el producto correctamente',
        'Producto agregado correctamente',
      )
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al agregar el producto')
      throw error
    }
  }
  async function editItem (item) {
    try {
      await apiCall('put', `${url}/${item.productId}`, item)
      await reload()
      const name = item?.name
      alertStore.showAlert(
        'success',
        name ? `Se ha editado el producto ${name}` : 'Se ha editado el producto correctamente',
        'Producto editado correctamente',
      )
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al editar el producto')
      throw error
    }
  }
  async function deleteItem (item) {
    try {
      await apiCall('delete', `${url}/${item.productId}`)
      await reload()
      const name = item?.name
      alertStore.showAlert(
        'success',
        name ? `Se ha eliminado el producto ${name}` : 'Se ha eliminado el producto correctamente',
        'Producto eliminado correctamente',
      )
    } catch (error) {
      alertStore.showAlert('error', error?.message, 'Fallo al eliminar el producto')
      throw error
    }
  }

  return { reload, items, itemCount, getItem, addItem, editItem, deleteItem }
})
