// Sessions started from another app (e.g. Saathi) carry reference_from (the app's name) and
// session_context.return_url (the page in that app to send the user back to).

// The URL to return to that app, or null when the session did not come from another app
// or the URL is unusable. Only http(s) URLs are accepted, so a value such as
// "javascript:..." can never be opened.
export function getSaathiReturnUrl(session) {
  if (!String(session?.reference_from ?? "").trim()) return null

  const raw = session?.session_context?.return_url
  if (typeof raw !== "string" || !raw.trim()) return null

  try {
    const url = new URL(raw.trim())
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null
  } catch {
    return null
  }
}

// How many history entries to go back to reach the first one this page visit created.
// The chat adds entries for the same page (to catch the back button), so there can be several.
function stepsToFirstEntry() {
  const nav = window.navigation
  if (nav?.currentEntry && typeof nav.entries === "function") {
    const entries = nav.entries() // only this site's entries, none from before Saathi
    const current = nav.currentEntry.index
    let first = current
    while (first > 0 && entries[first - 1].sameDocument) first -= 1
    return current - first
  }
  // Browsers without the Navigation API: isCustom marks an entry the chat added on top of the first one.
  return window.history.state?.isCustom ? 1 : 0
}

// Opens url in place of the chat in the browser history, so Back on that page does not return to the chat.
export function leaveChatTo(url) {
  const steps = stepsToFirstEntry()
  if (steps === 0) {
    window.location.replace(url)
    return
  }

  let done = false
  const leave = () => {
    if (done) return
    done = true
    window.removeEventListener("popstate", leave)
    window.location.replace(url)
  }
  window.addEventListener("popstate", leave)
  // Still leave if the browser does not report the history move.
  setTimeout(leave, 1000)
  window.history.go(-steps)
}
