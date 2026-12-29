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
