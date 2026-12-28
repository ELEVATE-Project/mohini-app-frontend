import { SAATHI_REFERENCE } from "../constants/session"

// Sessions started from the Saathi app carry reference_from: "saathi" and
// session_context.return_url (the page in Saathi to send the user back to).

// The URL to return to Saathi, or null when the session did not come from Saathi
// or the URL is unusable. Only http(s) URLs are accepted, so a value such as
// "javascript:..." can never be opened.
export function getSaathiReturnUrl(session) {
  if (String(session?.reference_from || "").toLowerCase() !== SAATHI_REFERENCE) return null

  const raw = session?.session_context?.return_url
  if (typeof raw !== "string" || !raw.trim()) return null

  try {
    const url = new URL(raw.trim())
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null
  } catch {
    return null
  }
}
