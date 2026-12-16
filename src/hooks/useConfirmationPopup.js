import { useTranslation } from "react-i18next"
import Swal from "sweetalert2"

// Session popup styled to match the approved design. Only Yes or No closes it.
const SESSION_POPUP = {
  width: 360,
  padding: "1.5rem",
  buttonsStyling: false,
  showCloseButton: false,
  customClass: {
    popup: "!rounded-2xl !bg-white !shadow-xl",
    htmlContainer: "!m-0 !pt-4 !px-0 !text-center !text-base !text-slate-600 !whitespace-pre-line",
    actions: "!mt-6 !m-0 !w-full !gap-3 flex",
    confirmButton: "!h-11 !flex-1 !m-0 !rounded-lg !text-white !font-medium !bg-[#572E91]",
    cancelButton: "!h-11 !flex-1 !m-0 !rounded-lg !border !border-slate-300 !bg-white !text-slate-700 !font-medium",
  },
}

export const useConfirmationPopup = () => {
  const { t } = useTranslation()

  const showGuestPopup = async (yesButtonAction, noButtonAction) => {
    const result = await Swal.fire({
      title: t("guestPopUpChanges"),
      showCancelButton: true,
      confirmButtonText: t("confirmChanges"),
      cancelButtonText: t("denyButton"),
    })

    if (result.isConfirmed && yesButtonAction) {
      yesButtonAction()
    } else if (noButtonAction) {
      noButtonAction()
    }
  }

  // options (all optional):
  //   title  text shown as the title. Default: popUpChanges
  //   html   HTML body instead of a title. Pass sanitised content.
  const showConfirmationPopup = async (yesButtonAction, noButtonAction, options = {}) => {
    const { title, html } = options

    const result = await Swal.fire({
      ...(html ? { html } : { title: title ?? t("popUpChanges") }),
      showCancelButton: true,
      confirmButtonText: t("confirmChanges"),
      cancelButtonText: t("denyButton"),
    })

    if (result.isConfirmed && yesButtonAction) {
      yesButtonAction()
    } else if (result.isConfirmed === false && noButtonAction) {
      noButtonAction()
    }
  }

  // Session popup in the approved design. Not dismissible: only Yes or No answers it.
  // Pass html (sanitised) for the body text.
  const showSessionPopup = async (yesButtonAction, noButtonAction, { html, onOtherDismiss } = {}) => {
    const result = await Swal.fire({
      ...SESSION_POPUP,
      html,
      showCancelButton: true,
      confirmButtonText: t("confirmChanges"),
      cancelButtonText: t("denyButton"),
      allowOutsideClick: false,
      allowEscapeKey: false,
    })

    if (result.isConfirmed) {
      yesButtonAction?.()
    } else if (result.dismiss === Swal.DismissReason.cancel) {
      noButtonAction?.()
    } else {
      // Replaced by another popup, or closed some other way: release the hook's state only.
      onOtherDismiss?.()
    }
  }

  const commonsNetworkReconnectionPopup = async (yesButtonAction, noButtonAction) => {
    const result = await Swal.fire({
      title: t("popUpChanges"),
      showCancelButton: true,
      confirmButtonText: t("confirmChanges"),
      cancelButtonText: t("denyButton"),
      buttonsStyling: true,
      customClass: {
        confirmButton: "bg-[var(--primary-color)]",
        cancelButton: "bg-white text-[var(--primary-color)] shadow-[0_2px_6px_#0003]"
      }
    })

    if (result.isConfirmed && yesButtonAction) {
      yesButtonAction()
    } else if (result.isConfirmed === false && noButtonAction) {
      noButtonAction()
    }
  }

  return {
    showGuestPopup,
    showConfirmationPopup,
    showSessionPopup,
    commonsNetworkReconnectionPopup
  }

}