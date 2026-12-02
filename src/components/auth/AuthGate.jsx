import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { BiLoader } from "react-icons/bi"
import { getFlowInfoApi } from "../../api/endpoints"
import { URL_PARAMS } from "../../constants/urls"
import { AUTH_EVENT_EXPIRED, GATE_STATUS, LOGIN_CONFIG } from "../../constants/auth"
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

// Clears the account identity in both the local and session stores.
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

// Guest path. Clears the account identity only if an account was present,
// so a guest refresh keeps its profile and session.
function clearAccountForGuest() {
  const local = useUserDataLocalStore.getState()
  const hadAccount = Boolean(local.access_token || local.elevateUserId)
  local.setAccessToken(null)
  if (hadAccount) resetAuthenticatedIdentity()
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
  const [gate, setGate] = useState({ status: GATE_STATUS.LOADING })

  // Fired by the axios interceptor when a stored token is rejected with 401
  useEffect(() => {
    const onExpired = event => {
      if (event.detail?.flow === flow) setReloadKey(key => key + 1)
    }
    window.addEventListener(AUTH_EVENT_EXPIRED, onExpired)
    return () => window.removeEventListener(AUTH_EVENT_EXPIRED, onExpired)
  }, [flow])

  useEffect(() => {
    if (!flow) {
      setGate({ status: GATE_STATUS.READY })
      return
    }

    let cancelled = false
    // Shared-state writes are allowed only while this resolution is still the current one.
    const isCurrent = () => !cancelled
    setGate({ status: GATE_STATUS.LOADING })

    async function resolve() {
      let loginConfig
      try {
        const info = await getFlowInfoApi(flow)
        loginConfig = info?.login_config
      } catch {
        return { status: GATE_STATUS.READY }
      }

      if (!loginConfig || loginConfig === LOGIN_CONFIG.NOT_REQUIRED) {
        if (isCurrent()) clearAccountForGuest()
        return { status: GATE_STATUS.READY }
      }

      const token = getFlowToken(flow)
      if (token) {
        try {
          const profile = await verifyElevateToken(token)
          if (!isCurrent()) return { status: GATE_STATUS.STALE }
          await activateSession({ flow, token, profile })
          return { status: GATE_STATUS.READY }
        } catch (error) {
          if (!isCurrent()) return { status: GATE_STATUS.STALE }
          if (error?.response?.status === 401) clearFlowToken(flow)
        }
      }

      if (!isCurrent()) return { status: GATE_STATUS.STALE }
      clearAccountForGuest()
      if (loginConfig === LOGIN_CONFIG.MANDATORY) return { status: GATE_STATUS.REDIRECT }
      if (hasGuestChoice(flow)) return { status: GATE_STATUS.READY }
      return { status: GATE_STATUS.LOGIN }
    }

    resolve().then(next => {
      if (cancelled || next.status === GATE_STATUS.STALE) return
      if (next.status === GATE_STATUS.REDIRECT) {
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

  if (gate.status === GATE_STATUS.LOADING || gate.status === GATE_STATUS.REDIRECT) {
    return (
      <div className="loader-load-spinner">
        <div className="div67">
          <BiLoader className="loader-rotate-loader loader-icon" />
        </div>
      </div>
    )
  }

  if (gate.status === GATE_STATUS.LOGIN) {
    return (
      <LoginGate
        flow={flow}
        onContinueAsGuest={() => {
          markGuestChoice(flow)
          setGate({ status: GATE_STATUS.READY })
        }}
      />
    )
  }

  return children
}