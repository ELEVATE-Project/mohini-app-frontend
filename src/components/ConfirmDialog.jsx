import { useTranslation } from "react-i18next"
import { FiX } from "react-icons/fi"

// Generic confirmation dialog. Use it for logout or any other action that needs a confirm step.
// Pass translated strings from the caller, e.g. message={t("logoutConfirmMessage")}.
export default function ConfirmDialog({
  open,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}) {
  const { t } = useTranslation()

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 px-4"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-message"
        className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
        onClick={e => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onCancel}
          aria-label={t("closeDialog")}
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
        >
          <FiX className="text-xl" />
        </button>

        <p id="confirm-dialog-message" className="pt-4 pr-6 text-base text-slate-600">
          {message}
        </p>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 flex-1 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-11 flex-1 rounded-lg text-white font-medium"
            style={{ backgroundColor: "#572E91" }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}