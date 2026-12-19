import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AppLayout } from "../../components/AppLayout.jsx";
import { TablerIcon } from "../../components/TablerIcon.jsx";
import { useTranslation } from "../../i18n.js";

// Browsers cannot play the cameras' RTSP video and no device at home can convert
// it, so live view happens in Hikvision's own app.
const STORES = [
  { key: "cctv.ios", url: "https://apps.apple.com/app/id1087803190" },
  { key: "cctv.android", url: "https://play.google.com/store/apps/details?id=com.connect.enduser" },
];

// go2rtc on the dev PC. shortcut: a real setup needs an HTTPS address and access control.
const GO2RTC = "http://localhost:1984";
// Recorder channels 1 to 10. go2rtc.yaml names the sub-stream cam<N> and the main stream main<N>.
const CAMERAS = Array.from({ length: 10 }, (_, i) => i + 1);
// Every camera is shown, in one scrolling column or in two columns.
const LAYOUTS = [
  { cols: 1, icon: "list", labelKey: "cctv.list" },
  { cols: 2, icon: "layout-grid", labelKey: "cctv.twoColumns" },
];
const COLS_CLASS = { 1: "grid-cols-1", 2: "grid-cols-2" };
const channelNo = (n) => String(n).padStart(2, "0");
const player = (stream) => `${GO2RTC}/stream.html?src=${stream}&mode=mse`;

function LiveDot() {
  return <span className="size-2 rounded-full bg-error" aria-hidden="true" />;
}

// The video loads only while the tile is on screen, so scrolled-away cameras stop streaming.
function Tile({ n, label, onOpen }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if (!entry.isIntersecting) setLoaded(false);
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="relative aspect-video overflow-hidden rounded-xl bg-black">
      {!loaded && <div className="skeleton skeleton-animated absolute inset-0 rounded-none" />}
      {visible && (
        <iframe
          title={label}
          src={player(`cam${n}`)}
          className="size-full"
          onLoad={() => setLoaded(true)}
        />
      )}
      {/* The player inside the iframe would swallow taps, so a button sits on top. */}
      <button
        type="button"
        className="absolute inset-0 cursor-pointer"
        aria-label={t("cctv.open", { camera: label })}
        onClick={() => onOpen(n)}
      />
      <span className="pointer-events-none absolute bottom-2 left-3 text-lg font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
        {channelNo(n)}
      </span>
    </div>
  );
}

function FullScreen({ n, label, onClose, onStep }) {
  const { t } = useTranslation();

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft") onStep(-1);
      if (event.key === "ArrowRight") onStep(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onStep]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black" role="dialog" aria-modal="true" aria-label={label}>
      <div className="flex items-center gap-2 p-3 text-white">
        <LiveDot />
        <span className="min-w-0 flex-1 truncate font-medium">{label}</span>
        <button type="button" className="btn btn-circle btn-sm btn-text text-white" aria-label={t("cctv.close")} onClick={onClose}>
          <TablerIcon icon="x" className="size-5" />
        </button>
      </div>
      {/* key restarts the stream when stepping to another camera */}
      <iframe key={n} title={label} src={player(`main${n}`)} className="min-h-0 w-full flex-1" />
      <div className="flex items-center justify-center gap-6 p-3">
        <button type="button" className="btn btn-circle btn-soft" aria-label={t("cctv.prev")} onClick={() => onStep(-1)}>
          <TablerIcon icon="chevron-left" className="size-5" />
        </button>
        <button type="button" className="btn btn-circle btn-soft" aria-label={t("cctv.next")} onClick={() => onStep(1)}>
          <TablerIcon icon="chevron-right" className="size-5" />
        </button>
      </div>
    </div>
  );
}

function Viewer() {
  const { t } = useTranslation();
  const [layout, setLayout] = useState(1);
  const [openCam, setOpenCam] = useState(null);
  const [server, setServer] = useState({ status: "checking", tries: 0 });
  const label = (n) => t("cctv.camera", { n });

  // The reply cannot be read from another origin, but a no-cors request still fails
  // when nothing answers, which is all we need to know.
  useEffect(() => {
    let current = true;
    fetch(`${GO2RTC}/`, { mode: "no-cors", signal: AbortSignal.timeout(4000) })
      .then(() => current && setServer((s) => ({ ...s, status: "ok" })))
      .catch(() => current && setServer((s) => ({ ...s, status: "down" })));
    return () => {
      current = false;
    };
  }, [server.tries]);

  const step = (by) =>
    setOpenCam((n) => ((n - 1 + by + CAMERAS.length) % CAMERAS.length) + 1);

  if (server.status === "checking") {
    return <div className="skeleton skeleton-animated aspect-video w-full rounded-2xl" role="status" aria-label={t("Loading")} />;
  }

  if (server.status === "down") {
    return (
      <section className="card bg-base-100">
        <div className="card-body items-center gap-3 p-6 text-center">
          <TablerIcon icon="device-cctv" className="size-10 text-base-content/60" />
          <p className="text-sm text-error" role="alert">{t("cctv.unreachable")}</p>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => setServer((s) => ({ status: "checking", tries: s.tries + 1 }))}
          >
            {t("Retry")}
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-1" role="group" aria-label={t("cctv.layout")}>
        {LAYOUTS.map(({ cols, icon, labelKey }) => (
          <button
            key={cols}
            type="button"
            className={`btn btn-sm btn-square ${layout === cols ? "btn-primary" : "btn-soft"}`}
            aria-pressed={layout === cols}
            aria-label={t(labelKey)}
            onClick={() => setLayout(cols)}
          >
            <TablerIcon icon={icon} className="size-4" />
          </button>
        ))}
      </div>
      <div className={`grid gap-3 ${COLS_CLASS[layout]}`}>
        {CAMERAS.map((n) => (
          <Tile key={n} n={n} label={label(n)} onOpen={setOpenCam} />
        ))}
      </div>
      {openCam && (
        <FullScreen n={openCam} label={label(openCam)} onClose={() => setOpenCam(null)} onStep={step} />
      )}
    </div>
  );
}

export function CctvPage() {
  const { t } = useTranslation();

  const header = (
    <div className="flex items-center gap-3 py-2">
      <Link to="/smart-home" className="btn btn-circle btn-text btn-sm" aria-label={t("Back")}>
        <TablerIcon icon="arrow-left" className="size-5" />
      </Link>
      <h1 className="text-2xl font-bold text-base-content">{t("cctv.title")}</h1>
    </div>
  );

  return (
    <AppLayout header={header}>
      {import.meta.env.DEV ? (
        <Viewer />
      ) : (
        <section className="card bg-base-100">
          <div className="card-body items-center gap-3 p-6 text-center">
            <TablerIcon icon="device-cctv" className="size-10 text-base-content/60" />
            <p className="text-sm text-base-content/60">{t("cctv.intro")}</p>
            {STORES.map(({ key, url }) => (
              <a key={key} href={url} target="_blank" rel="noreferrer" className="btn btn-primary w-full max-w-xs">
                {t(key)}
              </a>
            ))}
          </div>
        </section>
      )}
    </AppLayout>
  );
}
