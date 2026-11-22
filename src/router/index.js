import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router'
import Clients from '../pages/ClientesView.vue'
import Home from '../pages/Home.vue'
import Login from '../pages/Login.vue'
import LotsMovements from '../pages/LotsMovements.vue'
import Products from '../pages/ProductsView.vue'
import ProviderView from '../pages/ProviderView.vue'
import PurchaseForm from '../pages/PurchaseForm.vue'
import PurchaseView from '../pages/PurchaseView.vue'
import SalesForm from '../pages/SalesForm.vue'
import SalesView from '../pages/SalesView.vue'
import UsersView from '../pages/UsersView.vue'
import { useAuthStore } from '../stores/authStore.js'
// Carga diferida: la página de reportes incluye la exportación a Excel
const ReportsView = () => import('../pages/ReportsView.vue')

// En Electron empaquetado la app se abre como file://: no hay servidor que resuelva
// rutas como /ventas, así que se usa el historial con hash (#/ventas).
const useHashHistory = window.location.protocol === 'file:' || import.meta.env.VITE_ROUTER_MODE === 'hash'

const router = createRouter({
  history: useHashHistory ? createWebHashHistory() : createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'Home',
      component: Home,
      meta: { requiresAuth: true },
    },
    {
      path: '/login',
      name: 'Login',
      component: Login,
    },
    {
      path: '/productos',
      name: 'Productos',
      component: Products,
      meta: { requiresAuth: true, roles: ['Vendedor', 'Administrador'] },
    },
    {
      path: '/clientes',
      name: 'Clientes',
      component: Clients,
      meta: { requiresAuth: true, roles: ['Vendedor', 'Administrador'] },
    },
    {
      path: '/registrarVenta',
      name: 'RegistrarVenta',
      component: SalesForm,
      meta: { requiresAuth: true, roles: ['Vendedor', 'Administrador'] },
    },
    {
      path: '/ventas',
      name: 'Ventas',
      component: SalesView,
      meta: { requiresAuth: true, roles: ['Administrador'] },
    },
    {
      path: '/usuarios',
      name: 'Usuarios',
      component: UsersView,
      meta: { requiresAuth: true, roles: ['Administrador'] },
    },
    {
      path: '/movimientos',
      component: LotsMovements,
      meta: { requiresAuth: true, roles: ['Administrador'] },

    },
    {
      path: '/proveedores',
      component: ProviderView,
      meta: { requiresAuth: true, roles: ['Administrador'] },

    },
    {
      path: '/registrarCompra',
      component: PurchaseForm,
      meta: { requiresAuth: true, roles: ['Administrador'] },
    },
    {
      path: '/compras',
      component: PurchaseView,
      meta: { requiresAuth: true, roles: ['Administrador'] },
    },
    {
      path: '/reportes',
      name: 'Reportes',
      component: ReportsView,
      meta: { requiresAuth: true, roles: ['Administrador'] },
    },
  ],

})

// Guardia global de navegación
router.beforeEach(to => {
  const authStore = useAuthStore()

  // 1. Si intenta ir al Login teniendo la sesión activa, se envía a Home
  if (to.name === 'Login' && authStore.isAuthenticated) {
    return { name: 'Home' }
  }

  // 2. Si la ruta requiere autenticación y el usuario no está logueado
  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return { name: 'Login' }
  }

  // 3. Si la ruta requiere roles específicos y el usuario no posee el rol
  if (to.meta.roles && !authStore.hasRole(to.meta.roles)) {
    return { name: 'Home' }
  }

  // 4. Si todo está correcto, no retornas nada (o retornas true) para permitir la navegación
  return true
})

export default router
