import { defineStore } from 'pinia'
import { ref } from 'vue'
export const useAlertStore = defineStore('alert', () => {
  const alertStatus = ref({
    alertType: '',
    text: '',
    title: '',
    openAlert: false,

  })
  function showAlert (alertType, text, title) {
    alertStatus.value = {
      alertType,
      text,
      title,
      openAlert: true,
    }
  }

  return { alertStatus, showAlert }
})
