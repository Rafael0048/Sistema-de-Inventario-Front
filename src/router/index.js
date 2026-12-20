import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/authStore.js'

const Clients = () => import('../pages/ClientesView.vue')
const Home = () => import('../pages/Home.vue')
const Login = () => import('../pages/Login.vue')
const LotsMovements = () => import('../pages/LotsMovements.vue')
const Products = () => import('../pages/ProductsView.vue')
const ProviderView = () => import('../pages/ProviderView.vue')
const PurchaseForm = () => import('../pages/PurchaseForm.vue')
const PurchaseView = () => import('../pages/PurchaseView.vue')
const SalesForm = () => import('../pages/SalesForm.vue')
const SalesView = () => import('../pages/SalesView.vue')
const UsersView = () => import('../pages/UsersView.vue')
// Carga diferida: la página de reportes incluye la exportación a Excel
const ReportsView = () => import('../pages/ReportsView.vue')
const FiscalView = () => import('../pages/FiscalView.vue')
const ExpenseGroupsView = () => import('../pages/ExpenseGroupsView.vue')
const CashView = () => import('../pages/CashView.vue')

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
      meta: { requiresAuth: true, title: 'Inicio' },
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
      meta: { requiresAuth: true, roles: ['Vendedor', 'Administrador'], title: 'Productos' },
    },
    {
      path: '/clientes',
      name: 'Clientes',
      component: Clients,
      meta: { requiresAuth: true, roles: ['Vendedor', 'Administrador'], title: 'Clientes' },
    },
    {
      path: '/registrarVenta',
      name: 'RegistrarVenta',
      component: SalesForm,
      meta: { requiresAuth: true, roles: ['Vendedor', 'Administrador'], title: 'Nueva venta' },
    },
    {
      path: '/ventas',
      name: 'Ventas',
      component: SalesView,
      meta: { requiresAuth: true, roles: ['Administrador'], title: 'Historial de ventas' },
    },
    {
      path: '/usuarios',
      name: 'Usuarios',
      component: UsersView,
      meta: { requiresAuth: true, roles: ['Administrador'], title: 'Usuarios' },
    },
    {
      path: '/movimientos',
      component: LotsMovements,
      meta: { requiresAuth: true, roles: ['Administrador'], title: 'Movimientos y lotes' },
    },
    {
      path: '/proveedores',
      component: ProviderView,
      meta: { requiresAuth: true, roles: ['Administrador'], title: 'Proveedores' },
    },
    {
      path: '/registrarCompra',
      component: PurchaseForm,
      meta: { requiresAuth: true, roles: ['Administrador'], title: 'Nueva compra' },
    },
    {
      path: '/compras',
      component: PurchaseView,
      meta: { requiresAuth: true, roles: ['Administrador'], title: 'Historial de compras' },
    },
    {
      path: '/gastos',
      name: 'Gastos',
      component: ExpenseGroupsView,
      meta: { requiresAuth: true, roles: ['Administrador'], title: 'Gastos de compra' },
    },
    {
      path: '/caja',
      name: 'Caja',
      component: CashView,
      meta: { requiresAuth: true, roles: ['Administrador'], title: 'Caja y gastos' },
    },
    {
      path: '/reportes',
      name: 'Reportes',
      component: ReportsView,
      meta: { requiresAuth: true, roles: ['Administrador'], title: 'Reportes' },
    },
    {
      path: '/fiscal',
      name: 'Fiscal',
      component: FiscalView,
      meta: { requiresAuth: true, roles: ['Administrador'], title: 'Fiscal' },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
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
