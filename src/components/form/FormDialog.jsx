import { useTranslation } from "../../i18n.js";
import { useEffect, useId, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import TablerIcon from "../TablerIcon.jsx";

function FormDialog({ title, onClose, children, className = "" }) {
  const { t } = useTranslation();
  const titleId = useId();

  useLayoutEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    const appScrollRegion = document.querySelector("[data-app-scroll-region]");
    const scrollY = window.scrollY;
    const lockedElements = [root, body, appScrollRegion].filter(Boolean);
    const originalStyles = lockedElements.map((element) => ({
      element,
      overflow: element.style.overflow,
      overflowY: element.style.overflowY,
      position: element.style.position,
      top: element.style.top,
      left: element.style.left,
      right: element.style.right,
      width: element.style.width,
      touchAction: element.style.touchAction,
    }));

    root.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    if (appScrollRegion) {
      appScrollRegion.style.overflow = "hidden";
      appScrollRegion.style.overflowY = "hidden";
      appScrollRegion.style.touchAction = "none";
    }

    return () => {
      originalStyles.forEach(
        ({
          element,
          overflow,
          overflowY,
          position,
          top,
          left,
          right,
          width,
          touchAction,
        }) => {
          element.style.overflow = overflow;
          element.style.overflowY = overflowY;
          element.style.position = position;
          element.style.top = top;
          element.style.left = left;
          element.style.right = right;
          element.style.width = width;
          element.style.touchAction = touchAction;
        },
      );
      window.scrollTo(0, scrollY);
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[100] grid min-h-0 place-items-center overflow-hidden overscroll-none bg-black/45 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <section
        className={`flex max-h-[calc(100dvh-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-1.5rem)] w-full max-w-lg touch-pan-y flex-col overflow-hidden rounded-2xl bg-base-100 shadow-2xl ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-4 border-b border-base-content/10 bg-base-100 px-4 py-3">
          <h2 id={titleId} className="text-lg font-semibold text-base-content">
            {title}
          </h2>
          <button
            className="btn btn-circle btn-ghost btn-sm shrink-0"
            type="button"
            aria-label={t("Close form")}
            onClick={onClose}
          >
            <TablerIcon icon="x" className="size-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain p-3 [-webkit-overflow-scrolling:touch] sm:p-4">
          {children}
        </div>
      </section>
    </div>,
    document.body,
  );
}

export default FormDialog;
