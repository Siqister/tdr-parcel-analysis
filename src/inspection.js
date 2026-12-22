// NYC DCP and Finance references are in docs/specs/parcel-data.md.
const yesNo = { Y: "Yes", N: "No" }
const descriptions = {
  IrrLotCode: yesNo, SplitZone: yesNo,
  LandUse: {
    "01": "One or two families", "02": "Multifamily walk-up", "03": "Multifamily with elevator",
    "04": "Residential + commercial", "05": "Commercial or offices", "06": "Industry or manufacturing",
    "07": "Transport or utilities", "08": "Institutions or public facilities",
    "09": "Open space or recreation", "10": "Parking", "11": "Vacant land",
  },
  OwnerType: {
    C: "City", M: "City and private", O: "Public authority, state or federal",
    P: "Private", X: "Fully tax-exempt",
  },
}
const buildingFamilies = {
  A: "Single-family", B: "Two-family", C: "Walk-up apartments", D: "Elevator apartments",
  E: "Warehouse", F: "Industrial", G: "Garage", H: "Hotel", I: "Health care", J: "Theater",
  K: "Store", L: "Loft", M: "Religious use", N: "Residential care", O: "Office",
  P: "Assembly or culture", Q: "Outdoor recreation", R: "Condominium", S: "Residential mixed-use",
  T: "Transportation", U: "Utility", V: "Vacant land", W: "Education", Y: "Government", Z: "Other",
}
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 })
const ratio = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 })

function display(field, parcel) {
  const values = [field.key, ...(field.also ?? [])].map(key => parcel[key])
    .filter(value => value != null && String(value).trim())
  if (!values.length) return "—"
  const [value] = values
  const description = field.key === "BldgClass"
    ? buildingFamilies[value[0]] : descriptions[field.key]?.[value]
  if (description) return value + " · " + description
  if (typeof value === "number" && field.key !== "YearBuilt") {
    const format = field.key.endsWith("FAR") ? ratio : number
    if (field.unit === "%") return format.format(value) + "%"
    return format.format(value) + (field.unit ? " " + field.unit : "")
  }
  return values.join(", ")
}

export function buildPanel(sections, parcels) {
  const panel = document.querySelector("#inspection")
  const rows = []
  for (const section of sections) {
    const fields = section.fields.filter(field => !field.hidden)
    if (!fields.length) continue
    const group = document.createElement("details")
    group.open = section.open
    const title = document.createElement("summary")
    title.textContent = section.title
    const list = document.createElement("dl")
    for (const field of fields) {
      const label = document.createElement("dt")
      label.textContent = field.label
      const cell = document.createElement("dd")
      cell.dataset.field = field.key
      list.append(label, cell)
      rows.push({ field, cell })
    }
    group.append(title, list)
    document.querySelector("#sections").append(group)
  }

  return selected => {
    const parcel = selected.size === 1 ? parcels.get(selected.values().next().value) : null
    document.querySelector("#multiple").hidden = selected.size < 2
    document.querySelector("#selected-count").textContent = number.format(selected.size) + " parcels selected"
    document.querySelector("aside").scrollTop = 0
    document.querySelector("#empty").hidden = selected.size !== 0
    panel.hidden = !parcel
    if (!parcel) return
    document.querySelector("#address").textContent = parcel.Address?.trim() || "Address unavailable"
    document.querySelector("#bbl").textContent = parcel.BBL
    for (const { field, cell } of rows) cell.textContent = display(field, parcel)
  }
}
