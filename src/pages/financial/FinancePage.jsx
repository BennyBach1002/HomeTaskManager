import { useTranslation } from "../../i18n";
import { Link } from "react-router-dom";
import AppLayout from "../../components/AppLayout";
import TablerIcon from "../../components/TablerIcon";

const monthlyBars = [44, 58, 49, 67, 54, 76, 62, 84, 72, 91, 65, 78];
const spendingCategories = [
  { label: "Housing", amount: 1450, percent: 76, icon: "home-2" },
  { label: "Groceries", amount: 620, percent: 56, icon: "basket" },
  { label: "Utilities", amount: 284, percent: 34, icon: "bolt" },
  { label: "Transport", amount: 196, percent: 24, icon: "route" },
];

function FinancePage() {
  const { t } = useTranslation();
  const locale =
    document.documentElement.lang === "vi"
      ? "vi-VN"
      : document.documentElement.lang === "zh-CN"
        ? "zh-CN"
        : "en-US";
  const currency = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });

  const header = (
    <div className="flex items-center gap-3 py-2">
      <Link
        to="/"
        className="btn btn-circle btn-ghost btn-sm"
        aria-label={t("Back")}
      >
        <TablerIcon icon="arrow-left" className="size-5" />
      </Link>
      <div>
        <h1 className="text-lg font-bold text-base-content">{t("Finance")}</h1>
        <p className="text-sm text-base-content/60">{t("Household finances")}</p>
      </div>
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="finance-screen">
      <div className="flex flex-col gap-4 py-3">
        <section className="card overflow-hidden bg-primary text-primary-content shadow-sm">
          <div className="card-body gap-5 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm opacity-80">{t("Available balance")}</p>
                <p className="mt-1 text-3xl font-bold">{currency.format(3842)}</p>
              </div>
              <span className="badge border-white/20 bg-white/10 text-primary-content">
                {t("This month")}
              </span>
            </div>
            <span className="text-xs opacity-75">{t("Sample data")}</span>
            <div className="flex items-center gap-2 text-sm">
              <TablerIcon icon="trending-up" className="size-4" />
              <span>{t("6% more available than last month")}</span>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <div className="card bg-base-100 shadow-sm">
            <div className="card-body gap-2 p-4">
              <span className="text-sm text-base-content/60">{t("Income")}</span>
              <strong className="text-xl text-success">{currency.format(5128)}</strong>
              <span className="text-xs text-base-content/50">{t("This month")}</span>
            </div>
          </div>
          <div className="card bg-base-100 shadow-sm">
            <div className="card-body gap-2 p-4">
              <span className="text-sm text-base-content/60">{t("Expenses")}</span>
              <strong className="text-xl text-base-content">{currency.format(1286)}</strong>
              <span className="text-xs text-base-content/50">{t("This month")}</span>
            </div>
          </div>
        </section>

        <section className="card bg-base-100 shadow-sm">
          <div className="card-body gap-4 p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="card-title text-base">{t("Cash flow")}</h2>
              <span className="text-xs text-base-content/50">{t("Last 12 months")}</span>
            </div>
            <div className="flex h-36 items-end justify-between gap-2 border-b border-base-content/10 px-1">
              {monthlyBars.map((height, index) => (
                <div
                  key={index}
                  className="flex h-full min-w-0 flex-1 items-end"
                  aria-label={t("Month {{number}}", { number: index + 1 })}
                >
                  <div
                    className={`w-full rounded-t-md ${index === monthlyBars.length - 1 ? "bg-primary" : "bg-primary/25"}`}
                    style={{ height: `${height}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-between text-xs text-base-content/50">
              <span>{t("12 months ago")}</span>
              <span>{t("This month")}</span>
            </div>
          </div>
        </section>

        <section className="card bg-base-100 shadow-sm">
          <div className="card-body gap-4 p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="card-title text-base">{t("Spending by category")}</h2>
              <button className="btn btn-ghost btn-sm text-primary" type="button">
                {t("View all")}
              </button>
            </div>
            <div className="flex flex-col gap-4">
              {spendingCategories.map((item) => (
                <div key={item.label} className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-base-200 text-primary">
                    <TablerIcon icon={item.icon} className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                      <span className="truncate font-medium">{t(item.label)}</span>
                      <strong>{currency.format(item.amount)}</strong>
                    </div>
                    <div
                      className="h-1.5 overflow-hidden rounded-full bg-base-200"
                      role="progressbar"
                      aria-label={t("{{category}} spending", {
                        category: t(item.label),
                      })}
                      aria-valuenow={item.percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </AppLayout>
  );
}

export default FinancePage;
