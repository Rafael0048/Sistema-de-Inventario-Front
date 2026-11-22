// Fecha en formato YYYY-MM-DD según la zona horaria local.
// toISOString() usa UTC: en Venezuela (UTC-4) después de las 8 pm devolvía el día siguiente.
export function localDate (date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
