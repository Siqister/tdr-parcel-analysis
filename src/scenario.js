import { parse } from "csv-parse/browser/esm/sync"

export const MAX_COLUMNS = 128

function validateColumns(columns) {
  if (columns.length > MAX_COLUMNS) throw new Error(`Header: maximum ${MAX_COLUMNS} columns`)
  const seen = new Set()
  for (const [index, field] of columns.entries()) {
    const where = `Header column ${index + 1}`
    if (!field.trim()) throw new Error(`${where}: blank column name`)
    if (field.startsWith("group:") && !field.slice(6).trim()) {
      throw new Error(`${where}: blank group name`)
    }
    if (seen.has(field)) throw new Error(`${where}: duplicate column ${field}`)
    seen.add(field)
  }
  if (!seen.has("BBL")) throw new Error("Header: missing BBL column")
}

function validateBBL(key, where) {
  if (typeof key !== "string" || !/^[0-9]{10}$/.test(key)) {
    throw new Error(`${where}: expected a ten-digit BBL, got ${JSON.stringify(key)}`)
  }
}

function cell(field, value, metadata, where) {
  if (typeof value !== "string") throw new Error(`${where}, ${field}: expected text`)
  if (!metadata && field.startsWith("group:") && value !== "") {
    if (value !== "Y" && value !== "y") throw new Error(`${where}, ${field}: expected Y or blank`)
    return "Y"
  }
  return value
}

// Keep the file's column order, even for empty groups. BBL is the Map key.
// Null prototypes let arbitrary custom headers behave like ordinary fields.
export function parseScenario(csv) {
  const [columns = [], ...records] = parse(csv, {
    bom: true, record_delimiter: ["\r\n", "\n", "\r"],
  })
  validateColumns(columns)
  const id = columns.indexOf("BBL")
  const lots = new Map()
  let notes = null
  for (const [i, record] of records.entries()) {
    const key = record[id]
    const where = `Row ${i + 2}`
    const metadata = key === "notes"
    if (metadata) {
      if (notes) throw new Error(`${where}: duplicate notes row`)
    } else {
      validateBBL(key, where)
      if (lots.has(key)) throw new Error(`${where}: duplicate BBL ${key}`)
    }
    const row = Object.create(null)
    for (const [j, field] of columns.entries()) {
      if (j !== id) row[field] = cell(field, record[j], metadata, where)
    }
    if (metadata) notes = row
    else lots.set(key, row)
  }
  // Detect duplicate keys even when the first occurrence was empty.
  for (const [key, row] of lots) {
    if (!Object.values(row).some(Boolean)) lots.delete(key)
  }
  return { columns, notes, lots }
}

// Only the spreadsheet copy gets a tab and apostrophe. A signed
// decimal is data, but an expression beginning with one is still guarded.
function spreadsheetCell(value) {
  if (/^[+-](?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value)) return value
  return /^[\s\x00-\x1f]*[=+@＝＋－＠\t\r\n-]/u.test(value) ? "\t'" + value : value
}

function serialize({ columns, notes, lots }, forDownload) {
  if (!columns.includes("comments") && [...lots.values()].some(row => row.comments)) {
    columns = [...columns, "comments"]
  }
  validateColumns(columns)
  const fields = new Set(columns)
  const lines = []
  function write(values) {
    lines.push(values.map(value => {
      const text = forDownload ? spreadsheetCell(value) : value
      return '"' + text.replaceAll('"', '""') + '"'
    }).join(","))
  }
  function writeRow(key, row) {
    for (const field of Object.keys(row)) {
      if (!fields.has(field) && row[field] !== "") throw new Error(`${key}: unknown column ${field}`)
    }
    const values = columns.map(field => {
      if (field === "BBL") return key
      const value = Object.hasOwn(row, field) ? row[field] : ""
      return cell(field, value, key === "notes", key)
    })
    if (key === "notes" || values.some((value, i) => columns[i] !== "BBL" && value !== "")) write(values)
  }
  write(columns)
  if (notes) writeRow("notes", notes)
  for (const [key, row] of lots) {
    validateBBL(key, "Lot")
    writeRow(key, row)
  }
  return lines.join("\r\n") + "\r\n"
}

export function serializeScenario(scenario) {
  return serialize(scenario, false)
}

export function downloadCsv(scenario) {
  return serialize(scenario, true)
}
