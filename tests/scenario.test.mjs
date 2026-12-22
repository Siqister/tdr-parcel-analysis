import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { test } from "node:test"
import { downloadCsv, parseScenario, serializeScenario } from "../src/scenario.js"

function roundTrip(csv) {
  const scenario = parseScenario(csv)
  const stored = serializeScenario(scenario)
  assert.deepEqual(parseScenario(stored), scenario)
  assert.equal(serializeScenario(parseScenario(stored)), stored)
  return scenario
}

const sample = "data/raw/soft-sites.csv"
const extract = "data/prepared/parcels.geojson"
test("Soft Sites against the 3.2 extract, including the unmatched CB4 lot", {
  skip: !existsSync(sample) || !existsSync(extract) ? "Local Soft Sites and prepared parcels required" : false,
}, () => {
  const { columns, notes, lots } = roundTrip(readFileSync(sample, "utf8"))
  const fields = columns.filter(name => name.startsWith("group:"))
  assert.deepEqual(fields, ["group:BKREA (119 + 33)", "group:CB7", "group:CB4", "group:Crystal's list"])
  assert.deepEqual(fields.map(field => notes[field]), [
    "From BKREA analysis", "From CB7 Needs Assessment", "From CB4 Needs Assessment",
    "From Crystal's own walkthrough",
  ])
  const keys = new Set(JSON.parse(readFileSync(extract, "utf8")).features.map(f => f.properties.BBL))
  assert.equal(lots.size, 264)
  assert.deepEqual([...lots.keys()].filter(id => !keys.has(id)), ["1010510006"])
  assert.equal(lots.get("1010510006")["group:CB4"], "Y")
  const rows = [...lots.values()]
  assert.ok(rows.every(row => row.comments === ""))
  assert.deepEqual(fields.map(field => rows.filter(row => row[field]).length), [188, 20, 46, 105])
  assert.equal(rows.filter(row => fields.filter(field => row[field]).length > 1).length, 89)
})

test("BOM, moved notes, quoted group names, multiline comments and custom text survive", () => {
  const scenario = roundTrip('\uFEFFcomments,BBL,"group:A, B",group:Empty,code,score\r\n' +
    '"Review ""site"", café\r\n第二行",0000010001,y,,007,-0.25\r\n' +
    ',0000010002,,,,0\r\n' +
    ',notes,"Description, with comma",Future,source,\r\n')
  assert.equal(scenario.lots.size, 2)
  assert.deepEqual({ ...scenario.lots.get("0000010001") }, {
    comments: 'Review "site", café\r\n第二行', "group:A, B": "Y", "group:Empty": "", code: "007", score: "-0.25",
  })
  assert.equal(scenario.lots.get("0000010002").score, "0")
  assert.equal(scenario.notes.code, "source")
  assert.equal(serializeScenario(scenario).split("\r\n")[1], '"","notes","Description, with comma","Future","source",""')
})

test("empty groups survive, comments appear on first use and only the last removal drops a lot", () => {
  const scenario = roundTrip("BBL,group:A,group:B\n1000000001,Y,Y\n1000000002,,\n")
  assert.equal(scenario.lots.size, 1)
  assert.equal(scenario.notes, null)
  const row = scenario.lots.get("1000000001")
  row["group:A"] = ""
  row.comments = "keep"
  row["group:B"] = ""
  const edited = parseScenario(serializeScenario(scenario))
  assert.deepEqual(edited.columns, ["BBL", "group:A", "group:B", "comments"])
  assert.equal(edited.lots.get("1000000001").comments, "keep")
  edited.lots.get("1000000001").comments = ""
  const empty = roundTrip(serializeScenario(edited))
  assert.deepEqual(empty.columns, edited.columns)
  assert.equal(empty.lots.size, 0)
  assert.equal(roundTrip("BBL,group:Empty").lots.size, 0)
})

