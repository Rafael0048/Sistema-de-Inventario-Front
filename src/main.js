/**
 * main.ts
 *
 * Bootstraps Vuetify and other plugins then mounts the App`
 */

// Composables
import { createApp } from 'vue'

// Plugins
import { registerPlugins } from '@/plugins'
import VueApexCharts from 'vue3-apexcharts'
// Components
//import './styles/tailwind.css'
import App from './App.vue'

// Styles
import 'unfonts.css'
import './styles/main.scss'

const app = createApp(App)

registerPlugins(app)
app.use(VueApexCharts) 
app.mount('#app')
