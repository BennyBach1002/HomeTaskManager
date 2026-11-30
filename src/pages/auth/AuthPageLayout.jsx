import { useTranslation } from "../../i18n.js";
import { TablerIcon } from "../../components/TablerIcon";
import { LanguageSelect, ThemeSelect } from "../../components/PreferenceSelects.jsx";

function AuthPageLayout({ title, description, children, footer }) {
  const { t } = useTranslation();
  return (
    // The page stays locked by index.css; this is the one scroll region, like
    // the main region in AppLayout. min-h-full + my-auto centers short content
    // and still lets tall content scroll without clipping its top.
    <div
      data-app-scroll-region
      className="h-dvh w-full overflow-x-hidden overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch]"
    >
      <div className="flex min-h-full w-full justify-center px-3 py-6 sm:px-6">
        <main className="my-auto w-full max-w-lg">
          {/* Optional. The installed app opens here, and on an iPhone it keeps its own
              settings, apart from Safari's. */}
          <div className="mb-3 flex justify-end gap-2">
            <LanguageSelect className="select-sm w-auto" />
            <ThemeSelect className="select-sm w-auto" />
          </div>
          <section
            className="mb-5 text-center"
            aria-labelledby="login-welcome-title"
          >
            <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <TablerIcon icon="home-2" className="size-7" />
            </div>
            <h1
              id="login-welcome-title"
              className="text-3xl font-bold tracking-tight text-base-content"
            >{t("Welcome home")}</h1>
            <p className="mt-2 text-sm leading-relaxed text-base-content/65">{t("Sign in to manage your home, family, utilities and documents.")}</p>
          </section>

          <section
            className="card border border-base-content/10 bg-base-100 shadow-lg"
            aria-label={title}
          >
            <div className="card-body gap-4 p-5 sm:p-7">
              <div>
                <h2 className="card-title text-xl">{title}</h2>
                <p className="mt-1 text-sm text-base-content/60">{description}</p>
              </div>
              {children}
              {footer && (
                <>
                  <div className="divider my-0" />
                  <div className="text-center text-sm text-base-content/70">
                    {footer}
                  </div>
                </>
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

export { AuthPageLayout };