test("custom headers stay literal and never define group membership", () => {
  const { lots } = roundTrip("BBL,group_1,__proto__,constructor,Address\n1000000001,Y,007,0,Custom")
  assert.deepEqual({ ...lots.get("1000000001") }, {
    group_1: "Y", ["__proto__"]: "007", constructor: "0", Address: "Custom",
  })
})

test("reject malformed CSV with the offending row or field", () => {
  for (const [csv, reason] of [
    ["", /missing BBL/],
    ["id,comments", /missing BBL/],
    ["BBL,BBL", /column 2: duplicate column BBL/],
    ["BBL,", /column 2: blank column/],
    ["BBL,group:  ", /column 2: blank group/],
    ["BBL,group:A,group:A", /column 3: duplicate column group:A/],
    ["BBL,comments,comments", /column 3: duplicate column comments/],
    ["BBL,comments\n1000000001", /length.*line 2/i],
    ["BBL,comments\n1000000001,a,b", /length.*line 2/i],
    ['BBL,comments\n1000000001,"open', /quote.*line 2/i],
    ['BBL,comments\n1000000001,un"quoted', /quote.*line 2/i],
    ["BBL,comments\nnotes,\nnotes,", /Row 3: duplicate notes/],
    ["BBL,comments\n1000000001,\n1000000001,x", /Row 3: duplicate BBL 1000000001/],
    ["BBL,group:CB4\nnotes,Text\n1010510006,N", /Row 3, group:CB4: expected Y or blank/],
  ]) assert.throws(() => parseScenario(csv), reason)
  for (const key of ["", " 1000000001", "1000000001.0", "123", "１２３４５６７８９０"]) {
    assert.throws(() => parseScenario(`BBL,comments\n${key},x`), /Row 2: expected a ten-digit BBL/)
  }
})

test("reject invalid mutations before saving", () => {
  const scenario = parseScenario("BBL,group:A\n1000000001,Y")
  const row = scenario.lots.get("1000000001")
  row["group:A"] = "yes"
  assert.throws(() => serializeScenario(scenario), /1000000001, group:A/)
  row["group:A"] = ""
  row.score = "10"
  assert.throws(() => serializeScenario(scenario), /unknown column score/)
})

test("protect formula-like cells only in the spreadsheet copy, including headers and notes", () => {
  const scenario = parseScenario('BBL,group:A,comments,=custom\nnotes,@name,,\n1000000001,Y,ok,"a"",=2+2"')
  const row = scenario.lots.get("1000000001")
  for (const text of ["=1+1", "+1+2", "-5+2", "@name", "  =1", "\tfoo", "\nfoo", "\rfoo", "＠x", "＝x", "＋x", "－x"]) {
    row.comments = text
    const download = downloadCsv(scenario)
    assert.ok(download.includes(`"\t'=custom"`))
    assert.ok(download.includes(`"\t'@name"`))
    const copy = parseScenario(download).lots.get("1000000001")
    assert.equal(copy.comments, "\t'" + text)
    assert.equal(copy["\t'=custom"], 'a",=2+2')
    assert.equal(parseScenario(serializeScenario(scenario)).lots.get("1000000001").comments, text)
  }
})

test("ordinary signed numbers and text remain unchanged on download", () => {
  for (const value of ["-123", "+12.5", "-.5", "-3.8E+2", "0", "001", "a=b"]) {
    const scenario = parseScenario(`BBL,score\n1000000001,${value}`)
    assert.equal(downloadCsv(scenario), serializeScenario(scenario))
  }
})

test("CSV header and implicit comments respect the 128-column limit", () => {
  const header = ["BBL", ...Array.from({ length: 127 }, (_, i) => "custom" + i)].join(",")
  const scenario = parseScenario(header)
  assert.equal(scenario.columns.length, 128)
  assert.throws(() => parseScenario(header + ",extra"), /128 columns/)
  scenario.lots.set("1000000001", { comments: "First comment" })
  assert.throws(() => serializeScenario(scenario), /128 columns/)
  assert.throws(() => downloadCsv(scenario), /128 columns/)
  scenario.columns.pop()
  assert.equal(parseScenario(serializeScenario(scenario)).columns.length, 128)
})
