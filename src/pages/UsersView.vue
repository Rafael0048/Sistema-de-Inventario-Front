<script setup>
  import { onMounted, ref } from 'vue'
  import TableBase from '@/components/TableBase.vue'
  import { useAuthStore } from '../stores/authStore'
  import { useUserStore } from '../stores/userStore'
  const userStore = useUserStore()
  const authStore = useAuthStore()
  const headers = ref([
    { title: 'ID', value: 'userId' },
    { title: 'Nombre', value: 'name' },
    { title: 'Usuario', value: 'userName' },
    { title: 'Rol', value: 'role' },
    authStore.hasRole('Administrador') ? { title: 'Acciones', value: 'actions' } : {},
  ])
  const fields = ref([
    { title: 'Usuario', value: 'userName', type: 'text' },
    { title: 'Nombre', value: 'name', type: 'text' },
    { title: 'Contraseña', value: 'password', type: 'password', hint: 'Mínimo 6 caracteres. Al editar, déjala vacía para no cambiarla.' },
    { title: 'Rol', value: 'role', type: 'select', options: ['Administrador', 'Vendedor'] },
  ])

  onMounted(() => {})
</script>
<template>
  <TableBase
    :fields="fields"
    :headers="headers"
    :items="userStore.items"
    :name-space="'Usuarios'"
    :store="userStore"
  />

</template>
<style scoped>

</style>
