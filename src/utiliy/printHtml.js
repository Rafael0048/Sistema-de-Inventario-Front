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
  .table-wrap { width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
  .totals { margin-top: 12px; margin-left: auto; width: 100%; max-width: 320px; }
  .totals div { display: flex; justify-content: space-between; gap: 12px; padding: 3px 0; }
  .totals .grand { font-size: 15px; font-weight: bold; border-top: 2px solid #111; padding-top: 6px; }
  .stamp { display: inline-block; border: 2px solid #c00; color: #c00; padding: 4px 10px; font-weight: bold; margin-top: 8px; }
  @media (max-width: 640px) {
    body { margin: 12px; font-size: 11px; }
    .header { flex-direction: column; gap: 8px; }
    .header > div:last-child { text-align: left !important; }
    .totals { max-width: 100%; margin-left: 0; }
  }
  @media print {
    body { margin: 0; }
    .table-wrap { overflow: visible; }
  }
  @page { margin: 12mm; }
`

function buildPrintDocument (title, bodyHtml) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title><style>${BASE_STYLES}</style></head><body>${bodyHtml}</body></html>`
}

function isMobileBrowser () {
  return window.location.protocol !== 'file:'
    && (window.matchMedia?.('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent))
}

function openMobilePrintPreview (title, html) {
  const blobUrls = []
  const overlay = document.createElement('div')
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff;display:flex;flex-direction:column;'

  const toolbar = document.createElement('div')
  toolbar.style.cssText = 'height:52px;min-height:52px;background:#1867c0;color:#fff;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 10px;font-family:Arial,Helvetica,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,0.2);'

  const label = document.createElement('div')
  label.textContent = title
  label.style.cssText = 'font-size:14px;font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;'

  const actions = document.createElement('div')
  actions.style.cssText = 'display:flex;align-items:center;gap:6px;flex-shrink:0;'

  const btnStyle = 'border:0;border-radius:6px;padding:7px 10px;font-size:12px;font-weight:bold;cursor:pointer;background:rgba(255,255,255,0.2);color:#fff;'

  const iframe = document.createElement('iframe')
  iframe.style.cssText = 'flex:1;width:100%;border:0;background:#fff;'
  iframe.srcdoc = html

  const printBtn = document.createElement('button')
  printBtn.type = 'button'
  printBtn.textContent = 'Imprimir / PDF'
  printBtn.style.cssText = btnStyle + 'background:#fff;color:#1867c0;'
  printBtn.addEventListener('click', () => {
    iframe.contentWindow?.focus()
    iframe.contentWindow?.print()
  })

  const openBtn = document.createElement('button')
  openBtn.type = 'button'
  openBtn.textContent = 'Abrir'
  openBtn.style.cssText = btnStyle
  openBtn.addEventListener('click', () => {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    blobUrls.push(url)
    window.open(url, '_blank')
  })

  const closeBtn = document.createElement('button')
  closeBtn.type = 'button'
  closeBtn.textContent = 'Cerrar'
  closeBtn.style.cssText = btnStyle
  closeBtn.addEventListener('click', () => {
    overlay.remove()
    for (const url of blobUrls) {
      URL.revokeObjectURL(url)
    }
  })

  actions.append(printBtn, openBtn, closeBtn)
  toolbar.append(label, actions)
  overlay.append(toolbar, iframe)
  document.body.append(overlay)
}

// Imprime un documento HTML. En escritorio/Electron usa un iframe oculto;
// en móviles muestra una vista previa a pantalla completa con opciones para imprimir o abrir.
export function printHtml (title, bodyHtml) {
  const html = buildPrintDocument(title, bodyHtml)

  if (isMobileBrowser()) {
    openMobilePrintPreview(title, html)
    return
  }

  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;'
  document.body.append(iframe)

  const doc = iframe.contentWindow.document
  doc.open()
  doc.write(html)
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
  return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body || `<tr><td colspan="${columns.length}">Sin datos</td></tr>`}</tbody>${foot}</table></div>`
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
