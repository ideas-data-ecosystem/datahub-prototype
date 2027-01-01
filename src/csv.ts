export type Csv = { columns: string[]; rows: string[][] }

export const csvLimit = 64 * 1024
const rowLimit = 200
const columnLimit = 20

export function parseCsv(text: string): Csv {
  const input = text.replace(/^\uFEFF/, '')
  // Each match consumes one field and its delimiter. Sticky matching rejects malformed quotes.
  const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n|\n|\r|$)/y
  const records: string[][] = []
  let row: string[] = []
  let offset = 0
  while (offset < input.length || row.length) {
    field.lastIndex = offset
    const match = field.exec(input)
    if (!match) throw new Error('Format CSV tidak valid. Periksa tanda kutip dan pemisah koma.')
    const [, quoted, plain, delimiter] = match
    row.push(quoted === undefined ? plain : quoted.replaceAll('""', '"'))
    if (row.length > columnLimit) throw new Error('CSV dapat memiliki paling banyak 20 kolom.')
    offset = field.lastIndex
    if (delimiter !== ',') {
      if (row.length > 1 || row.some(cell => cell.trim())) records.push(row)
      if (records.length > rowLimit + 1) throw new Error('CSV dapat memiliki paling banyak 200 baris data.')
      row = []
    }
  }

  const [header, ...rows] = records
  const columns = header?.map(cell => cell.trim()) ?? []
  if (!columns.length || columns.some(cell => !cell) ||
      new Set(columns.map(cell => cell.toLowerCase())).size !== columns.length) {
    throw new Error('Baris pertama harus berisi nama kolom yang unik dan tidak kosong.')
  }
  if (!rows.length) throw new Error('Tambahkan setidaknya satu baris data setelah nama kolom.')
  if (rows.some(cells => cells.length !== columns.length)) throw new Error('Jumlah kolom setiap baris harus sama dengan header.')
  return { columns, rows }
}
