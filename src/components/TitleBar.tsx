import { Settings, X, Minus } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { MouseEvent } from "react";
import { useI18n } from "../lib/use-i18n";

interface TitleBarProps {
  onSettings?: () => void;
  solid?: boolean;
  hideMinimize?: boolean;
}

export default function TitleBar({
  onSettings,
  solid = false,
  hideMinimize = false,
}: TitleBarProps) {
  const { t } = useI18n();

  async function handleDragStart(event: MouseEvent<HTMLDivElement>) {
    if (event.button !== 0) return;

    try {
      await getCurrentWindow().startDragging();
    } catch {
      // The data attribute remains as a fallback for supported Tauri runtimes.
    }
  }

  return (
    <div
      className={`flex h-9 shrink-0 items-center justify-between px-3 ${
        solid ? "bg-[#171432]" : "bg-black/20 backdrop-blur-md"
      }`}
    >
      {/* Drag region - only the title area */}
      <div
        data-tauri-drag-region
        onMouseDown={handleDragStart}
        className="flex-1 h-full flex items-center"
      >
        <span className="text-xs text-white/50 font-medium tracking-wider select-none">
          {t("title.appName")}
        </span>
      </div>

      {/* Window controls - outside drag region */}
      <div className="flex items-center gap-1">
        {onSettings && (
          <button
            type="button"
            aria-label={t("title.openSettings")}
            title={t("title.settings")}
            onClick={onSettings}
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/40 transition-colors hover:bg-white/10 hover:text-white/80"
          >
            <Settings size={14} />
          </button>
        )}
        {!hideMinimize && (
          <button
            type="button"
            aria-label={t("title.hide")}
            title={t("title.hide")}
            onClick={async () => {
              try {
                await getCurrentWindow().hide();
              } catch {}
            }}
            className="flex items-center justify-center w-7 h-7 rounded-full hover:bg-white/10 text-white/40 hover:text-white/80 transition-colors"
          >
            <Minus size={14} />
          </button>
        )}
        <button
          type="button"
          aria-label={t("title.closeWindow")}
          title={t("title.close")}
          onClick={async () => {
            try {
              await getCurrentWindow().close();
            } catch {}
          }}
          className="flex items-center justify-center w-7 h-7 rounded-full hover:bg-white/10 text-white/40 hover:text-red-400/70 transition-colors"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
