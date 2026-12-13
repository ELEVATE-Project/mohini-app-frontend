import { useTranslation } from "react-i18next"
import { FaArrowLeftLong } from "react-icons/fa6"
import LanguageSelector from "./LanguageSelector"
import useSiteDataSessionStore from "store/slices/siteData/siteDataSession"
import { ILLUSTRATION_URL } from "../constants/auth"


// title, image and onBack are optional. With none passed, output matches the original header.
const Header = ({
  languageButtonSelect,
  isDesktop = false,
  title,
  image,
  onBack,
  mobileImageClassName
}) => {
  const { t } = useTranslation()

  const chatLanguage = useSiteDataSessionStore(state => state.chatLanguage)
  const heading = title ?? t("welcome_heading1")
  const imageSrc = image ?? ILLUSTRATION_URL
  const showLanguage = !!languageButtonSelect && ![null, ""].includes(languageButtonSelect)

  if (isDesktop) {
    return (
      <>
        {/* Fixed-width box so the fluid selector cannot run off the right edge */}
        {showLanguage && (
          <div className="absolute top-6 right-6 hidden w-[12%] sm:block">
            <LanguageSelector  />
          </div>
        )}

        {/* Left panel: logo at the top, title and illustration centred in the remaining space */}
        <div className="px-5 hidden sm:block">
          <div className="flex">
            <img src={t("pageLogo")} className="h-[100px] w-[200px] object-contain aspect-auto align-top object-[center_center] relative ml-0" alt="shikshalokam_logo" />
          </div>
          <div className="mt-[40px]">
            <div className="text-center sm:text-md text-xl mb-2 text-slate-700">
              <b>{heading}</b>
            </div>
            <img src={imageSrc} alt="" width="300" height="300" className="center-img custom-login-image" />
          </div>
        </div>
      </>
    )
  }

  const isSpread = !!onBack || showLanguage

  return (
    <>
      <div className="justify-center w-full flex sm:hidden">
        <div className="w-full">
          <div className={`${isSpread ? "justify-between" : "justify-center"} w-full flex sm:hidden items-center p-2`}>
            {onBack && (
              <button type="button" onClick={onBack} aria-label="Back" className="p-2 shrink-0">
                <FaArrowLeftLong />
              </button>
            )}
            <img src={t("pageLogo")} className={`h-[50px] object-contain ${chatLanguage === "en" ? "w-[140px]" : "w-[100px]"}`} alt="shikshalokam_logo" />
            {showLanguage && (
              <div className="w-[50%] flex justify-end p-2">
                <LanguageSelector fluid/>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="sm:hidden text-center sm:text-sm mb-1 text-md text-slate-700">
        <b>{heading}</b>
      </div>

      <img
        src={imageSrc}
        alt=""
        // className={mobileImageClassName || "block mx-auto my-4 w-[40%] max-w-[260px] h-auto object-contain sm:hidden"}
         width="170" height="100" className="center-img custom-login-image sm:hidden"
      />
    </>
  )
}

export default Header