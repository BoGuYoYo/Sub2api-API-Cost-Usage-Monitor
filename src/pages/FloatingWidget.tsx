import { useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Pin, PinOff, Zap, DollarSign } from "lucide-react";
import TitleBar from "../components/TitleBar";
import { getActiveAccount, requestWithAccountSession } from "../lib/accounts";
import { fetchAccountDashboardStats, type DashboardStats } from "../lib/api";
import { syncAccountStats } from "../lib/usage-snapshots";
import { formatCompactNumber, formatCurrency } from "../lib/format";
import { useI18n } from "../lib/use-i18n";

function toFiniteNumber(value: unknown): number | null {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function formatNumber(value: unknown): string {
  const number = toFiniteNumber(value);
  if (number === null) return "---";
  return formatCompactNumber(number);
}

function formatCost(value: unknown): string {
  const number = toFiniteNumber(value);
  if (number === null) return "$---";
  return formatCurrency(number);
}

export default function FloatingWidget() {
  const { t } = useI18n();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [accountName, setAccountName] = useState<string>(
    () => getActiveAccount()?.name ?? ""
  );
  const [alwaysOnTop, setAlwaysOnTop] = useState(
    () => localStorage.getItem("floating_always_on_top") !== "false"
  );
  const generation = useRef(0);

  useEffect(() => {
    let disposed = false;

    async function loadStats() {
      const requestGeneration = ++generation.current;
      const account = getActiveAccount();
      if (!account) {
        if (!disposed) {
          setAccountName("");
          setStats(null);
        }
        return;
      }
      if (!disposed) setAccountName(account.name);
      const syncDate = new Date();
      try {
        // The widget renews the session too, so a long-running widget keeps
        // feeding the local history after a token expiry.
        const result = await requestWithAccountSession(account, (context) =>
          fetchAccountDashboardStats(context)
        );
        syncAccountStats(account.id, result.value, syncDate);
        if (!disposed && requestGeneration === generation.current) {
          setStats(result.value);
        }
      } catch {
        // The main window handles expired sessions; keep the widget stable.
      }
    }

    function handleStorage(event: StorageEvent) {
      if (
        event.key === "sub2api_active_account_id" ||
        event.key === "sub2api_accounts_v3"
      ) {
        setStats(null);
        void loadStats();
      }
    }

    void loadStats();
    const interval = setInterval(() => void loadStats(), 60_000);
    window.addEventListener("storage", handleStorage);
    return () => {
      disposed = true;
      clearInterval(interval);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  async function toggleAlwaysOnTop() {
    const nextValue = !alwaysOnTop;
    try {
      await getCurrentWindow().setAlwaysOnTop(nextValue);
      setAlwaysOnTop(nextValue);
      localStorage.setItem("floating_always_on_top", String(nextValue));
    } catch {
      // Keep the current state when the native window operation is unavailable.
    }
  }

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-white/[0.14] bg-[#191735]/95 text-white shadow-2xl">
      <div className="absolute inset-0 bg-gradient-to-br from-[#262152] via-[#302b63] to-[#17152f]" />
      <div className="relative z-10">
        <TitleBar hideMinimize />
      </div>

      <div className="relative z-10 flex flex-1 flex-col justify-between p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="block truncate text-[10px] font-medium uppercase tracking-[0.18em] text-white/45">
              {accountName ? `${t("widget.snapshot")} · ${accountName}` : t("widget.snapshot")}
            </span>
          </div>
          <button
            type="button"
            aria-label={
              alwaysOnTop ? t("widget.disableAlwaysOnTop") : t("widget.enableAlwaysOnTop")
            }
            title={alwaysOnTop ? t("widget.alwaysOnTop") : t("widget.desktopOnly")}
            aria-pressed={alwaysOnTop}
            onClick={toggleAlwaysOnTop}
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 text-white/45 transition-colors hover:bg-white/10 hover:text-white/80"
          >
            {alwaysOnTop ? <Pin size={14} /> : <PinOff size={14} />}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.07] p-3">
            <div className="flex items-center gap-2 text-white/45">
              <DollarSign size={14} />
              <span className="text-[10px] uppercase tracking-wider">{t("widget.spend")}</span>
            </div>
            <p className="mt-1 text-lg font-medium tabular-nums text-white/90">
              {stats ? formatCost(stats.today_actual_cost) : "$---"}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.07] p-3">
            <div className="flex items-center gap-2 text-white/45">
              <Zap size={14} />
              <span className="text-[10px] uppercase tracking-wider">{t("widget.tokens")}</span>
            </div>
            <p className="mt-1 text-lg font-medium tabular-nums text-white/90">
              {stats ? formatNumber(stats.today_tokens) : "---"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
