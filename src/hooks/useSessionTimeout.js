import { useEffect, useRef } from "react"
import Swal from "sweetalert2"
import DOMPurify from "dompurify"
import { useTranslation } from "react-i18next"
import { useUserDataSessionStore } from "../store"
import { isTokenExpired } from "../auth/tokenExpiry"
import { initActivityIfMissing, isIdle, markActivity } from "../auth/sessionActivity"
import { useConfirmationPopup } from "./useConfirmationPopup"

const CHECK_INTERVAL_MS = 30 * 1000
const ACTIVITY_EVENTS = ["pointerdown", "keydown", "touchstart", "scroll"]

// Session popups for logged-in users only.
// Returns openSessionPopup(kind), where kind is "idle" or "expired". The send gate uses it.
export default function useSessionTimeout({ enabled, onContinue, onEnd }) {
  const { t } = useTranslation()
  const { showSessionPopup } = useConfirmationPopup()

  const onContinueRef = useRef(onContinue)
  const onEndRef = useRef(onEnd)
  const tRef = useRef(t)
  const showRef = useRef(showSessionPopup)
  const activeKindRef = useRef(null)
  const popupSeqRef = useRef(0)
  const openRef = useRef(null)
  // The popstate listener that blocks the back button while a session popup is open.
  const backGuardRef = useRef(null)

  onContinueRef.current = onContinue
  onEndRef.current = onEnd
  tRef.current = t
  showRef.current = showSessionPopup

  useEffect(() => {
    if (!enabled) return
    initActivityIfMissing()
    let disposed = false

    // Removes the back-button guard, if one is active.
    const releaseBackGuard = () => {
      if (backGuardRef.current) {
        window.removeEventListener("popstate", backGuardRef.current)
        backGuardRef.current = null
      }
    }

    // Closes the popup this hook opened. Bumping the sequence makes its answer callbacks no-ops.
    const closeActive = () => {
      popupSeqRef.current += 1
      activeKindRef.current = null
      releaseBackGuard()
      if (Swal.isVisible()) Swal.close()
    }

    const open = kind => {
      if (disposed) return
      if (activeKindRef.current === kind) return
      if (activeKindRef.current === "expired") return
      if (activeKindRef.current) closeActive()
      // Another Swal popup is on screen. The next check tries again.
      if (Swal.isVisible()) return

      const seq = ++popupSeqRef.current
      activeKindRef.current = kind

      // Answers from a popup that is no longer current are ignored.
      const settle = fn => () => {
        if (seq !== popupSeqRef.current) return
        activeKindRef.current = null
        releaseBackGuard()
        fn()
      }

      const html =
        kind === "expired"
          ? DOMPurify.sanitize(tRef.current("sessionTimeoutTitle"))
          : DOMPurify.sanitize(tRef.current("popUpChanges"))

      // Back-button guard: while the popup is open, a back press re-adds the entry, so the page does not change.
      window.history.pushState(null, "", window.location.href)
      const onBack = () => {
        if (seq !== popupSeqRef.current) return
        window.history.pushState(null, "", window.location.href)
      }
      backGuardRef.current = onBack
      window.addEventListener("popstate", onBack)

      showRef.current(
        settle(() => {
          markActivity(true)
          onContinueRef.current()
        }),
        settle(() => onEndRef.current()),
        { html, onOtherDismiss: settle(() => {}) }
      )
    }

    const check = () => {
      if (disposed) return
      const token = useUserDataSessionStore.getState().access_token
      if (!token) return
      if (isTokenExpired(token)) return open("expired")
      // The token is valid again, renewed here or in another tab. Close the expired popup and
      // run the continuation, which flushes a held send and does nothing else for a valid token.
      if (activeKindRef.current === "expired") {
        closeActive()
        onContinueRef.current()
        return
      }
      if (isIdle()) return open("idle")
      // Activity in another tab made this tab active again, so the idle popup is no longer needed.
      if (activeKindRef.current === "idle") closeActive()
    }

    // Ignored while a session popup is open, so only Yes or No answers it.
    const onActivity = () => {
      if (activeKindRef.current) return
      markActivity()
    }
    const onVisibility = () => {
      if (!document.hidden) check()
    }

    openRef.current = open
    const interval = setInterval(check, CHECK_INTERVAL_MS)
    ACTIVITY_EVENTS.forEach(e => window.addEventListener(e, onActivity, { passive: true }))
    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("focus", check)
    window.addEventListener("pageshow", check)
    check()

    return () => {
      disposed = true
      clearInterval(interval)
      ACTIVITY_EVENTS.forEach(e => window.removeEventListener(e, onActivity))
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("focus", check)
      window.removeEventListener("pageshow", check)
      openRef.current = null

      // The chat is leaving. Close the session popup this hook opened, so it cannot appear on another page.
      // Only this hook's popup is closed. Other Swal popups are left alone.
      if (activeKindRef.current) closeActive()
    }
  }, [enabled])

  return {
    openSessionPopup: kind => openRef.current?.(kind),
  }
}