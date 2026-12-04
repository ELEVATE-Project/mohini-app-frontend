import { useEffect, useState } from "react"
import { useParams, useSearchParams } from "react-router-dom"
import { useChatDataSessionStore, useSiteDataSessionStore, useUserDataSessionStore } from "store"
import { getTemplateDetails } from "../../utils/shareMedia"
import TemplateFrame from "./TemplateFrame"
import ThankYouLoader from "./ThankYouLoader"
import { LOADER_KEYS } from "../ai-creation/constants/common"
import { LANGUAGE_ENUMS } from "../ShikshalokamVoiceChat/enum"
import { useTranslation } from "react-i18next"

export default function ThankYouPage() {
  const { templateId } = useParams()
  const [params] = useSearchParams()
  // The submitted language comes from the URL. It drives the template and the fallback message.
  const language = (params.get("language") || "en").toLowerCase()
  const flow = params.get("flow") || ""
  const [state, setState] = useState({ status: "loading", html: "" })
  const [fallbackT, setFallbackT] = useState(null)
  const { t, i18n } = useTranslation()

  // The flow is finished. Clear this tab's chat and identity, and reset the stored language
  // to English so the home page opens in English. The global i18n language is not changed here,
  // so this page keeps the submitted language.
  useEffect(() => {
    useChatDataSessionStore.setState(useChatDataSessionStore.getInitialState(), true)
    useUserDataSessionStore.setState(useUserDataSessionStore.getInitialState(), true)
    useSiteDataSessionStore.getState().setChatLanguage(LANGUAGE_ENUMS.ENGLISH)
    useSiteDataSessionStore.getState().setHasSelectedLanguage(false)
  }, [])

  useEffect(() => {
    let cancelled = false

    getTemplateDetails(templateId, language)
      .then(data => {
        if (cancelled) return
        setState(data?.html ? { status: "ok", html: data.html } : { status: "fallback", html: "" })
      })
      .catch(() => {
        if (!cancelled) setState({ status: "fallback", html: "" })
      })

    return () => {
      cancelled = true
    }
  }, [templateId, language])

  // Translate the fallback message in the submitted language, without changing the global language.
  // Load the language's resources first, so the message is not shown as a raw key.
  useEffect(() => {
    if (state.status !== "fallback") return
    let cancelled = false

    const loadFallbackT = async () => {
      try {
        if (!i18n.hasResourceBundle(language, "translation")) {
          await i18n.loadLanguages(language)
        }
      } catch {
        // If loading fails, getFixedT falls back to the default text below
      }
      if (!cancelled) setFallbackT(() => i18n.getFixedT(language))
    }

    loadFallbackT()
    return () => {
      cancelled = true
    }
  }, [state.status, language, i18n])

  if (state.status === LOADER_KEYS.LOADING) return <ThankYouLoader />
  if (state.status === LOADER_KEYS.FALLBACK) {
    const tl = fallbackT || t
    return <p>{tl("SuccessfullySubmittedMessage")}</p>
  }

  return <TemplateFrame html={state.html} flow={flow} />
}