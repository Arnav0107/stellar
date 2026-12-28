import { useEffect, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { ArrowRight, Menu, RefreshCw, X } from "lucide-react";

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
  { id: "replay", label: "Replay", href: "#/app?tab=replay", tab: "replay", sectionId: "work" },
  { id: "oracle", label: "Oracle", href: "#/app?tab=oracle", tab: "oracle" },
  { id: "shield", label: "Shield", href: "#/app?tab=shield", tab: "shield" },
  { id: "proof", label: "Proof", href: "#proof", sectionId: "proof" },
  { id: "run-it", label: "Run it", href: "#run-it", sectionId: "run-it" },
];

const LANDING_SCROLL_TARGETS: Array<{ id: string; sectionId: string }> = [
  { id: "replay", sectionId: "work" },
  { id: "proof", sectionId: "proof" },
  { id: "run-it", sectionId: "run-it" },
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
  const [activeLandingId, setActiveLandingId] = useState<string>("replay");

  useEffect(() => {
    const computeNavState = () => {
      const y = window.scrollY;
      const threshold = mode === "landing" ? Math.max(120, window.innerHeight - 90) : 20;
      setScrolled(y > threshold);

      if (mode !== "landing") return;

      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll > 0 && y >= maxScroll - 60) {
        setActiveLandingId("run-it");
        return;
      }

      // Deterministic scroll-spy line at 32% of viewport height — no IntersectionObserver dead zones!
      const probeY = window.innerHeight * 0.32;
      let nextActive = "replay";
      for (const entry of LANDING_SCROLL_TARGETS) {
        const el = document.getElementById(entry.sectionId);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= probeY) {
          nextActive = entry.id;
        }
      }
      setActiveLandingId(nextActive);
    };

    computeNavState();
    window.addEventListener("scroll", computeNavState, { passive: true });
    window.addEventListener("resize", computeNavState, { passive: true });
    return () => {
      window.removeEventListener("scroll", computeNavState);
      window.removeEventListener("resize", computeNavState);
    };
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
      const target = document.getElementById(item.sectionId);
      if (target) {
        setActiveLandingId(item.id);
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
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
      <header
        className={`crz-nav ${mode === "landing" && !scrolled ? "is-on-dark" : "is-solid"}`}
      >
        <div className="crz-nav-inner">
          {/* Zone 1: Tight Swiss Wordmark */}
          <a href="#/" className="crz-wordmark" aria-label="Bulwark Home">
            BWK.
          </a>

          {/* Zone 2: Sleek centered horizontal nav with smooth sliding underline */}
          <LayoutGroup id={`crz-nav-${mode}`}>
            <nav className="crz-nav-stack" aria-label="Primary navigation">
              {NAV_ITEMS.map((item) => {
                const isActive = currentId === item.id;
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    onClick={(e) => handleItemClick(e, item)}
                    className={`crz-nav-item ${isActive ? "is-active" : ""}`}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <motion.span
                        layoutId="crz-active-underline"
                        className="crz-nav-underline"
                        transition={{
                          type: "spring",
                          stiffness: 280,
                          damping: 32,
                          mass: 0.85,
                        }}
                        aria-hidden="true"
                      />
                    )}
                  </a>
                );
              })}
            </nav>
          </LayoutGroup>

          {/* Zone 3: Split rectangular CRZ button + dashboard controls */}
          <div className="crz-nav-right">
            {mode === "dashboard" ? (
              <>
                {statusLabel && (
                  <span className={`crz-tier-tag tier-${statusTier}`} aria-live="polite">
                    <span className="crz-tier-sq" />
                    {statusLabel}
                  </span>
                )}
                {onStartTour && (
                  <button
                    type="button"
                    className="crz-mini-btn"
                    onClick={onStartTour}
                  >
                    Tour
                  </button>
                )}
                {onRefresh && (
                  <button
                    type="button"
                    className="crz-mini-btn crz-mini-icon"
                    onClick={onRefresh}
                    disabled={refreshDisabled}
                    aria-label="Refresh live data"
                    title="Refresh"
                  >
                    <RefreshCw size={14} className={refreshDisabled ? "spin-icon" : undefined} />
                  </button>
                )}
                <a href="#/" className="crz-split-btn crz-split-sm">
                  <span className="crz-split-label">Overview</span>
                  <span className="crz-split-arrow" aria-hidden="true">
                    <ArrowRight size={13} strokeWidth={2} />
                  </span>
                </a>
              </>
            ) : (
              <a href="#/app?tab=oracle" className="crz-split-btn">
                <span className="crz-split-label">Open dashboard</span>
                <span className="crz-split-arrow" aria-hidden="true">
                  <ArrowRight size={14} strokeWidth={2} />
                </span>
              </a>
            )}

            <button
              type="button"
              className="crz-menu-btn"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="crz-mobile-menu"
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
            id="crz-mobile-menu"
            className="crz-mobile-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          >
            <nav className="crz-mobile-links">
              {[{ id: "home", label: "Home", href: "#/" }, ...NAV_ITEMS].map((item, idx) => (
                <motion.a
                  key={item.id}
                  href={item.href}
                  onClick={(e) => {
                    if (item.id === "home") {
                      setMenuOpen(false);
                      return;
                    }
                    handleItemClick(e, item);
                  }}
                  className={`crz-mobile-link ${currentId === item.id ? "is-active" : ""}`}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{
                    delay: 0.04 * idx,
                    duration: 0.3,
                    ease: [0.23, 1, 0.32, 1],
                  }}
                >
                  <span className="crz-mobile-idx">0{idx + 1}</span>
                  <span>{item.label}</span>
                </motion.a>
              ))}
            </nav>

            <div className="crz-mobile-bottom">
              <a
                href="#/app?tab=replay"
                className="crz-split-btn"
                onClick={() => setMenuOpen(false)}
              >
                <span className="crz-split-label">Watch exploit replay</span>
                <span className="crz-split-arrow" aria-hidden="true">
                  <ArrowRight size={14} strokeWidth={2} />
                </span>
              </a>
              <span className="crz-mobile-note">Stellar Testnet · Unaudited · SEP-40</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
