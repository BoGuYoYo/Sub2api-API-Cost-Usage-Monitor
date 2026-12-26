import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, BarChart3, ChevronDown, Clock, DollarSign, History, Monitor, RefreshCw, Zap } from "lucide-react";
import {
  activateAccount,
  getActiveAccount,
  getActiveAccountId,
  loadAccounts,
  requestWithAccountSession,
} from "../lib/accounts";
import {
  fetchAccountDashboardStats,
  fetchAccountRecentUsage,
  type DashboardStats,
  type UsageRecord,
} from "../lib/api";
import {
  getAccountSnapshot,
  getLocalCumulative,
  getServerCumulative,
  recordUsageForAccount,
  syncAccountStats,
  type AccountUsageSnapshot,
} from "../lib/usage-snapshots";
import {
  getUsageRecordCost,
  getUsageRecordModel,
  getUsageRecordTokens,
} from "../lib/model-usage";
import { openFloatingWidget } from "../lib/windows";
import { isDesktopPlatform } from "../lib/platform";
import { formatClock, formatCompactNumber, formatCurrency, formatDateKey, formatDateTime } from "../lib/format";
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

interface LocalTotals {
  totalTokens: number;
  totalRequests: number;
  totalCost: number;
  serverTokens: number;
}

function readLocalTotals(accountId: string | null): LocalTotals {
  const snapshot: AccountUsageSnapshot | null = accountId
    ? getAccountSnapshot(accountId)
    : null;
  const local = getLocalCumulative(snapshot);
  const server = getServerCumulative(snapshot);
  return {
    totalTokens: local.totalTokens,
    totalRequests: local.totalRequests,
    totalCost: local.totalCost,
    serverTokens: server.totalTokens,
  };
}

interface ResetNotice {
  detectedAt: string;
  reportedTokens: number;
}

function readResetNotice(accountId: string | null): ResetNotice | null {
  if (!accountId) return null;
  const snapshot = getAccountSnapshot(accountId);
  const detectedAt = snapshot?.lastReset?.detectedAt;
  if (!detectedAt) return null;
  const time = Date.parse(detectedAt);
  if (Number.isNaN(time) || Date.now() - time > 7 * 24 * 60 * 60 * 1000) return null;
  const server = getServerCumulative(snapshot);
  return { detectedAt, reportedTokens: server.totalTokens };
}

interface StatCardProps {
  icon: ReactNode;
  label: string;
  value: string;
  sublabel?: string;
}

