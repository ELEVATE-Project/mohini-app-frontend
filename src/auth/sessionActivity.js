const KEY = "mitra_activity"
export const IDLE_LIMIT_MS = 15 * 60 * 1000
// Activity writes are throttled, so a fast typist does not write to localStorage on every key press.
const WRITE_EVERY_MS = 30 * 1000
let lastWrite = 0

function readActivity() {
  try {
    return Number(localStorage.getItem(KEY)) || 0
  } catch {
    return 0
  }
}

// Records user activity. Shared across tabs through localStorage.
export function markActivity(force = false) {
  const now = Date.now()
  if (!force && now - lastWrite < WRITE_EVERY_MS) return
  lastWrite = now
  try {
    localStorage.setItem(KEY, String(now))
  } catch {
    // storage unavailable: activity is not tracked, the idle popup may show earlier
  }
}

// Starts the activity clock for a new login. An existing value is kept, so a reload does not reset idle time.
export function initActivityIfMissing() {
  if (!readActivity()) markActivity(true)
}

export function isIdle(now = Date.now()) {
  return now - readActivity() >= IDLE_LIMIT_MS
}

export function clearActivity() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // nothing to clear
  }
}