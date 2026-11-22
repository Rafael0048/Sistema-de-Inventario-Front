<script setup>
  import { onMounted, ref } from 'vue'
  import TableBase from '@/components/TableBase.vue'
  import { useAuthStore } from '../stores/authStore'
  import { useClientStore } from '../stores/clientStore'
  const authStore = useAuthStore()
  const clientStore = useClientStore()
  const headers = ref([
    { title: 'ID', value: 'clientId' },
    { title: 'Nombre', value: 'name' },
    { title: 'Apellido', value: 'lastName' },
    { title: 'Teléfono', value: 'phone' },
    { title: 'Identificación', value: 'identification' },
    { title: 'Acciones', value: 'actions' },
  ])
  const fields = ref([
    { title: 'Nombre', value: 'name', type: 'text' },
    { title: 'Apellido', value: 'lastName', type: 'text' },
    { title: 'Teléfono', value: 'phone', type: 'text' },
    { title: 'Identificación', value: 'identification', type: 'text' },
  ])

  onMounted(() => {})
</script>
<template>
  <TableBase
    :fields="fields"
    :headers="headers"
    :items="clientStore.items"
    :name-space="'Clientes'"
    :store="clientStore"
  />

</template>
<style scoped>

</style>