function StatCard({ icon, label, value, sublabel }: StatCardProps) {
  return (
    <div className="group rounded-2xl border border-white/[0.10] bg-white/[0.06] p-3.5 backdrop-blur-xl transition-all duration-300 sm:p-5 md:hover:scale-[1.02] md:hover:bg-white/[0.10]">
      <div className="mb-2.5 flex items-center gap-2 sm:mb-3 sm:gap-3">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white/60 transition-all group-hover:bg-white/15 group-hover:text-white/80 sm:h-9 sm:w-9">
          {icon}
        </div>
        <span className="min-w-0 text-[10px] font-medium uppercase leading-tight tracking-wider text-white/45 sm:text-xs">
          {label}
        </span>
      </div>
      <p className="truncate text-xl font-light tracking-tight tabular-nums text-white/90 sm:text-2xl">
        {value}
      </p>
      {sublabel && <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-white/35 sm:text-xs">{sublabel}</p>}
    </div>
  );
}

interface RecentUsageProps {
  records: UsageRecord[] | null;
  loading: boolean;
}

function RecentUsage({ records, loading }: RecentUsageProps) {
  const { t } = useI18n();

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.10] bg-white/[0.06] backdrop-blur-xl">
      <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white/60">
            <Activity size={16} />
          </div>
          <h2 className="text-sm font-medium tracking-wide text-white/80">
            {t("dashboard.recentUsage")}
          </h2>
        </div>
        <span className="text-[10px] uppercase tracking-wider text-white/35">
          {t("dashboard.last7Days")}
        </span>
      </div>

      {loading ? (
        <div className="space-y-2 p-3" aria-label={t("dashboard.loadingRecent")}>
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="h-14 animate-pulse rounded-xl bg-white/[0.06]" />
          ))}
        </div>
      ) : records && records.length > 0 ? (
        <div className="divide-y divide-white/[0.08]">
          {records.slice(0, 8).map((record, index) => {
            const model = getUsageRecordModel(record, t("dashboard.unknownModel"));
            const actualCost = getUsageRecordCost(record);
            return (
              <div
                key={`${record.id}-${index}`}
                className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.04] active:bg-white/[0.06] sm:px-5"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white/55">
                  <Zap size={15} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white/85" title={model}>
                    {model}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-white/35">
                    <Clock size={11} />
                    {formatDateTime(record.created_at) || t("dashboard.unknownTime")}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-medium tabular-nums text-white/80">
                    {formatCost(actualCost)}
                  </p>
                  <p className="text-[11px] tabular-nums text-white/40">
                    {t("usage.tokensValue", { value: formatNumber(getUsageRecordTokens(record)) })}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="px-5 py-10 text-center">
          <p className="text-sm text-white/50">{t("dashboard.noRecentUsage")}</p>
          <p className="mt-1 text-xs text-white/30">{t("dashboard.noRecentUsageHint")}</p>
        </div>
      )}
    </section>
  );
}


interface AccountSwitcherProps {
  currentId: string | null;
  currentName: string;
  accounts: Array<{ id: string; name: string; username: string }>;
  onSwitch: (id: string) => void;
}

