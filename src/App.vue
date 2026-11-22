<template>
  <v-app>
    <v-app-bar color="primary">
      <v-app-bar-nav-icon variant="text" @click.stop="drawer = !drawer" />
      <v-toolbar-title>Sistema de Inventario y Ventas</v-toolbar-title>

      <template v-if="$vuetify.display.mdAndUp" />
    </v-app-bar>

    <v-navigation-drawer
      v-model="drawer"
      :location="$vuetify.display.mobile ? 'bottom' : undefined"
    >
      <v-list>
        <template v-for="(item, index) in items" :key="index">
          <v-list-item
            v-if="authStore.hasRole(item.requiredRole)"
            :prepend-icon="item.icon"
            :title="item.title"
            :to="item.to"
          />
        </template>
      </v-list>

      <template #append>
        <div class="pa-4">
          <div v-if="authStore.activeUser.userName" class="text-caption text-medium-emphasis mb-2">
            {{ authStore.activeUser.userName }} · {{ authStore.activeUser.role }}
          </div>

          <v-btn
            v-if="authStore.isAuthenticated"
            block
            class="mb-2"
            prepend-icon="mdi-lock-reset"
            variant="text"
            @click="openPasswordDialog"
          >
            Cambiar contraseña
          </v-btn>

          <v-btn
            block
            color="error"
            prepend-icon="mdi-logout"
            variant="tonal"
            @click="openModal = true"
          >
            Salir
          </v-btn>
        </div>
      </template>
    </v-navigation-drawer>

    <v-main>
      <router-view class="h-dvh" />
      <AlertModal />
    </v-main>

    <v-dialog v-model="openModal" max-width="500">
      <v-card class="pa-4">
        <v-card-title>
          ¿Realmente quieres salir?
        </v-card-title>

        <v-card-actions>
          <v-btn color="primary" variant="outlined" @click="openModal = false">
            Cancelar
          </v-btn>

          <v-btn color="error" variant="tonal" @click="logOut">
            Salir
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="passwordDialog" max-width="440">
      <v-card class="pa-4" title="Cambiar contraseña">
        <v-card-text>
          <v-text-field
            v-model="passwordForm.current"
            autocomplete="current-password"
            label="Contraseña actual"
            type="password"
            variant="solo-filled"
          />

          <v-text-field
            v-model="passwordForm.next"
            autocomplete="new-password"
            hint="Mínimo 6 caracteres"
            label="Nueva contraseña"
            persistent-hint
            type="password"
            variant="solo-filled"
          />

          <v-text-field
            v-model="passwordForm.confirm"
            autocomplete="new-password"
            class="mt-2"
            :error-messages="passwordForm.confirm && passwordForm.confirm !== passwordForm.next ? 'Las contraseñas no coinciden' : ''"
            label="Repite la nueva contraseña"
            type="password"
            variant="solo-filled"
          />
        </v-card-text>

        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="passwordDialog = false">Cancelar</v-btn>

          <v-btn
            color="primary"
            :disabled="!canChangePassword"
            :loading="passwordLoading"
            variant="flat"
            @click="changePassword"
          >Guardar</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-app>
</template>

<script setup>
  import { computed, ref } from 'vue'
  import router from '@/router'
  import AlertModal from './components/AlertModal.vue'
  import { useAlertStore } from './stores/alertStore.js'
  import { useAuthStore } from './stores/authStore.js'
  import { useUserStore } from './stores/userStore.js'

  const authStore = useAuthStore()
  const alertStore = useAlertStore()
  const userStore = useUserStore()

  // Cambio de la propia contraseña (cualquier rol)
  const passwordDialog = ref(false)
  const passwordLoading = ref(false)
  const passwordForm = ref({ current: '', next: '', confirm: '' })
  const canChangePassword = computed(() =>
    !!passwordForm.value.current && passwordForm.value.next.length >= 6 && passwordForm.value.next === passwordForm.value.confirm,
  )
  function openPasswordDialog () {
    passwordForm.value = { current: '', next: '', confirm: '' }
    passwordDialog.value = true
  }
  async function changePassword () {
    passwordLoading.value = true
    try {
      await userStore.changePassword(passwordForm.value.current, passwordForm.value.next)
      passwordDialog.value = false
    } catch {
    // El store ya mostró el motivo; el diálogo queda abierto
    } finally {
      passwordLoading.value = false
    }
  }

  const drawer = ref(true)
  const openModal = ref(false)

  const items = ref([
    { title: 'Home', icon: 'mdi-home', to: '/', requiredRole: ['Vendedor', 'Administrador'] },
    { title: 'Productos', icon: 'mdi-information', to: '/productos', requiredRole: ['Vendedor', 'Administrador'] },
    { title: 'Clientes', icon: 'mdi-card-account-details', to: '/clientes', requiredRole: ['Vendedor', 'Administrador'] },
    { title: 'Vender', icon: 'mdi-store-plus', to: '/registrarVenta', requiredRole: ['Vendedor', 'Administrador'] },
    { title: 'Ventas', icon: 'mdi-cash-register', to: '/ventas', requiredRole: 'Administrador' },
    { title: 'Movimientos', icon: 'mdi-chart-bar', to: '/movimientos', requiredRole: 'Administrador' },
    { title: 'Proveedores', icon: 'mdi-account-tie', to: '/proveedores', requiredRole: 'Administrador' },
    { title: 'Comprar', icon: 'mdi-cart-plus', to: '/registrarCompra', requiredRole: 'Administrador' },
    { title: 'Compras', icon: 'mdi-cart-arrow-down', to: '/compras', requiredRole: 'Administrador' },
    { title: 'Reportes', icon: 'mdi-file-chart', to: '/reportes', requiredRole: 'Administrador' },
    { title: 'Usuarios', icon: 'mdi-account-group', to: '/usuarios', requiredRole: 'Administrador' },
  ])

  function logOut () {
    authStore.logout()
    openModal.value = false
    router.push('/login')
  }
</script>
