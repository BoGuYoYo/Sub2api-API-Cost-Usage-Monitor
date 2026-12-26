import { useEffect, useRef } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import TitleBar from "../components/TitleBar";
import { MobileBottomNav, MobileHeader } from "../components/MobileNav";
import Dashboard from "../pages/Dashboard";
import TotalUsage from "../pages/TotalUsage";
import ModelRanking from "../pages/ModelRanking";
import { isDesktopPlatform } from "../lib/platform";

export default function DashboardLayout() {
  const showDesktopTitleBar = isDesktopPlatform();
  const location = useLocation();
  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#0f0c29] via-[#302b63] to-[#24243e] animate-gradient">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(120,119,198,0.25),transparent_50%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(255,94,247,0.12),transparent_50%)]" />
      </div>

      {/* Desktop custom window title bar */}
      {showDesktopTitleBar && (
        <div className="relative z-30">
          <TitleBar />
        </div>
      )}

      {/* Mobile compact header */}
      <MobileHeader />

      {/* Sidebar + Content */}
      <div className="relative z-20 flex min-h-0 flex-1 overflow-hidden">
        <Sidebar />
        <main
          ref={mainRef}
          className="mobile-scroll min-w-0 flex-1 overflow-y-auto px-4 py-4 md:p-6"
        >
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/total-usage" element={<TotalUsage />} />
            <Route path="/model-ranking" element={<ModelRanking />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      {/* Mobile bottom tab navigation */}
      <MobileBottomNav />
    </div>
  );
}
