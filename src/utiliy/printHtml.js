import { escapeHtml, formatDate, formatMoney } from './format'

export const BUSINESS_NAME = import.meta.env.VITE_BUSINESS_NAME || 'Sistema de Inventario'

const BASE_STYLES = `
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 24px; font-size: 12px; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  h2 { font-size: 14px; margin: 16px 0 8px; }
  .muted { color: #555; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border-bottom: 1px solid #ddd; padding: 6px 8px; text-align: left; }
  th { background: #f2f2f2; font-weight: bold; }
  td.num, th.num { text-align: right; white-space: nowrap; }
  tfoot td { font-weight: bold; border-top: 2px solid #111; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; }
  .totals { margin-top: 12px; margin-left: auto; width: 280px; }
  .totals div { display: flex; justify-content: space-between; padding: 3px 0; }
  .totals .grand { font-size: 15px; font-weight: bold; border-top: 2px solid #111; padding-top: 6px; }
  .stamp { display: inline-block; border: 2px solid #c00; color: #c00; padding: 4px 10px; font-weight: bold; margin-top: 8px; }
  @page { margin: 12mm; }
`

// Imprime un documento HTML en un iframe oculto. Desde el diálogo de impresión
// se puede elegir "Guardar como PDF". Funciona igual en el navegador y en Electron.
export function printHtml (title, bodyHtml) {
  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;'
  document.body.append(iframe)

  const doc = iframe.contentWindow.document
  doc.open()
  doc.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${BASE_STYLES}</style></head><body>${bodyHtml}</body></html>`)
  doc.close()

  const cleanup = () => setTimeout(() => iframe.remove(), 500)
  iframe.contentWindow.addEventListener('afterprint', cleanup)
  setTimeout(() => {
    iframe.contentWindow.focus()
    iframe.contentWindow.print()
    // Respaldo por si el navegador no emite afterprint
    setTimeout(cleanup, 60_000)
  }, 100)
}

// Tabla HTML a partir de columnas { header, key, format: 'money' | 'number' | 'date' | fn }
export function htmlTable (columns, rows, totals = null) {
  const render = (column, row) => {
    const value = row[column.key]
    if (typeof column.format === 'function') {
      return escapeHtml(column.format(value, row))
    }
    if (column.format === 'money') {
      return escapeHtml(formatMoney(value))
    }
    if (column.format === 'date') {
      return escapeHtml(formatDate(value))
    }
    return escapeHtml(value ?? '—')
  }
  const numeric = column => ['money', 'number'].includes(column.format)
  const head = columns.map(c => `<th class="${numeric(c) ? 'num' : ''}">${escapeHtml(c.header)}</th>`).join('')
  const body = rows.map(row => `<tr>${columns.map(c => `<td class="${numeric(c) ? 'num' : ''}">${render(c, row)}</td>`).join('')}</tr>`).join('')
  const foot = totals
    ? `<tfoot><tr>${columns.map((c, i) => {
      if (i === 0) {
        return '<td>Total</td>'
      }
      return totals[c.key] === undefined ? '<td></td>' : `<td class="num">${render(c, totals)}</td>`
    }).join('')}</tr></tfoot>`
    : ''
  return `<table><thead><tr>${head}</tr></thead><tbody>${body || `<tr><td colspan="${columns.length}">Sin datos</td></tr>`}</tbody>${foot}</table>`
}

// Recibo de venta a partir de la respuesta de GET /ventas/:id/recibo
export function printReceipt (receipt) {
  const client = receipt.client
  const clientName = client ? `${client.name || ''} ${client.lastName || ''}`.trim() : 'Cliente ocasional'
  const items = htmlTable([
    { header: 'Producto', key: 'name' },
    { header: 'Cantidad', key: 'quantity', format: 'number' },
    { header: 'Precio unit.', key: 'unitPrice', format: 'money' },
    { header: 'Subtotal', key: 'subTotal', format: 'money' },
  ], receipt.items)
  const payments = receipt.payments.length > 0
    ? htmlTable([
        { header: 'Fecha', key: 'date', format: 'date' },
        { header: 'Método', key: 'method' },
        { header: 'Estado', key: 'status' },
        { header: 'USD', key: 'dolarValue', format: 'money' },
        { header: 'Bs.', key: 'bsValue', format: v => formatMoney(v, 'Bs. ') },
        { header: 'Tasa', key: 'exchangeRate', format: v => (v ? Number(v).toFixed(2) : '—') },
      ], receipt.payments)
    : '<p class="muted">Sin pagos registrados.</p>'

  printHtml(`Recibo venta #${receipt.saleId}`, `
    <div class="header">
      <div>
        <h1>${escapeHtml(BUSINESS_NAME)}</h1>
        <div class="muted">Recibo de venta</div>
      </div>
      <div style="text-align:right">
        <div><strong>Venta #${escapeHtml(receipt.saleId)}</strong></div>
        <div>Fecha: ${escapeHtml(formatDate(receipt.date))}</div>
        <div>Estado: ${escapeHtml(receipt.status)}</div>
      </div>
    </div>
    <div><strong>Cliente:</strong> ${escapeHtml(clientName)}${client?.identification ? ` · C.I./RIF: ${escapeHtml(client.identification)}` : ''}${client?.phone ? ` · Tel.: ${escapeHtml(client.phone)}` : ''}</div>
    ${receipt.annulled ? '<div class="stamp">VENTA ANULADA</div>' : ''}
    <h2>Productos</h2>
    ${items}
    <div class="totals">
      ${Number(receipt.taxAmount || 0) > 0 ? `<div><span>Subtotal</span><span>${escapeHtml(formatMoney(receipt.subtotal))}</span></div>` : ''}
      ${Number(receipt.taxAmount || 0) > 0 ? `<div><span>IVA</span><span>${escapeHtml(formatMoney(receipt.taxAmount))}</span></div>` : ''}
      ${Number(receipt.adjustment || 0) === 0 ? '' : `<div><span>Ajuste</span><span>${escapeHtml(formatMoney(receipt.adjustment))}</span></div>`}
      <div class="grand"><span>Total</span><span>${escapeHtml(formatMoney(receipt.total))}</span></div>
      ${Number(receipt.igtf || 0) > 0 ? `<div><span>IGTF percibido</span><span>${escapeHtml(formatMoney(receipt.igtf))}</span></div>` : ''}
      <div><span>Pagado</span><span>${escapeHtml(formatMoney(receipt.paid))}</span></div>
      <div><span>Pendiente</span><span>${escapeHtml(formatMoney(receipt.pending))}</span></div>
    </div>
    <h2>Pagos</h2>
    ${payments}
  `)
}
