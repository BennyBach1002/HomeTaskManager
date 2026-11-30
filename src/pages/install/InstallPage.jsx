import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Alert } from "../../components/Alert.jsx";
import { TablerIcon } from "../../components/TablerIcon.jsx";
import { useTranslation } from "../../i18n.js";
import { detectInstallContext } from "./installContext.js";
import { promptInstall, useInstallPrompt } from "./installPrompt.js";

// One entry per thing the page can show. action is "copy" (the link and a Copy button)
// or "install" (Chrome's install dialog). Built inside the component so t() runs on
// every language change.
const views = (t) => ({
  inApp: {
    icon: "external-link",
    title: t("Open this page in your browser"),
    description: t(
      "Apps like Zalo and Facebook open links in their own browser, which cannot add the app to your phone. Copy the link, then open it in Safari on an iPhone or Chrome on Android.",
    ),
    action: "copy",
    hint: t("Some apps also have Open in browser in their menu."),
  },
  ios: {
    icon: "device-mobile",
    title: t("Add the app to your iPhone or iPad"),
    steps: [
      { icon: "share-2", text: t("Tap the Share button.") },
      { icon: "square-plus", text: t("Scroll down and tap Add to Home Screen.") },
      { icon: "check", text: t("Tap Add.") },
    ],
    hint: t("No Add to Home Screen option? Open this page in Safari and try again."),
  },
  android: {
    icon: "device-mobile",
    title: t("Add the app to your Android phone"),
    steps: [
      { icon: "dots-vertical", text: t("Tap the browser menu (three dots).") },
      { icon: "square-plus", text: t("Tap Install app or Add to Home screen.") },
      { icon: "check", text: t("Tap Install or Add.") },
    ],
    hint: t("No such option? Open this page in Chrome and try again."),
  },
  androidPrompt: {
    icon: "device-mobile",
    title: t("Add the app to your Android phone"),
    description: t("Tap Install, then confirm."),
    action: "install",
  },
  androidInstalled: {
    icon: "circle-check",
    title: t("The app is installed"),
    description: t("Open it from the new icon on your home screen. You can close this page."),
  },
  other: {
    icon: "device-mobile",
    title: t("Open this link on your phone"),
    description: t("The app is added from a phone. Send this link to your phone and open it there."),
    action: "copy",
  },
});

function currentContext() {
  return detectInstallContext({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    standalone:
      window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true,
  });
}

function InstallPage() {
  const { t } = useTranslation();
  const { prompt, installed } = useInstallPrompt();
  // "idle", "copied" or "failed".
  const [copyState, setCopyState] = useState("idle");
  const context = currentContext();
  const link = window.location.href;

  if (context === "installed") return <Navigate to="/" replace />;

  const viewKey =
    context !== "android"
      ? context
      : installed
        ? "androidInstalled"
        : prompt
          ? "androidPrompt"
          : "android";
  const view = views(t)[viewKey];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopyState("copied");
    } catch {
      // No clipboard on plain http, or the browser refused.
      setCopyState("failed");
    }
  };

  return (
    // The page is locked by index.css, so this is the scroll region, as in AuthPageLayout.
    <div
      data-app-scroll-region
      className="h-dvh w-full overflow-x-hidden overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch]"
    >
      <div className="flex min-h-full w-full justify-center px-3 py-6 sm:px-6">
        <main className="my-auto w-full max-w-lg">
          <div className="mb-5 text-center">
            <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <TablerIcon icon="home-2" className="size-7" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-base-content">
              {t("Add the app to your phone")}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-base-content/65">
              {t("It opens full screen from an icon on your home screen, like any other app.")}
            </p>
          </div>

          <section
            className="card border border-base-content/10 bg-base-100 shadow-lg"
            aria-labelledby="install-title"
          >
            <div className="card-body gap-4 p-5 sm:p-7">
              <div className="flex items-start gap-3">
                <TablerIcon icon={view.icon} className="mt-0.5 size-6 text-primary" />
                <div className="min-w-0">
                  <h2 id="install-title" className="card-title text-xl">
                    {view.title}
                  </h2>
                  {view.description && (
                    <p className="mt-1 text-sm text-base-content/70">{view.description}</p>
                  )}
                </div>
              </div>

              {view.steps && (
                <ol className="flex flex-col gap-3">
                  {view.steps.map((step, index) => (
                    <li key={step.text} className="flex items-center gap-3">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                        {index + 1}
                      </span>
                      <TablerIcon icon={step.icon} className="size-5 text-base-content/70" />
                      <span className="min-w-0 text-base-content">{step.text}</span>
                    </li>
                  ))}
                </ol>
              )}

              {view.action === "install" && (
                <button type="button" className="btn btn-primary" onClick={promptInstall}>
                  <TablerIcon icon="download" className="size-5" />
                  {t("Install")}
                </button>
              )}

              {view.action === "copy" && (
                <div className="flex flex-col gap-2">
                  <p className="select-all break-all rounded-box bg-base-200 p-3 font-mono text-sm text-base-content">
                    {link}
                  </p>
                  <button type="button" className="btn btn-primary" onClick={copy}>
                    <TablerIcon icon={copyState === "copied" ? "check" : "copy"} className="size-5" />
                    {copyState === "copied" ? t("Copied") : t("Copy link")}
                  </button>
                  {copyState === "failed" && (
                    <Alert
                      type="error"
                      message={t("Could not copy the link. Select it and copy it yourself.")}
                    />
                  )}
                </div>
              )}

              {view.hint && <p className="text-sm text-base-content/60">{view.hint}</p>}

              <div className="divider my-0" />
              <Link to="/" className="btn btn-ghost">
                {t("Continue in the browser")}
              </Link>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

export { InstallPage };
