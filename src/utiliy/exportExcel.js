// Exporta filas a un archivo .xlsx real (no CSV), con columnas de moneda y fila de totales.
// exceljs se carga bajo demanda para no aumentar el tamaño inicial de la app.
//
// columns: [{ header, key, width?, format?: 'money' | 'number' | 'date' | 'percent' }]
export async function exportToExcel ({ filename, sheetName = 'Datos', title, columns, rows, totals = null }) {
  const { default: ExcelJS } = await import('exceljs')
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet(sheetName.slice(0, 31))

  let headerRow = 1
  if (title) {
    sheet.addRow([title]).font = { bold: true, size: 14 }
    sheet.addRow([`Generado: ${new Date().toLocaleString('es-VE')}`]).font = { italic: true, color: { argb: 'FF666666' } }
    sheet.addRow([])
    headerRow = 4
  }

  sheet.columns = columns.map(column => ({ key: column.key, width: column.width || Math.max(12, column.header.length + 4) }))
  const header = sheet.getRow(headerRow)
  for (const [index, column] of columns.entries()) {
    header.getCell(index + 1).value = column.header
  }
  header.font = { bold: true }
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF7' } }

  const toCellValue = (column, value) => {
    if ([null, undefined, ''].includes(value)) {
      return null
    }
    if (['money', 'number', 'percent'].includes(column.format)) {
      return Number(value)
    }
    if (column.format === 'date') {
      const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/)
      return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : value
    }
    return value
  }

  for (const row of rows) {
    sheet.addRow(Object.fromEntries(columns.map(column => [column.key, toCellValue(column, row[column.key])])))
  }
  if (totals) {
    const totalRow = sheet.addRow(Object.fromEntries(columns.map((column, index) => [
      column.key, index === 0 ? 'Total' : toCellValue(column, totals[column.key]),
    ])))
    totalRow.font = { bold: true }
    totalRow.border = { top: { style: 'thin' } }
  }

  for (const [index, column] of columns.entries()) {
    const format = { money: '#,##0.00', number: '#,##0.##', percent: '0.00"%"', date: 'dd/mm/yyyy' }[column.format]
    if (format) {
      sheet.getColumn(index + 1).numFmt = format
    }
  }

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000)
}
