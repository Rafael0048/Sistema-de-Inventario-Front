export const VES_METHODS = [
  'Efectivo Bs',
  'Pago móvil',
  'Transferencia Bs',
  'Punto de venta',
]

export const USD_METHODS = [
  'Efectivo USD',
  'Zelle',
  'Transferencia USD',
]

export const FOREIGN_FX_METHODS = [
  'Efectivo EUR',
  'Criptoactivo',
]

export const PAYMENT_METHODS = [
  ...VES_METHODS,
  ...USD_METHODS,
  ...FOREIGN_FX_METHODS,
]

export const isVesMethod = method => VES_METHODS.includes(method)

export const isForeignFxMethod = method => FOREIGN_FX_METHODS.includes(method)

export const isForeignMethod = method => USD_METHODS.includes(method) || FOREIGN_FX_METHODS.includes(method)
