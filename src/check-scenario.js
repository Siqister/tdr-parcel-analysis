import { readFileSync } from "node:fs"
import { isDeepStrictEqual } from "node:util"
import { parseScenario, serializeScenario } from "./scenario.js"

const path = process.argv[2] ?? "data/raw/soft-sites.csv"
try {
  const csv = new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(path))
  const scenario = parseScenario(csv)
  const saved = serializeScenario(scenario)
  if (!isDeepStrictEqual(parseScenario(saved), scenario)) throw new Error("CSV round trip failed")

  const { features } = JSON.parse(readFileSync("data/prepared/parcels.geojson", "utf8"))
  const keys = new Set(features.map(feature => feature.properties.BBL))
  const { lots, columns, notes } = scenario
  const unmatched = [...lots.keys()].filter(key => !keys.has(key))
  console.log(`${path}: ${lots.size} annotated lots, ${lots.size - unmatched.length} matched, ${unmatched.length} unmatched`)
  if (unmatched.length) console.log("Unmatched BBLs:", unmatched.join(", "))
  const groups = columns.filter(field => field.startsWith("group:"))
  const rows = [...lots.values()]
  for (const field of groups) {
    const count = rows.filter(row => row[field]).length
    console.log(`${field.slice(6)}: ${count}${notes?.[field] ? " — " + notes[field] : ""}`)
  }
  console.log("Lots in multiple groups:", rows.filter(row => groups.filter(g => row[g]).length > 1).length)
} catch (error) {
  console.error(`${path}: ${error.message}`)
  process.exitCode = 1
}
