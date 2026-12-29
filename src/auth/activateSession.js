import { LANGUAGE_ENUMS } from "../pages/ShikshalokamVoiceChat/enum"
import { clearFromStorage } from "../services/storage_service"
import { setLanguage } from "../i18n"
import { useSiteDataSessionStore, useUserDataSessionStore, useChatDataSessionStore } from "../store"
import { decodeJwtPayload } from "./flowTokenStore"
import { markActivity } from "./sessionActivity"

// Makes the verified Elevate login the one this tab uses for this flow.
// A tab keeps its profile and conversation only for the same account on the same flow.
// The token itself is already saved in localStorage by saveFlowToken, shared by all tabs.
// sessionId: an existing conversation handed over by another app (Saathi). When given, the tab
// uses it instead of generating a new one. Without it, behaviour is unchanged.
export function activateSession({ flow, token, profile, language, fresh = false, sessionId = null }) {
  const selectedLanguage = useSiteDataSessionStore.getState().chatLanguage
  const chatLanguage = language || selectedLanguage || LANGUAGE_ENUMS.ENGLISH

  // Read the previous identity before clearFromStorage() resets the stores.
  const chatBefore = useChatDataSessionStore.getState()
  const previousAccountId = useUserDataSessionStore.getState().elevateUserId || null

  // The account id comes from the token, the verified source. The profile response may not carry an id.
  const tokenAccountId = decodeJwtPayload(token)?.data?.id
  const accountId = tokenAccountId != null ? String(tokenAccountId) : null

  const hasTabSession = Boolean(chatBefore.sessionId) && chatBefore.flow === flow
  const accountChanged = previousAccountId !== accountId

  // A handed-over session that differs from the tab's current one is a different conversation.
  const handoffChangesSession = Boolean(sessionId) && sessionId !== chatBefore.sessionId

  // New session on fresh login, a different flow, no tab session, a different account,
  // or a different handed-over conversation.
  const needsNewSession = fresh || !hasTabSession || accountChanged || handoffChangesSession
  if (needsNewSession) {
    clearFromStorage()
    // A new session starts with a fresh idle clock. The clock is shared by all tabs, so an old value
    // from an earlier visit would open the inactivity popup as soon as the chat loads.
    markActivity(true)
  }

  const user = useUserDataSessionStore.getState()
  user.setAccessToken(token)
  if (needsNewSession) user.setProfileId(null)
  user.setElevateUserId(accountId)
  user.setFirstName(profile?.name || "")
  user.setCompanyName(profile?.organizations?.[0]?.code || "")
  user.setState(profile?.state?.label || "")
  user.setAcceptedTnC(true)

  const chat = useChatDataSessionStore.getState()
  chat.setFlow(flow)
  // Set after clearFromStorage, so ChatContainer finds a session and does not generate a new one.
  // isOldChatOpen stays at its default (true), so the conversation's history is loaded from the DB.
  if (sessionId) {
    chat.setSessionId(sessionId)
    chat.setHandoffSessionId(sessionId)
  }
  chat.setIsNewChatOpen(true)

  // Needed so LanguageGuard lets the chat route render.
  const site = useSiteDataSessionStore.getState()
  site.setChatLanguage(chatLanguage)
  site.setHasSelectedLanguage(true)
  setLanguage(chatLanguage)
}