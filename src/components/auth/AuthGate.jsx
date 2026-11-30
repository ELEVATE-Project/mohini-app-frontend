import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { BiLoader } from "react-icons/bi"
import { getFlowInfoApi } from "../../api/endpoints"
import { URL_PARAMS } from "../../constants/urls"
import {
  useChatDataLocalStore,
  useChatDataSessionStore,
  useSiteDataSessionStore,
  useUserDataLocalStore,
  useUserDataSessionStore,
} from "../../store"
import { clearFlowToken, getFlowToken, hasGuestChoice, markGuestChoice } from "../../auth/flowTokenStore"
import { verifyElevateToken } from "../../auth/verifyElevateToken"
import { activateSession } from "../../auth/activateSession"
import { buildWrapperLoginUrl } from "../../auth/wrapperUrl"
import LoginGate from "./LoginGate"

// Clears the account-specific identity in both the local and session stores.
// ChatContainer reads whichever store matches the current token, so both must be reset.
function resetAuthenticatedIdentity() {
  for (const store of [useUserDataLocalStore, useUserDataSessionStore]) {
    const state = store.getState()
    state.setProfileId(null)
    state.setCompanyName("")
    state.setElevateUserId?.(null)
  }
  for (const store of [useChatDataLocalStore, useChatDataSessionStore]) {
    store.getState().setSessionId(null)
  }
}

// Guest path: no account token, no account identity.
function clearAccountForGuest() {
  useUserDataLocalStore.getState().setAccessToken(null)
  resetAuthenticatedIdentity()
}

// Wraps COMMON_CHAT and decides, per flow, whether chat may render.
// not_required (or flow info unavailable): chat renders as before (guest path).
// Valid token: verify, activate session, render chat.
// mandatory without token: redirect to the wrapper.
// optional without token: show LoginGate (Login or Continue as Guest).
export default function AuthGate({ children }) {
  const [searchParams] = useSearchParams()
  const flow = searchParams.get(URL_PARAMS.FLOW)
  const [reloadKey, setReloadKey] = useState(0)
  const [gate, setGate] = useState({ status: "loading" })

  // Fired by the axios interceptor when a stored token is rejected with 401
  useEffect(() => {
    const onExpired = event => {
      if (event.detail?.flow === flow) setReloadKey(key => key + 1)
    }
    window.addEventListener("mitra:auth-expired", onExpired)
    return () => window.removeEventListener("mitra:auth-expired", onExpired)
  }, [flow])

  useEffect(() => {
    if (!flow) {
      setGate({ status: "ready" })
      return
    }

    let cancelled = false
    // Shared-state writes are allowed only while this resolution is still the current one.
    const isCurrent = () => !cancelled
    setGate({ status: "loading" })

    async function resolve() {
      let loginConfig
      try {
        const info = await getFlowInfoApi(flow)
        loginConfig = info?.login_config
      } catch {
        return { status: "ready" }
      }

      if (!loginConfig || loginConfig === "not_required") {
        if (isCurrent()) clearAccountForGuest()
        return { status: "ready" }
      }

      const token = getFlowToken(flow)
      if (token) {
        try {
          const profile = await verifyElevateToken(token)
          if (!isCurrent()) return { status: "stale" }
          await activateSession({ flow, token, profile })
          return { status: "ready" }
        } catch (error) {
          if (!isCurrent()) return { status: "stale" }
          if (error?.response?.status === 401) clearFlowToken(flow)
        }
      }

      if (!isCurrent()) return { status: "stale" }
      clearAccountForGuest()
      if (loginConfig === "mandatory") return { status: "redirect" }
      if (hasGuestChoice(flow)) return { status: "ready" }
      return { status: "login" }
    }

    resolve().then(next => {
      if (cancelled || next.status === "stale") return
      if (next.status === "redirect") {
        const preferredLanguage = useSiteDataSessionStore.getState().chatLanguage
        window.location.href = buildWrapperLoginUrl({ flow, preferredLanguage })
        return
      }
      setGate(next)
    })

    return () => {
      cancelled = true
    }
  }, [flow, reloadKey])

  if (gate.status === "loading" || gate.status === "redirect") {
    return (
      <div className="loader-load-spinner">
        <div className="div67">
          <BiLoader className="loader-rotate-loader loader-icon" />
        </div>
      </div>
    )
  }

  if (gate.status === "login") {
    return (
      <LoginGate
        flow={flow}
        onContinueAsGuest={() => {
          markGuestChoice(flow)
          setGate({ status: "ready" })
        }}
      />
    )
  }

  return children
}