import { useEffect, useState } from "react"
import { useParams, useSearchParams } from "react-router-dom"
import { useChatDataSessionStore, useSiteDataSessionStore, useUserDataSessionStore } from "store"
import { getTemplateDetails } from "../../utils/shareMedia"
import TemplateFrame from "./TemplateFrame"
import ThankYouLoader from "./ThankYouLoader"
import { LOADER_KEYS } from "../ai-creation/constants/common"
import { LANGUAGE_ENUMS } from "../ShikshalokamVoiceChat/enum"
import { setLanguage } from "../../i18n"
import { useTranslation } from "react-i18next"

export default function ThankYouPage() {
  const { templateId } = useParams()
  const [params] = useSearchParams()
  // The template language comes from the URL, so it is unaffected by the store reset below.
  const language = (params.get("language") || "en").toLowerCase()
  const flow = params.get("flow") || ""
  const [state, setState] = useState({ status: "loading", html: "" })
  const { t } = useTranslation()

  // The flow is finished. Clear this tab's chat and identity, and return the
  // language selection to English so the home page does not open in the submitted language.
  useEffect(() => {
    useChatDataSessionStore.setState(useChatDataSessionStore.getInitialState(), true)
    useUserDataSessionStore.setState(useUserDataSessionStore.getInitialState(), true)
    useSiteDataSessionStore.getState().setChatLanguage(LANGUAGE_ENUMS.ENGLISH)
    useSiteDataSessionStore.getState().setHasSelectedLanguage(false)
    setLanguage(LANGUAGE_ENUMS.ENGLISH)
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

  if (state.status === LOADER_KEYS.LOADING) return <ThankYouLoader />
  if (state.status === LOADER_KEYS.FALLBACK) return <p>{t("SuccessfullySubmittedMessage")}</p>

  return <TemplateFrame html={state.html} flow={flow} />
}