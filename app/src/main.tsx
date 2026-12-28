import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "@fontsource/jetbrains-mono/latin-600.css";
import "@fontsource/jetbrains-mono/latin-700.css";
import "./index.css";
import App from "./App";
import { LandingPage } from "./components/LandingPage";
import type { DashboardTab } from "./components/TopBar";

function parseAppTab(hash: string): DashboardTab {
  if (!hash.startsWith("#/app?")) return "oracle";
  const params = new URLSearchParams(hash.slice("#/app?".length));
  const t = params.get("tab");
  if (t === "replay" || t === "shield" || t === "oracle") return t;
  return "oracle";
}

function Router() {
  const [hash, setHash] = useState(() => window.location.hash);

  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  if (hash === "#/app" || hash.startsWith("#/app?")) {
    return <App initialTab={parseAppTab(hash)} />;
  }
  return <LandingPage />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Router />
  </StrictMode>
);
