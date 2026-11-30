const DEVICE_KEY = "mitra_unique_device_id"
const EMAIL_DOMAIN = "@shikshalokam.org"

function createId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID()
  const bytes = new Uint8Array(16)
  window.crypto.getRandomValues(bytes)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map(b => b.toString(16).padStart(2, "0")).join("")
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

// Raw random id, one per browser. Created once and never changed by login or logout.
// Older builds may have stored it with the email domain attached, so strip that.
export function getDeviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (id) id = id.replace(/@.*$/, "")
    if (!id) {
      id = createId()
      localStorage.setItem(DEVICE_KEY, id)
    }
    return id
  } catch (error) {
    console.error("Device id unavailable:", error)
    return null
  }
}

// Profile.email on the backend. Dashes removed, matching existing profile rows.
export function getDeviceEmail() {
  const id = getDeviceId()
  return id ? `${id.replaceAll("-", "")}${EMAIL_DOMAIN}` : null
}