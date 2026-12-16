const KEY = "mitra_activity"
export const IDLE_LIMIT_MS = 15 * 60 * 1000
// Activity writes are throttled, so a fast typist does not write to localStorage on every key press.
const WRITE_EVERY_MS = 30 * 1000

// This tab's latest activity. Used when shared storage cannot be read or written.
let memoryActivity = 0
let lastWrite = 0

function readStoredActivity() {
  try {
    return Number(localStorage.getItem(KEY)) || 0
  } catch {
    return 0
  }
}

// The newer of the shared value and this tab's value. A failed storage write never discards this tab's activity.
function readActivity() {
  return Math.max(readStoredActivity(), memoryActivity)
}

// Records user activity. Shared across tabs through localStorage, and always kept in this tab's memory.
export function markActivity(force = false) {
  const now = Date.now()
  memoryActivity = now
  if (!force && now - lastWrite < WRITE_EVERY_MS) return
  lastWrite = now
  try {
    localStorage.setItem(KEY, String(now))
  } catch {
    // Storage unavailable: this tab keeps its own timestamp in memory.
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
  memoryActivity = 0
  lastWrite = 0
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing to clear: storage is unavailable.
  }
}