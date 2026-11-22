# Sistema de Inventario — Frontend

Aplicación web y de escritorio (Vue 3 + Vite + Vuetify + Pinia, empaquetada con Electron) del sistema de
inventario y ventas. Necesita la API (`InventarioAPI`) en marcha.

## Desarrollo

```bash
npm install
npm run dev        # http://localhost:4000
npm test           # tests de utilidades y composables (node:test)
npm run lint       # ESLint (eslint-config-vuetify)
npm run lint:fix
```

La URL de la API se configura en `.env` (desarrollo) y `.env.production` (build) con `VITE_URL_DIRECTION`.
`VITE_BUSINESS_NAME` (opcional) es el nombre que aparece en recibos y reportes impresos.

## App de escritorio (Electron)

```bash
npm run electron:dev       # ventana de Electron contra el servidor de Vite (npm run dev)
npm run electron:build     # instalador de Windows en release/
```

Para probar el build sin empaquetar (PowerShell):

```powershell
npm run build; $env:ELECTRON_LOAD_DIST='1'; npx electron .
```

La app se abre como `file://`, por eso el router usa historial con hash (`#/ventas`). El instalador
**no incluye la API**: la API y MySQL deben estar corriendo en ese equipo o en otro de la red
(ajusta `VITE_URL_DIRECTION` en `.env.production` antes de compilar).

## Estructura

| Carpeta | Contenido |
|---|---|
| `src/pages` | Pantallas (productos, ventas, compras, reportes, dashboard…) |
| `src/components` | Tabla genérica (`TableBase`, `SubTable`) y modales de alta, edición y borrado |
| `src/stores` | Stores de Pinia: una por entidad; las mutaciones relanzan el error para que la vista reaccione |
| `src/composables` | Lógica compartida: tasa del dólar y conversión USD ↔ Bs, editor de ventas/compras, confirmación de deshacer |
| `src/utiliy` | Llamadas a la API, fechas locales, formatos, impresión (recibos/PDF) y exportación a Excel |
