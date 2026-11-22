// Formatos compartidos para montos, números y fechas.
const moneyFormatter = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function formatMoney (value, symbol = '$') {
  if ([null, undefined, ''].includes(value)) {
    return '—'
  }
  return `${symbol}${moneyFormatter.format(Number(value))}`
}

export function formatNumber (value, decimals = 2) {
  if ([null, undefined, ''].includes(value)) {
    return '—'
  }
  return new Intl.NumberFormat('es-VE', { maximumFractionDigits: decimals }).format(Number(value))
}

export function formatDate (value) {
  if (!value) {
    return '—'
  }
  // Las fechas YYYY-MM-DD se muestran tal cual para no desplazarlas por la zona horaria
  const text = String(value)
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : text
}

// Escapa texto para insertarlo en HTML (recibos e impresiones)
export function escapeHtml (value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\'', '&#39;')
}
