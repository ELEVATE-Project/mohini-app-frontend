import { useState } from "react"
import { useTranslation } from "react-i18next"
import { FaUserCircle } from "react-icons/fa"
import { FiLogOut, FiMenu, FiPlus, FiX } from "react-icons/fi"
import LanguageSelector from "./LanguageSelector"

export default function LoggedInChatSidebar({ userName, onNewChat, onProfile, onLogout, languageLocked = false }) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)

  const close = () => setIsOpen(false)

  // Locked after the first reply in a chat. Unlocks when New chat starts a fresh session.
  const languageSelector = (
    <LanguageSelector fluid disabled={languageLocked} className="w-full" />
  )

  const confirmLogout = () => {
    setShowLogoutConfirm(false)
    close()
    onLogout()
  }

  // The drawer content. showClose is true only inside the mobile drawer,
  // where the close button sits on the same row as the logo.
  const renderContent = ({ showClose = false } = {}) => (
    <div className="flex flex-1 min-h-0 flex-col justify-between">
      <div className="flex flex-col">
        <div className="flex items-center justify-between p-3" style={{ height: "65.5px", gap: "10px" }}>
          <img src={t("pageLogo")} alt="shikshagraha" className="h-9 w-auto object-contain object-left" />
          {showClose && (
            <button
              type="button"
              onClick={close}
              aria-label={t("closeMenu")}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50"
            >
              <FiX className="text-base" />
            </button>
          )}
        </div>

        <div className="flex flex-col border-t border-slate-200" style={{ padding: "10px 12px", gap: "2px" }}>
          <button
            type="button"
            onClick={() => {
              close()
              onNewChat()
            }}
            className="w-full h-12 rounded-xl text-white font-medium flex items-center justify-start gap-2.5 px-4"
            style={{ backgroundColor: "#572E91" }}
          >
            <FiPlus className="text-xl shrink-0" /> {t("newChat")}
          </button>
        </div>
      </div>

      <div className="flex flex-col w-full min-w-0 bg-white">
        {/* Desktop only. On mobile the selector lives in the top bar. */}
        <div className="hidden md:flex sidebar-lang-wrapper w-full min-w-0 items-center justify-between px-4 pt-5 pb-3" style={{ height: "94px" }}>
          {languageSelector}
        </div>
        <div className="flex h-[68px] md:h-[88px] w-full min-w-0 items-center justify-between gap-2 border-t border-slate-200 px-4 py-2.5 md:py-5">
          <button type="button" onClick={onProfile} className="flex items-center gap-2.5 min-w-0">
            <FaUserCircle className="text-2xl md:text-[28px] text-slate-900 shrink-0" />
            <span className="truncate text-sm font-medium text-slate-800">{userName || "User"}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowLogoutConfirm(true)}
            className="h-10 md:h-11 px-4 rounded-xl text-white text-sm font-medium flex items-center gap-1.5 shrink-0"
            style={{ backgroundColor: "#572E91" }}
          >
            <FiLogOut className="text-base shrink-0" /> {t("logout")}
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <>
      {/* Web: always visible, takes space in the layout */}
      <aside className="hidden md:flex w-[260px] shrink-0 sticky top-0 h-screen flex-col overflow-x-hidden bg-white border-r border-slate-200">
        {renderContent()}
      </aside>

      {/* Mobile: white top bar with the menu button (left) and language selector (right) */}
      <header className="md:hidden fixed top-0 inset-x-0 z-30 flex items-center justify-between px-4 bg-white border-b border-slate-100 shadow-sm" style={{ height: "72px" }}>
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex items-center justify-center border border-slate-200 bg-white text-slate-800 shadow-md shrink-0"
          style={{ width: "50px", height: "50px", borderRadius: "30px", padding: "10px 11px" }}
          aria-label={t("openMenu")}
        >
          <FiMenu className="text-xl" />
        </button>
        <div className="flex items-center" style={{ gap: "10px" }}>
          <div className="mobile-lang-wrapper" style={{ width: "161px", height: "50px" }}>
            {languageSelector}
          </div>
          <button
            type="button"
            onClick={onNewChat}
            aria-label={t("newChat")}
            className="flex shrink-0 items-center justify-center border border-slate-300 bg-white text-slate-900"
            style={{ width: "50px", height: "50px", borderRadius: "30px", padding: "10px 11px" }}
          >
            <FiPlus className="text-2xl" />
          </button>
        </div>
      </header>

      {isOpen && (
        // z-[60]: above the docked chat input (z-index 50) so the drawer's bottom buttons stay visible
        <div className="md:hidden fixed inset-0 z-[60] flex">
          <aside
            className="h-full overflow-hidden bg-white rounded-r-3xl shadow-2xl flex flex-col shrink-0"
            style={{ width: "288px", maxWidth: "85vw", borderTopRightRadius: "24px", borderBottomRightRadius: "24px" }}
          >
            {renderContent({ showClose: true })}
          </aside>
          <div className="flex-1 bg-black/40" onClick={close} />
        </div>
      )}

      {/* Logout confirmation. Rendered once, above the mobile drawer (z-[70]). */}
      {showLogoutConfirm && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 px-4"
          onClick={() => setShowLogoutConfirm(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-confirm-message"
            className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(false)}
              aria-label={t("closeDialog")}
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
            >
              <FiX className="text-xl" />
            </button>

            <p id="logout-confirm-message" className="pt-4 pr-6 text-base text-slate-600">
              {t("logoutConfirmMessage")}
            </p>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="h-11 flex-1 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={confirmLogout}
                className="h-11 flex-1 rounded-lg text-white font-medium"
                style={{ backgroundColor: "#572E91" }}
              >
                {t("logout")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}