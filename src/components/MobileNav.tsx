import { LayoutDashboard, ChartPie, Trophy } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { LOCALES } from "../lib/i18n";
import { useI18n } from "../lib/use-i18n";

const MOBILE_NAV_ITEMS = [
  { path: "/", labelKey: "nav.dashboard", icon: LayoutDashboard },
  { path: "/total-usage", labelKey: "nav.totalUsage", icon: ChartPie },
  { path: "/model-ranking", labelKey: "nav.modelRankingShort", icon: Trophy },
] as const;

export function MobileHeader() {
  const { t, locale, setLocale } = useI18n();

  return (
    <header className="relative z-30 flex shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#13102e]/80 px-4 pt-[max(0.65rem,env(safe-area-inset-top))] pb-2.5 backdrop-blur-xl md:hidden">
      <div className="flex min-w-0 items-center gap-2.5">
        <img
          src="/app-icon.png"
          alt=""
          className="h-6 w-6 shrink-0 rounded-lg border border-white/10 object-cover"
        />
        <span className="truncate text-xs font-semibold tracking-[0.16em] text-white/85">
          {t("title.appName")}
        </span>
      </div>

      <div
        role="group"
        aria-label={t("nav.languageHint")}
        className="flex shrink-0 items-center gap-0.5 rounded-xl border border-white/[0.08] bg-white/[0.06] p-0.5"
      >
        {LOCALES.map((option) => {
          const isActive = option.id === locale;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => setLocale(option.id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                isActive
                  ? "bg-white/15 text-white"
                  : "text-white/45 active:text-white/80"
              }`}
            >
              {option.id === "en" ? "EN" : option.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}

export function MobileBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useI18n();

  return (
    <nav
      aria-label={t("nav.primaryNav")}
      className="relative z-30 shrink-0 border-t border-white/[0.10] bg-[#151234]/90 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-2xl md:hidden"
    >
      <div className="grid grid-cols-3 gap-1">
        {MOBILE_NAV_ITEMS.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <button
              key={item.path}
              type="button"
              aria-current={isActive ? "page" : undefined}
              onClick={() => navigate(item.path)}
              className={`relative flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-2xl px-2 py-1.5 transition-all duration-200 ${
                isActive
                  ? "bg-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
                  : "text-white/45 active:bg-white/[0.06] active:text-white/80"
              }`}
            >
              <item.icon size={18} strokeWidth={isActive ? 2.1 : 1.75} />
              <span className="max-w-full truncate text-[11px] font-medium leading-none">
                {t(item.labelKey)}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
