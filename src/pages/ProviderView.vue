<script setup>
  import { onMounted, ref } from 'vue'
  import TableBase from '@/components/TableBase.vue'
  import { useAuthStore } from '../stores/authStore'
  import { useProviderStore } from '../stores/providerStore'
  import { usePurchaseStore } from '../stores/purchaseStore'
  const authStore = useAuthStore()
  const providerStore = useProviderStore()
  const purchaseStore = usePurchaseStore()
  const headers = ref([
    { title: 'ID', value: 'providerId' },
    { title: 'Nombre', value: 'name' },
    { title: 'Dirección', value: 'direction' },
    { title: 'Teléfono', value: 'phone' },
    { title: 'RIF', value: 'rif' },
    { title: 'Compras', value: 'purchases' },
    { title: 'Deuda', value: 'debt' },
    authStore.hasRole('Administrador') ? { title: 'Acciones', value: 'actions' } : {},
  ])
  const fields = ref([
    { title: 'Nombre', value: 'name', type: 'text' },
    { title: 'Dirección', value: 'direction', type: 'text' },
    { title: 'Teléfono', value: 'phone', type: 'text' },
    { title: 'RIF', value: 'rif', type: 'text' },
  ])

  const subTableHeaders = ref([
    { title: 'ID', value: 'purchaseId' },
    { title: 'Estado', value: 'status' },
    { title: 'Fecha de compra', value: 'date' },
    { title: 'Total de la venta', value: 'totalPurchase' },
    authStore.hasRole('Administrador') ? { title: 'Acciones', value: 'actions' } : {},
  ])

  onMounted(() => {})
</script>
<template>
  <TableBase
    :fields="fields"
    :headers="headers"
    :items="providerStore.items"
    :name-space="'Proveedores'"
    :store="providerStore"
    :sub-name-space="'Compras'"
    :sub-store="purchaseStore"
    :sub-table-headers="subTableHeaders"
  />

</template>
<style scoped>

</style>
