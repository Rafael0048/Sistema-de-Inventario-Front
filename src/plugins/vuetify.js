/**
 * plugins/vuetify.ts
 *
 * Framework documentation: https://vuetifyjs.com
 */

import { createVuetify } from 'vuetify'
import '@mdi/font/css/materialdesignicons.css'
import '../styles/layers.css'
import 'vuetify/styles'

const savedTheme = typeof localStorage !== 'undefined' && localStorage.getItem('appTheme') === 'light'
  ? 'light'
  : 'dark'

export default createVuetify({
  theme: {
    defaultTheme: savedTheme,
    themes: {
      dark: {
        dark: true,
        colors: {
          background: '#121212',
          surface: '#18181c',
          primary: '#3262a8',
          secondary: '#424242',
          accent: '#82B1FF',
          error: '#FF5252',
          success: '#4CAF50',
          warning: '#FB8C00',
        },
      },
      light: {
        dark: false,
        colors: {
          background: '#F4F6F9',
          surface: '#FFFFFF',
          primary: '#3262a8',
          secondary: '#5C6B73',
          accent: '#1867C0',
          error: '#D32F2F',
          success: '#2E7D32',
          warning: '#ED6C02',
          info: '#0288D1',
        },
      },
    },
  },
  display: {
    mobileBreakpoint: 'md',
    thresholds: {
      xs: 0,
      sm: 600,
      md: 840,
      lg: 1145,
      xl: 1545,
      xxl: 2138,
    },
  },
})