function AccountSwitcher({
  currentId,
  currentName,
  accounts,
  onSwitch,
}: AccountSwitcherProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t("dashboard.switchAccount")}
        title={t("dashboard.switchAccount")}
        onClick={() => setOpen((prev) => !prev)}
        className="flex min-h-9 items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.07] px-3 py-2 text-xs font-medium text-white/75 transition-all hover:bg-white/10 hover:text-white/90 active:bg-white/15 sm:min-h-0 sm:border-transparent sm:bg-white/5 sm:text-white/55"
      >
        <span className="max-w-[140px] truncate">{currentName}</span>
        <ChevronDown size={13} className="shrink-0" />
      </button>
      {open && (
        <div
          role="listbox"
          className="absolute right-0 top-full z-30 mt-2 w-60 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-white/[0.12] bg-[#221f45]/95 shadow-2xl backdrop-blur-xl"
        >
          {accounts.map((account) => (
            <button
              key={account.id}
              type="button"
              role="option"
              aria-selected={account.id === currentId}
              onClick={() => {
                setOpen(false);
                onSwitch(account.id);
              }}
              className={`flex min-h-11 w-full items-center gap-2 px-4 py-2.5 text-left text-sm transition-colors hover:bg-white/[0.07] hover:text-white/90 ${
                account.id === currentId
                  ? "bg-white/[0.08] text-white"
                  : "text-white/70"
              }`}
            >
              <span className="min-w-0 flex-1 truncate">{account.name}</span>
              <span className="max-w-[90px] shrink-0 truncate text-[10px] text-white/35">
                {account.username}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentUsage, setRecentUsage] = useState<UsageRecord[] | null>(null);
  const [recentLoading, setRecentLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [widgetError, setWidgetError] = useState("");
  const [fetchError, setFetchError] = useState("");
  const [localTotals, setLocalTotals] = useState<LocalTotals>(() =>
    readLocalTotals(getActiveAccountId())
  );
  const [resetNotice, setResetNotice] = useState<ResetNotice | null>(() =>
    readResetNotice(getActiveAccountId())
  );
  const [activeAccountId, setActiveAccountId] = useState<string | null>(() =>
    getActiveAccountId()
  );
  const [activeAccountName, setActiveAccountName] = useState<string>(() => {
    const account = getActiveAccount();
    return account ? account.name : "";
  });
  const [accountList, setAccountList] = useState(() =>
    loadAccounts().map((account) => ({
      id: account.id,
      name: account.name,
      username: account.username,
    }))
  );
  const [hasAccounts, setHasAccounts] = useState(() => loadAccounts().length > 0);
  const fetchGeneration = useRef(0);

  const refreshAccounts = useCallback(() => {
    const loaded = loadAccounts();
    setHasAccounts(loaded.length > 0);
    setAccountList(
      loaded.map((account) => ({
        id: account.id,
        name: account.name,
        username: account.username,
      }))
    );
    const active = getActiveAccount();
    setActiveAccountId(active ? active.id : null);
    setActiveAccountName(active ? active.name : "");
    setLocalTotals(readLocalTotals(active ? active.id : null));
    setResetNotice(readResetNotice(active ? active.id : null));
  }, []);


  const fetchData = useCallback(async () => {
    const account = getActiveAccount();
    if (!account) return;
    const generation = ++fetchGeneration.current;
    const syncDate = new Date();
    const endDate = new Date();
    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - 6);
    setRecentLoading(true);

    try {
      // Both requests run through the account's own session, renewing it with
      // the refresh token or the saved password before giving up.
      const [statsResult, recentResult] = await Promise.allSettled([
        requestWithAccountSession(account, (context) =>
          fetchAccountDashboardStats(context)
        ),
        requestWithAccountSession(account, (context) =>
          fetchAccountRecentUsage(formatDateKey(startDate), formatDateKey(endDate), context)
        ),
      ]);

      const isCurrentRequest =
        generation === fetchGeneration.current &&
        getActiveAccountId() === account.id;
      let updated = false;
      if (statsResult.status === "fulfilled") {
        // Persist successful results even if the user has already switched away;
        // only the visible React state is guarded by the request generation.
        syncAccountStats(account.id, statsResult.value.value, syncDate);
        if (isCurrentRequest) {
          setStats(statsResult.value.value);
          setFetchError("");
        }
        updated = true;
      } else if (isCurrentRequest) {
        setFetchError(
          statsResult.reason instanceof Error
            ? statsResult.reason.message
            : t("dashboard.loadFailed")
        );
      }
      if (recentResult.status === "fulfilled") {
        recordUsageForAccount(account.id, recentResult.value.value, syncDate);
        if (isCurrentRequest) setRecentUsage(recentResult.value.value);
        updated = true;
      }
      if (isCurrentRequest) {
        if (updated) setLastUpdate(new Date());
        setLocalTotals(readLocalTotals(account.id));
        setResetNotice(readResetNotice(account.id));
      }
    } finally {
      if (generation === fetchGeneration.current) setRecentLoading(false);
    }
  }, [t]);

  const handleSwitchAccount = useCallback(async (id: string) => {
    if (getActiveAccountId() === id) return;
    fetchGeneration.current += 1;
    try {
      await activateAccount(id);
      refreshAccounts();
      setStats(null);
      setRecentUsage(null);
      setLocalTotals(readLocalTotals(id));
      setResetNotice(readResetNotice(id));
      setFetchError("");
      void fetchData();
    } catch {
      // The accounts page reports switch errors; keep Dashboard stable.
    }
  }, [refreshAccounts, fetchData]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 60_000);
    const handleAccountsChanged = () => {
      refreshAccounts();
    };
    window.addEventListener("accounts-changed", handleAccountsChanged);
    return () => {
      clearInterval(interval);
      window.removeEventListener("accounts-changed", handleAccountsChanged);
    };
  }, [fetchData, refreshAccounts]);

  // The empty state is rendered after every hook has run, so adding the first
  // account from another page can never change the hook order.
  if (!hasAccounts) {
    return (
      <div className="flex h-full min-h-[60vh] flex-col items-center justify-center text-center">
        <Activity size={40} className="text-white/25" />
        <h1 className="mt-4 text-xl font-light tracking-wide text-white/90">
          {t("dashboard.welcome")}
        </h1>
        <p className="mt-2 max-w-sm text-sm text-white/50">
          {t("dashboard.emptyHint")}
        </p>
        <button
          type="button"
          onClick={() => navigate("/total-usage")}
          className="mt-6 rounded-xl bg-white/10 px-5 py-2.5 text-sm font-medium text-white/85 transition-all hover:bg-white/15"
        >
          {t("dashboard.goToTotalUsage")}
        </button>
      </div>
    );
  }

  async function handleOpenWidget() {
    setWidgetError("");
    try {
      await openFloatingWidget();
    } catch (error: unknown) {
      setWidgetError(
        error instanceof Error ? error.message : t("dashboard.openWidgetFailed")
      );
    }
  }

  const showDesktopWidget = isDesktopPlatform();

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg font-light tracking-wide text-white/90 sm:text-xl">
            {t("dashboard.title")}
          </h1>
          {lastUpdate && (
            <p className="mt-0.5 text-[10px] text-white/35">
              {t("dashboard.updatedAt", { time: formatClock(lastUpdate) })}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <AccountSwitcher
            currentId={activeAccountId}
            currentName={activeAccountName || t("dashboard.noAccount")}
            accounts={accountList}
            onSwitch={(id) => void handleSwitchAccount(id)}
          />
          {showDesktopWidget && (
            <button
              type="button"
              aria-label={t("dashboard.openWidget")}
              title={t("dashboard.widget")}
              onClick={handleOpenWidget}
              className="hidden items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-xs font-medium text-white/55 transition-all hover:bg-white/10 hover:text-white/85 md:flex"
            >
              <Monitor size={14} />
              <span>{t("dashboard.widget")}</span>
            </button>
          )}
          <button
            type="button"
            aria-label={t("dashboard.refresh")}
            title={t("dashboard.refresh")}
            onClick={fetchData}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.07] text-white/55 transition-all hover:bg-white/10 hover:text-white/80 active:bg-white/15 sm:h-8 sm:w-8 sm:border-transparent sm:bg-white/5 sm:text-white/40"
          >
            <RefreshCw size={14} className={recentLoading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {widgetError && (
        <p role="alert" className="text-xs text-red-300">{widgetError}</p>
      )}
      {fetchError && (
        <p role="alert" className="text-xs text-red-300">{fetchError}</p>
      )}
      {resetNotice && (
        <p role="status" className="text-xs text-amber-300">
          <History size={12} className="mr-1 inline" />
          {t("dashboard.resetNotice", {
            date: formatDateTime(resetNotice.detectedAt),
          })}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <StatCard
          icon={<DollarSign size={18} />}
          label={t("dashboard.todaySpend")}
          value={stats ? formatCost(stats.today_actual_cost) : "$---"}
        />
        <StatCard
          icon={<Zap size={18} />}
          label={t("dashboard.todayTokens")}
          value={stats ? formatNumber(stats.today_tokens) : "---"}
        />
        <StatCard
          icon={<BarChart3 size={18} />}
          label={t("dashboard.totalTokens")}
          value={
            localTotals.totalTokens > 0
              ? formatNumber(localTotals.totalTokens)
              : stats
                ? formatNumber(stats.total_tokens)
                : "---"
          }
          sublabel={
            localTotals.totalTokens > 0
              ? t("dashboard.localHistory", {
                  value: formatNumber(stats ? stats.total_tokens : localTotals.serverTokens),
                })
              : undefined
          }
        />
        <StatCard
          icon={<Activity size={18} />}
          label={t("dashboard.todayRequests")}
          value={stats ? formatNumber(stats.today_requests) : "---"}
        />
      </div>

      <RecentUsage records={recentUsage} loading={recentLoading} />
    </div>
  );
}
