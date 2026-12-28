import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Compass, Menu, RefreshCw, Shield, X } from "lucide-react";

export type DashboardTab = "oracle" | "replay" | "shield";
export type StatusTier = "green" | "amber" | "red" | "sync";

interface TopBarProps {
  mode: "landing" | "dashboard";
  activeTab?: DashboardTab;
  onSelectTab?: (tab: DashboardTab) => void;
  onRefresh?: () => void;
  refreshDisabled?: boolean;
  onStartTour?: () => void;
  statusTier?: StatusTier;
  statusLabel?: string;
}

type NavItem = {
  id: string;
  label: string;
  href: string;
  tab?: DashboardTab;
  sectionId?: string;
};

const NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Home", href: "#/", sectionId: "top" },
  { id: "replay", label: "Replay", href: "#/app?tab=replay", tab: "replay", sectionId: "scenarios" },
  { id: "oracle", label: "Oracle", href: "#/app?tab=oracle", tab: "oracle" },
  { id: "shield", label: "Shield", href: "#/app?tab=shield", tab: "shield" },
  { id: "proof", label: "Proof", href: "#proof", sectionId: "proof" },
  { id: "run-it", label: "Run it", href: "#run-it", sectionId: "run-it" },
];

export function TopBar({
  mode,
  activeTab = "oracle",
  onSelectTab,
  onRefresh,
  refreshDisabled,
  onStartTour,
  statusTier = "sync",
  statusLabel,
}: TopBarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeLandingId, setActiveLandingId] = useState("home");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (mode !== "landing") return;
    const ids = ["scenarios", "proof", "run-it"];
    const els = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (els.length === 0 || typeof IntersectionObserver === "undefined") return;

    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!hit) {
          if (window.scrollY < 320) setActiveLandingId("home");
          return;
        }
        const id = hit.target.id;
        if (id === "scenarios") setActiveLandingId("replay");
        else if (id === "proof") setActiveLandingId("proof");
        else if (id === "run-it") setActiveLandingId("run-it");
      },
      { rootMargin: "-20% 0px -55% 0px", threshold: [0.05, 0.25] }
    );
    for (const el of els) io.observe(el);
    return () => io.disconnect();
  }, [mode]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const currentId = mode === "dashboard" ? activeTab : activeLandingId;

  const handleItemClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    item: NavItem
  ) => {
    setMenuOpen(false);
    if (mode === "dashboard" && item.tab && onSelectTab) {
      e.preventDefault();
      onSelectTab(item.tab);
      return;
    }
    if (mode === "landing" && item.sectionId) {
      e.preventDefault();
      if (item.sectionId === "top") {
        setActiveLandingId("home");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const target = document.getElementById(item.sectionId);
      if (target) {
        setActiveLandingId(item.id);
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
    if (mode === "dashboard" && (item.id === "proof" || item.id === "run-it")) {
      e.preventDefault();
      window.location.hash = "#/";
      window.setTimeout(() => {
        document.getElementById(item.id)?.scrollIntoView({ behavior: "smooth" });
      }, 120);
    }
  };

  return (
    <>
      <header className={`b-nav ${scrolled || mode === "dashboard" ? "b-nav-solid" : ""}`}>
        <div className="b-nav-inner">
          <a href="#/" className="b-brand" aria-label="Bulwark Home">
            <span className="b-brand-mark" aria-hidden="true">
              <Shield size={16} strokeWidth={2.4} />
            </span>
            <span className="b-brand-word">BULWARK</span>
            <span className="b-brand-meta">TESTNET</span>
          </a>

          <nav className="b-nav-links" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = currentId === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={(e) => handleItemClick(e, item)}
                  className={`b-nav-link ${isActive ? "is-active" : ""}`}
                  aria-current={isActive ? "page" : undefined}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId={mode === "dashboard" ? "dash-nav-underline" : "land-nav-underline"}
                      className="b-nav-underline"
                      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    />
                  )}
                </a>
              );
            })}
          </nav>

          <div className="b-nav-right">
            {mode === "dashboard" ? (
              <>
                {statusLabel && (
                  <span className={`b-tier-pill pill-${statusTier}`} aria-live="polite">
                    <span className="b-tier-dot" />
                    {statusLabel}
                  </span>
                )}
                {onStartTour && (
                  <button
                    type="button"
                    className="b-icon-action"
                    onClick={onStartTour}
                    title="Take the guided tour"
                    aria-label="Take the guided tour"
                  >
                    <Compass size={15} />
                    <span className="b-action-label">Tour</span>
                  </button>
                )}
                {onRefresh && (
                  <button
                    type="button"
                    className="b-icon-action"
                    onClick={onRefresh}
                    disabled={refreshDisabled}
                    title="Refresh live data"
                    aria-label="Refresh live data"
                  >
                    <RefreshCw size={15} className={refreshDisabled ? "spin-icon" : undefined} />
                  </button>
                )}
              </>
            ) : (
              <a href="#/app?tab=oracle" className="btn-primary btn-sm">
                <span>Open Dashboard</span>
              </a>
            )}

            <button
              type="button"
              className="b-menu-toggle"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="bulwark-mobile-menu"
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="bulwark-mobile-menu"
            className="b-mobile-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <nav className="b-mobile-nav">
              {NAV_ITEMS.map((item, idx) => {
                const isActive = currentId === item.id;
                return (
                  <motion.a
                    key={item.id}
                    href={item.href}
                    onClick={(e) => handleItemClick(e, item)}
                    className={`b-mobile-link ${isActive ? "is-active" : ""}`}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={{
                      delay: 0.04 * idx,
                      duration: 0.28,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  >
                    <span className="b-mobile-num">0{idx + 1}</span>
                    <span>{item.label}</span>
                  </motion.a>
                );
              })}

              <motion.div
                className="b-mobile-footer"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.26, duration: 0.28 }}
              >
                <a
                  href="#/app?tab=replay"
                  className="btn-primary"
                  onClick={() => setMenuOpen(false)}
                >
                  <span>Watch Exploit Replay</span>
                </a>
                {mode === "dashboard" && onStartTour && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setMenuOpen(false);
                      onStartTour();
                    }}
                  >
                    Take Guided Tour
                  </button>
                )}
              </motion.div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
