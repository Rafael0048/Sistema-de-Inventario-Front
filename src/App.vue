<template>
  <v-app>
    <v-app-bar v-if="authStore.isAuthenticated" color="primary">
      <v-app-bar-nav-icon variant="text" @click.stop="drawer = !drawer" />
      <v-toolbar-title>{{ appBarTitle }}</v-toolbar-title>

      <v-spacer />

      <v-btn
        :aria-label="isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
        :icon="isDark ? 'mdi-weather-sunny' : 'mdi-weather-night'"
        :title="isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
        variant="text"
        @click="toggleTheme"
      />

      <v-menu location="bottom end">
        <template #activator="{ props }">
          <v-btn
            v-if="mobile"
            v-bind="props"
            aria-label="Cuenta de usuario"
            icon="mdi-account-circle"
            variant="text"
          />

          <v-btn
            v-else
            v-bind="props"
            class="text-none mr-1"
            prepend-icon="mdi-account-circle"
            variant="text"
          >
            {{ authStore.activeUser.userName || 'Cuenta' }}
          </v-btn>
        </template>

        <v-list density="compact" min-width="220">
          <v-list-item
            :subtitle="authStore.activeUser.role || ''"
            :title="authStore.activeUser.userName || 'Usuario'"
          />

          <v-divider class="my-1" />

          <v-list-item
            prepend-icon="mdi-lock-reset"
            title="Cambiar contraseña"
            @click="openPasswordDialog"
          />

          <v-list-item
            base-color="error"
            prepend-icon="mdi-logout"
            title="Salir"
            @click="openModal = true"
          />
        </v-list>
      </v-menu>
    </v-app-bar>

    <v-navigation-drawer
      v-if="authStore.isAuthenticated"
      v-model="drawer"
      :temporary="mobile"
      width="268"
    >
      <v-list density="compact" nav>
        <template v-for="(section, sectionIndex) in visibleSections" :key="section.label || 'inicio'">
          <v-divider v-if="sectionIndex > 0" class="my-1" />

          <v-list-subheader
            v-if="section.label"
            class="text-uppercase text-caption font-weight-bold"
          >
            {{ section.label }}
          </v-list-subheader>

          <v-list-item
            v-for="item in section.items"
            :key="item.to"
            color="primary"
            :exact="item.exact"
            :prepend-icon="item.icon"
            rounded="lg"
            :title="item.title"
            :to="item.to"
            @click="mobile && (drawer = false)"
          />
        </template>
      </v-list>
    </v-navigation-drawer>

    <v-main>
      <v-btn
        v-if="!authStore.isAuthenticated"
        :aria-label="isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
        class="position-fixed top-0 right-0 ma-4"
        :icon="isDark ? 'mdi-weather-sunny' : 'mdi-weather-night'"
        style="z-index: 10;"
        :title="isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
        variant="tonal"
        @click="toggleTheme"
      />

      <router-view class="h-dvh" />
      <AlertModal />
    </v-main>

    <v-bottom-navigation
      v-if="authStore.isAuthenticated && mobile"
      color="primary"
      grow
    >
      <v-btn exact to="/">
        <v-icon>mdi-home-outline</v-icon>
        <span>Inicio</span>
      </v-btn>

      <v-btn to="/registrarVenta">
        <v-icon>mdi-store-plus</v-icon>
        <span>Vender</span>
      </v-btn>

      <v-btn to="/productos">
        <v-icon>mdi-package-variant-closed</v-icon>
        <span>Productos</span>
      </v-btn>

      <v-btn :active="drawer" @click.stop="drawer = !drawer">
        <v-icon>mdi-menu</v-icon>
        <span>Menú</span>
      </v-btn>
    </v-bottom-navigation>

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
  import { computed, ref, watch } from 'vue'
  import { useRoute } from 'vue-router'
  import { useDisplay, useTheme } from 'vuetify'
  import router from '@/router'
  import AlertModal from './components/AlertModal.vue'
  import { useAuthStore } from './stores/authStore.js'
  import { useUserStore } from './stores/userStore.js'

  const { mobile } = useDisplay()
  const route = useRoute()
  const theme = useTheme()
  const isDark = computed(() => theme.global.current.value.dark)
  const appBarTitle = computed(() =>
    mobile.value ? (route.meta.title || 'Inventario') : 'Sistema de Inventario y Ventas',
  )
  function toggleTheme () {
    const nextTheme = isDark.value ? 'light' : 'dark'
    if (typeof theme.change === 'function') {
      theme.change(nextTheme)
    } else {
      theme.global.name.value = nextTheme
    }
    localStorage.setItem('appTheme', nextTheme)
  }

  const authStore = useAuthStore()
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

  const drawer = ref(!mobile.value)
  watch(mobile, isMobile => {
    drawer.value = !isMobile
  })
  const openModal = ref(false)

  const navSections = [
    {
      label: null,
      items: [
        { title: 'Inicio', icon: 'mdi-home-outline', to: '/', requiredRole: ['Vendedor', 'Administrador'], exact: true },
      ],
    },
    {
      label: 'Ventas',
      items: [
        { title: 'Nueva venta', icon: 'mdi-store-plus', to: '/registrarVenta', requiredRole: ['Vendedor', 'Administrador'] },
        { title: 'Historial de ventas', icon: 'mdi-cash-register', to: '/ventas', requiredRole: 'Administrador' },
        { title: 'Clientes', icon: 'mdi-card-account-details-outline', to: '/clientes', requiredRole: ['Vendedor', 'Administrador'] },
      ],
    },
    {
      label: 'Inventario',
      items: [
        { title: 'Productos', icon: 'mdi-package-variant-closed', to: '/productos', requiredRole: ['Vendedor', 'Administrador'] },
        { title: 'Movimientos y lotes', icon: 'mdi-swap-horizontal-bold', to: '/movimientos', requiredRole: 'Administrador' },
      ],
    },
    {
      label: 'Compras',
      items: [
        { title: 'Nueva compra', icon: 'mdi-cart-plus', to: '/registrarCompra', requiredRole: 'Administrador' },
        { title: 'Historial de compras', icon: 'mdi-cart-arrow-down', to: '/compras', requiredRole: 'Administrador' },
        { title: 'Proveedores', icon: 'mdi-account-tie', to: '/proveedores', requiredRole: 'Administrador' },
        { title: 'Gastos de compra', icon: 'mdi-truck-fast-outline', to: '/gastos', requiredRole: 'Administrador' },
      ],
    },
    {
      label: 'Finanzas',
      items: [
        { title: 'Caja y gastos', icon: 'mdi-point-of-sale', to: '/caja', requiredRole: 'Administrador' },
        { title: 'Reportes', icon: 'mdi-file-chart-outline', to: '/reportes', requiredRole: 'Administrador' },
        { title: 'Fiscal', icon: 'mdi-file-document-check-outline', to: '/fiscal', requiredRole: 'Administrador' },
      ],
    },
    {
      label: 'Sistema',
      items: [
        { title: 'Usuarios', icon: 'mdi-account-group-outline', to: '/usuarios', requiredRole: 'Administrador' },
      ],
    },
  ]

  const visibleSections = computed(() =>
    navSections
      .map(section => ({
        ...section,
        items: section.items.filter(item => authStore.hasRole(item.requiredRole)),
      }))
      .filter(section => section.items.length > 0),
  )

  function logOut () {
    authStore.logout()
    openModal.value = false
    router.push('/login')
  }
</script>
