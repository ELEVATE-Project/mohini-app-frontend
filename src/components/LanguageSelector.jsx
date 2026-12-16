import { useTranslation } from "react-i18next"
import { setLanguage } from "i18n"
import { languageList } from "../pages/ShikshalokamVoiceChat/enum"
import FormData from "./Form/FormData"
import { useSiteDataSessionStore } from "store"

const DEFAULT_SELECT_CLASS = "bg-white text-slate-600 rounded-3xl p-3 mt-0 outline outline-slate-300 outline-1 outline-offset min-w-max"

const LanguageSelector = ({
  // userLanguage,
  // onLanguageChange,
  className = "",
  isVisible = true,
  // fluid: plain select that fills its container and never overflows (used in the sidebar)
  fluid = false,
  // unique id per instance, so two selectors on one page don't share an id
  id = "languageSelector",
  // disabled: locks the selector once the conversation has started (native disabled, so keyboard and pointer are blocked)
  disabled = false,
}) => {
  const { t } = useTranslation()
  const chatLanguage = useSiteDataSessionStore(state => state.chatLanguage)
  const setChatLanguage = useSiteDataSessionStore(state => state.setChatLanguage)

  function handleChangeLanguage(lang) {
    // Second guard: ignore changes if the select was disabled
    if (disabled) return
    console.log("[language] changed to", lang)
    setChatLanguage(lang)
    setLanguage(lang)
  }

  if (!isVisible) return null

  if (fluid) {
    return (
      // relative z-10: sits above any overlay so clicks reach the select
      <div className={`relative z-10 w-full min-w-0 max-w-full overflow-hidden ${className}`}>
        <select
          id={id}
          name="language"
          aria-label={t("languageQuestion")}
          value={chatLanguage}
          disabled={disabled}
          onChange={e => handleChangeLanguage(e.target.value)}
          // appearance-none hides the native arrow so the larger chevron below is the only arrow shown
         className={`block w-full min-w-0 max-w-full appearance-none truncate rounded-3xl border border-slate-300 bg-white py-3 pl-4 pr-12 text-base text-slate-800 outline-none focus:ring-2 focus:ring-[#transparent] md:rounded-2xl md:border-0 md:bg-[#F0F0F0] ${disabled ? "!bg-gray-200 !text-gray-500 !border-gray-300 cursor-not-allowed opacity-100" : "cursor-pointer"}`}>
            {languageList.map(lang => (
            <option key={lang.value} value={lang.value}>
              {lang.label}
            </option>
          ))}
        </select>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pointer-events-none absolute right-4 top-1/2 h-6 w-6 -translate-y-1/2 text-slate-700"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </div>
    )
  }

  return (
    <div className={`relative z-10 min-w-[100px] max-w-[100px] ${className}`}>
      <FormData layOut={2} labelName="" id={`${id}ID`} selectID={`${id}ID`} selectName="language" selectOptions={languageList} labelDivClass="text-left text-slate-700" selectValue={chatLanguage??""} selectClassName={`${DEFAULT_SELECT_CLASS} ${disabled ? "opacity-50 cursor-not-allowed" : ""}`} selectOnChange={e => handleChangeLanguage(e.target.value)} selectDisabled={disabled} />
    </div>
  )
}

export default LanguageSelector