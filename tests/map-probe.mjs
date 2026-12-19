export async function observeMap(page) {
  // Observe MapLibre in this page only. Keep performance probes out of the app.
  await page.route("**/map.js", async route => {
    const response = await route.fetch()
    const body = (await response.text()).replace("map = new maplibregl.Map", "map = window.mapProbe = new maplibregl.Map")
    if (!body.includes("window.mapProbe")) throw new Error("Map constructor was not found")
    await route.fulfill({ response, body })
  })
}
