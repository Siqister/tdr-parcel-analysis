import assert from "node:assert/strict"

export async function openApp(page, url) {
  const { origin, protocol } = new URL(url)
  await page.goto(String(url))
  if (origin === "http://127.0.0.1:8000") return
  const preview = origin === "http://127.0.0.1:8787"
  assert.ok(preview || protocol === "https:", "Use the HTTPS workshop URL")
  assert.equal(new URL(page.url()).origin, origin)
  const password = preview ? "preview" : process.env.WORKSHOP_PASSWORD
  assert.ok(password, "Set WORKSHOP_PASSWORD for the hosted rehearsal")
  // Playwright can include the fill value in its error log.
  try {
    await page.locator('form[action="/login"] input[type=password]').fill(password)
  } catch {
    throw new Error("Could not fill the workshop login form.")
  }
  await page.getByRole("button", { name: "log in", exact: true }).click()
  await page.locator("html[data-hosted]").waitFor({ state: "attached" })
}
