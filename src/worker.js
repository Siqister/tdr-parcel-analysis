import { requireLogin } from "./login.js"
import { MAX_COLUMNS, parseScenario, serializeScenario, downloadCsv } from "./scenario.js"

const current = "soft-sites.csv"
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" }
const json = (body, status = 200) => Response.json(body, { status, headers })
const error = (message, status) => json({ error: message }, status)

class Invalid extends Error {}
function requireValid(ok, message = "Invalid edit.") {
  if (!ok) throw new Invalid(message)
}

function text(value, length) {
  requireValid(typeof value === "string" && value.length <= length && value.isWellFormed() && !value.includes("\0"))
  return value
}

// A batch sets explicit values. Never toggle relative to a stale browser copy.
function apply(scenario, edit, keys) {
  const { columns, lots } = scenario
  requireValid(edit && typeof edit === "object")
  const { type, bbls } = edit
  requireValid(Array.isArray(bbls) && bbls.length <= keys.size && bbls.every(id => keys.has(id))
    && new Set(bbls).size === bbls.length, "Choose valid, distinct parcel BBLs.")
  let changes
  if (type === "comment") {
    requireValid(bbls.length === 1)
    const comment = text(edit.comment, 8000)
    requireValid(!comment || columns.includes("comments") || columns.length < MAX_COLUMNS,
      "Cannot add comments at the column limit.")
    changes = [["comments", comment]]
  } else {
    requireValid(type === "groups")
    const memberships = edit.memberships ?? {}
    requireValid(typeof memberships === "object" && !Array.isArray(memberships))
    changes = Object.entries(memberships).map(([name, member]) => {
      requireValid(columns.includes("group:" + name) && typeof member === "boolean", "Unknown group or invalid membership.")
      return ["group:" + name, member ? "Y" : ""]
    })
    requireValid(!changes.length || bbls.length)
    if (edit.create !== undefined) {
      const name = text(edit.create?.name, 100).trim()
      const field = "group:" + name
      requireValid(name && !columns.includes(field), "Choose a unique, nonempty group name.")
      requireValid(columns.length < MAX_COLUMNS, "Too many columns.")
      columns.push(field)
      const description = text(edit.create.description ?? "", 1000)
      if (description) {
        scenario.notes ??= Object.create(null)
        scenario.notes[field] = description
      }
      changes.push([field, "Y"])
    }
    requireValid(changes.length)
  }
  for (const id of bbls) {
    const row = lots.get(id) ?? Object.create(null)
    for (const [field, value] of changes) row[field] = value
    lots.set(id, row)
  }
}

async function persist(bucket, edit, keys) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const previous = await bucket.get(current)
    if (!previous) return error("Soft Sites has not been initialized.", 503)
    const original = await previous.text()
    const scenario = parseScenario(original)
    apply(scenario, edit, keys)
    const csv = serializeScenario(scenario)
    if (new TextEncoder().encode(csv).length > 1048576) return error("Scenario exceeds 1 MiB.", 413)
    if (csv === original) return json({ saved: true })
    // A failed comparison can leave an extra recovery copy, never a missing one.
    await bucket.put("recovery/" + new Date().toISOString() + "-" + crypto.randomUUID() + ".csv", original)
    try {
      const saved = await bucket.put(current, csv, { onlyIf: { etagMatches: previous.etag } })
      if (saved) return json({ saved: true })
    } catch (cause) {
      if (!/429|TooManyRequests|rate limit/i.test(cause.message)) throw cause
    }
    await new Promise(resolve => setTimeout(resolve, 1050 + Math.random() * 500))
  }
  return error("Another edit was saving. Try again.", 409)
}

async function handle(request, env, keys) {
  const denied = await requireLogin(request, env)
  if (denied) return denied
  const path = new URL(request.url).pathname
  if (!path.startsWith("/api/")) {
    if (!["GET", "HEAD"].includes(request.method)) return error("Not found.", 404)
    const asset = await env.ASSETS.fetch(request)
    const response = new Response(asset.body, asset)
    response.headers.set("Cache-Control", "no-store")
    return response
  }
  const download = path === "/api/soft-sites.csv"
  if (!download && path !== "/api/soft-sites") return error("Not found.", 404)
  const writing = request.method === "POST" && !download
  if (!writing && request.method !== "GET") return error("Unsupported method.", 405)
  const limiter = writing ? env.WRITES : env.READS
  if (!(await limiter.limit({ key: request.headers.get("CF-Connecting-IP") || "local" })).success) {
    return error("Too many requests. Try again in a minute.", 429)
  }
  if (writing) {
    const origin = request.headers.get("Origin")
    if (origin && origin !== new URL(request.url).origin) return error("Wrong origin.", 403)
    if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json") return error("Expected JSON.", 415)
    const length = request.headers.get("Content-Length")
    if (!length || Number(length) > 262144) return error("Send at most 256 KiB with a content length.", 413)
    let edit
    try { edit = await request.json() } catch { return error("Invalid JSON.", 400) }
    return persist(env.SCENARIOS, edit, keys)
  }
  const object = await env.SCENARIOS.get(current)
  if (!object) return error("Soft Sites has not been initialized.", 503)
  const scenario = parseScenario(await object.text())
  if (download) return new Response(downloadCsv(scenario), { headers: {
    ...headers, "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="soft-sites.csv"',
  } })
  return json({ columns: scenario.columns, notes: scenario.notes, lots: Object.fromEntries(scenario.lots) })
}

export function worker(keys) {
  return { async fetch(request, env) {
    try { return await handle(request, env, keys) }
    catch (cause) {
      if (cause instanceof Invalid) return error(cause.message, 400)
      console.error(cause.message)
      return error("Scenario storage unavailable. Try again.", 503)
    }
  } }
}
