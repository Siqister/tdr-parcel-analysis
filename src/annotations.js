export function hostedScenario(features, setScenario) {
  const keys = new Set(features.map(feature => feature.properties.BBL))
  document.querySelector("#scenario-title").textContent = "Soft Sites"
  document.querySelector("header details .menu").replaceWith(
    document.querySelector("#hosted-scenario").content.cloneNode(true))
  const sync = document.querySelector("#sync")
  const download = document.querySelector("#download")
  const summary = document.querySelector("#scenario-count")
  const status = document.querySelector("#scenario-status")
  download.onclick = async () => {
    download.disabled = true
    try {
      const response = await fetch("/api/soft-sites.csv", { cache: "no-store" })
      if (response.status === 401) {
        status.textContent = (await response.json()).error
        return
      }
      if (!response.ok || !response.headers.get("Content-Type")?.startsWith("text/csv")) throw new Error()
      const link = document.createElement("a")
      link.href = URL.createObjectURL(await response.blob())
      link.download = "soft-sites.csv"
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    } catch {
      status.textContent = "Download failed. Try again."
    } finally {
      download.disabled = false
    }
  }

  const create = document.querySelector("#create-group")
  const dialog = document.querySelector("#new-group")
  const form = dialog.querySelector("form")
  const problem = dialog.querySelector("[role=status]")
  const draft = document.querySelector("#draft")
  const add = document.querySelector("#add-to")
  const list = document.querySelector("#memberships")
  const section = document.querySelector("#annotations")
  const tags = document.querySelector("#tags")
  const comment = document.querySelector("#comment")
  const actions = document.querySelector("#comment-actions")
  const message = document.querySelector("#edit-status")
  const failure = document.querySelector("#edit-error")
  const retry = document.querySelector("#retry-membership")
  const createSelected = document.querySelector("#create-selected")
  const bulkTools = document.querySelector("#bulk-tools")
  const singleTools = document.querySelector("#single-tools")
  const bulkActions = document.querySelector("#bulk-actions")
  const bulkStatus = document.querySelector("#bulk-status")
  const bulkError = document.querySelector("#bulk-error")
  const pending = document.querySelector("#pending-group")
  const apply = document.querySelector("#apply-bulk")
  const selectionStatus = document.querySelector("#selection-status")
  const changes = new Map()
  let bulkFailed = false
  let selected = [], stagedGroup = null, fromSelection = false
  let scenario, id = null, saving = false, syncing = false
  const current = () => scenario?.lots[id] ?? {}
  const savedText = () => (current().comments ?? "").replace(/\r\n?/g, "\n")
  const dirty = () => comment.value !== savedText()

  function controls() {
    if (!saving && !syncing) selectionStatus.textContent = ""
    sync.disabled = saving || syncing
    create.disabled = !scenario || saving || syncing
    for (const control of form.elements) control.disabled = saving
    for (const control of document.querySelectorAll("#memberships input, #add-to button, #annotations button")) {
      control.disabled = saving || syncing
    }
    apply.disabled = saving || syncing || (!changes.size && !stagedGroup)
    comment.readOnly = saving
    actions.hidden = !dirty()
  }

  function showError(text = "", retryAction = null) {
    failure.hidden = !text
    failure.querySelector("span").textContent = text
    retry.hidden = !retryAction
    retry.onclick = retryAction
  }

  function clearBulkFailure() {
    if (bulkFailed) bulkStatus.textContent = ""
    bulkFailed = false
    bulkError.textContent = ""
    apply.textContent = "Apply"
  }

  function stageGroup(group) {
    stagedGroup = group
    pending.hidden = !group
    pending.querySelector("span").textContent = group ? "New group · " + group.name : ""
    createSelected.querySelector("span").textContent = group ? "Edit new group" : "Create new group"
    clearBulkFailure()
    controls()
  }

  function resetBulk() {
    changes.clear()
    stageGroup(null)
  }

  function bulkOption(label, input, name, count) {
    const total = selected.length
    const initial = count === 0 ? false : count === total ? true : null
    const badge = document.createElement("span")
    badge.className = "member-count"
    label.append(badge)
    input.setAttribute("aria-label", name)
    function display(state) {
      input.checked = state === true
      input.indeterminate = state === null
      const members = state === null ? count : state ? total : 0
      badge.textContent = members + "/" + total
      input.setAttribute("aria-description", members + " of " + total + " selected parcels")
      label.classList.toggle("changed", state !== initial)
    }
    display(changes.get(name) ?? initial)
    input.onchange = () => {
      // A mixed group cycles through all, none, then its original membership.
      const state = initial === null && changes.get(name) === false ? null : input.checked
      if (state === initial) changes.delete(name)
      else changes.set(name, state)
      display(state)
      clearBulkFailure()
      controls()
    }
  }

  function renderParcel() {
    section.hidden = !id || !scenario
    add.hidden = !selected.length || !scenario
    if (add.hidden) return
    if (id && add.parentElement !== singleTools) singleTools.append(add)
    if (!id && add.parentElement !== bulkTools) bulkTools.prepend(add)
    bulkActions.hidden = !!id
    list.replaceChildren()
    tags.replaceChildren()
    for (const field of scenario.columns) {
      if (!field.startsWith("group:")) continue
      const name = field.slice(6)
      const label = document.createElement("label")
      const input = document.createElement("input")
      input.type = "checkbox"
      input.value = field
      label.append(input, name)
      list.append(label)
      if (!id) {
        const count = selected.reduce((n, key) => n + (scenario.lots[key]?.[field] === "Y" ? 1 : 0), 0)
        bulkOption(label, input, name, count)
        continue
      }
      input.checked = current()[field] === "Y"
      input.onchange = () => membership(name, input.checked)
      if (input.checked) {
        const tag = document.createElement("button")
        tag.textContent = name
        tag.setAttribute("aria-label", "Remove from " + name)
        tag.onclick = () => membership(name, false)
        tags.append(tag)
      }
    }
    if (!tags.childElementCount) tags.textContent = "No groups"
    if (!list.childElementCount) list.textContent = "No groups yet."
  }

  function publish() {
    const ids = Object.keys(scenario.lots)
    const missing = ids.filter(key => !keys.has(key)).length
    const groups = scenario.columns.filter(field => field.startsWith("group:")).length
    setScenario(scenario)
    summary.textContent = [ids.length + " annotated lots", groups + " groups", missing + " unmatched"].join(" · ")
    renderParcel()
  }

  async function refresh() {
    syncing = true
    controls()
    status.textContent = "Syncing…"
    try {
      const response = await fetch("/api/soft-sites", { cache: "no-store" })
      if (response.status === 401) {
        status.textContent = (await response.json()).error
        return
      }
      if (!response.ok) throw new Error()
      const next = await response.json()
      const keepDraft = dirty()
      scenario = next
      if (!keepDraft) comment.value = savedText()
      publish()
      message.textContent = dirty() ? "Unsaved" : ""
      status.textContent = "Synced at " + new Date().toLocaleTimeString()
    } catch {
      status.textContent = scenario ? "Sync failed. Previous data retained. Try again." : "Could not load Soft Sites. Retry Sync."
    } finally {
      syncing = false
      controls()
    }
  }
  sync.onclick = refresh

  // Only patch the submitted fields locally. Other planners' edits arrive on Sync.
  async function save(edit, patch) {
    if (saving || syncing) return false
    const focus = list.contains(document.activeElement) ? document.activeElement.value : null
    const bulk = edit.bbls.length > 1
    const creating = !!edit.create && !bulk
    const progress = bulk ? bulkStatus : creating ? problem : message
    if (!creating) showError()
    saving = true
    controls()
    progress.textContent = "Saving…"
    try {
      const response = await fetch("/api/soft-sites", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(edit),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.saved) throw new Error(result.error || "Save failed.")
    } catch (error) {
      const reason = error.message || "Save failed."
      progress.textContent = creating ? reason : "Not saved"
      if (bulk) {
        bulkFailed = true
        bulkError.textContent = reason
        apply.textContent = "Retry"
        add.open = true
      } else if (!creating) {
        add.open = false
        renderParcel()
        showError(reason, () => save(edit, patch))
      }
      return false
    } finally {
      saving = false
      controls()
    }
    patch()
    publish()
    progress.textContent = creating ? "" : dirty() ? "Unsaved" : "Saved"
    controls()
    if (focus && add.open) {
      const input = [...list.querySelectorAll("input")].find(item => item.value === focus)
      input?.focus({ preventScroll: true })
    }
    return true
  }

  function patchLot(key, values) {
    const row = { ...scenario.lots[key], ...values }
    if (Object.values(row).some(Boolean)) scenario.lots[key] = row
    else delete scenario.lots[key]
  }
  function membership(name, include) {
    return saveGroups(selected, { [name]: include })
  }
  function saveComment() {
    const value = comment.value
    const key = id
    return save({ type: "comment", bbls: [key], comment: value }, () => patchLot(key, { comments: value }))
  }
  comment.oninput = () => {
    showError()
    message.textContent = dirty() ? "Unsaved" : ""
    actions.hidden = !dirty()
  }
  document.querySelector("#save-comment").onclick = saveComment
  document.querySelector("#cancel-comment").onclick = () => {
    comment.value = savedText()
    comment.oninput()
  }

  function openGroup(useSelection) {
    fromSelection = useSelection
    form.reset()
    problem.textContent = ""
    const bulk = useSelection && !id
    form.querySelector("p").textContent = !useSelection ? "Start an empty group in Soft Sites."
      : bulk ? "Apply to add all " + selected.length + " selected parcels to this new group."
      : "Create a group with this parcel as its first member."
    form.querySelector("[type=submit]").textContent = bulk ? "Stage group" : "Create group"
    if (bulk && stagedGroup) {
      form.elements.namedItem("name").value = stagedGroup.name
      form.elements.namedItem("description").value = stagedGroup.description
    }
    dialog.showModal()
  }
  create.onclick = () => openGroup(false)
  createSelected.onclick = () => openGroup(true)

  function saveGroups(bbls, memberships, group) {
    return save({ type: "groups", bbls, memberships, create: group }, () => {
      const values = Object.fromEntries(Object.entries(memberships).map(([name, include]) =>
        ["group:" + name, include ? "Y" : ""]))
      if (group) {
        const field = "group:" + group.name
        scenario.columns.push(field)
        scenario.notes ??= {}
        scenario.notes[field] = group.description
        values[field] = "Y"
      }
      for (const key of bbls) patchLot(key, values)
    })
  }

  pending.querySelector("button").onclick = () => stageGroup(null)
  document.querySelector("#cancel-bulk").onclick = () => {
    clearBulkFailure()
    add.open = false
  }
  add.ontoggle = () => {
    // Keep a failed submission for Retry on these BBLs, even across Sync.
    if (saving || bulkFailed || id || !selected.length) return
    if (add.open) {
      bulkStatus.textContent = ""
      return
    }
    if (!changes.size && !stagedGroup) return
    bulkStatus.textContent = ""
    resetBulk()
    renderParcel()
  }
  apply.onclick = async () => {
    clearBulkFailure()
    apply.textContent = "Saving…"
    if (await saveGroups(selected, Object.fromEntries(changes), stagedGroup ?? undefined)) {
      resetBulk()
      add.open = false
    }
  }
  dialog.oncancel = event => { if (saving) event.preventDefault() }
  form.querySelector('[type="button"]').onclick = () => dialog.close()
  form.onsubmit = async event => {
    event.preventDefault()
    const name = form.elements.namedItem("name").value.trim()
    const description = form.elements.namedItem("description").value.trim()
    const field = "group:" + name
    if (!name || scenario.columns.includes(field)) {
      problem.textContent = "Choose a unique, nonempty group name."
      return
    }
    const group = { name, description }
    if (fromSelection && !id) {
      stageGroup(group)
      dialog.close()
      return
    }
    if (await saveGroups(fromSelection ? selected : [], {}, group)) {
      dialog.close()
      add.open = false
      status.textContent = "Created " + name
    }
  }

  refresh()
  return {
    canLeave(next, proceed) {
      const leavingDraft = id && id !== next && dirty()
      if (saving || (syncing && leavingDraft)) {
        selectionStatus.textContent = saving
          ? "Saving… Select again when the save finishes."
          : "Syncing… Select again when Sync finishes."
        return false
      }
      if (!leavingDraft) return true
      draft.returnValue = "stay"
      draft.onclose = async () => {
        if (draft.returnValue === "discard") comment.value = savedText()
        else if (draft.returnValue !== "save" || !await saveComment()) return
        proceed()
      }
      draft.showModal()
      return false
    },
    select(next, selection) {
      if (id && id === next) return
      selected = [...selection]
      bulkStatus.textContent = ""
      resetBulk()
      id = next
      add.open = false
      showError()
      message.textContent = ""
      comment.value = savedText()
      renderParcel()
      controls()
    },
  }
}
