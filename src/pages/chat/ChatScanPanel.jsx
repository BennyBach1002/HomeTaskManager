import { getLocale, useTranslation } from "../../i18n.js";
import { Alert } from "../../components/Alert";
import { DocumentPhotoPicker } from "../../components/form/DocumentPhotoPicker.jsx";
import { TablerIcon } from "../../components/TablerIcon";

export function PhotoStrip({ photos }) {
  const { t } = useTranslation();
  return (
    <div className="flex gap-2 overflow-x-auto" aria-label={t("Selected images")}>
      {photos.map(({ url }, index) => (
        <img
          key={url}
          className="size-16 shrink-0 rounded-lg object-cover"
          src={url}
          alt={t("Selected image {{number}}", {
            number: (index + 1).toLocaleString(getLocale()),
          })}
        />
      ))}
    </div>
  );
}

// Sits above the message box while a photo is picked and sent.
export function ChatScanPanel({ scan }) {
  const { t } = useTranslation();
  const preview = scan.step === "preview";
  return (
    <section className="card bg-base-100 shadow-sm">
      <div className="card-body gap-3 p-3">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-sm font-medium">{t("scan.chat.title")}</h2>
          <button
            type="button"
            className="btn btn-soft btn-circle btn-xs"
            aria-label={t("Cancel")}
            onClick={scan.cancel}
          >
            <TablerIcon icon="x" className="size-4" />
          </button>
        </div>

        {preview ? (
          <>
            <PhotoStrip photos={scan.photos} />
            <p className="text-xs text-base-content/60">{t("scan.warning")}</p>
          </>
        ) : (
          <DocumentPhotoPicker onFiles={scan.pick} />
        )}

        {scan.error && <Alert type="error" showIcon message={scan.error} />}

        {preview && (
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-soft btn-sm" onClick={scan.open}>
              {t("scan.chat.change")}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              // After a failed scan the photo message is already in the conversation.
              onClick={() => scan.send({ retry: Boolean(scan.error) })}
            >
              <TablerIcon icon="send" className="size-4" />
              {scan.error ? t("chat.retry") : t("chat.send")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
