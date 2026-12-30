export const KEEPER_URL =
  import.meta.env.VITE_CHAOS_SERVER_URL ||
  (["localhost", "127.0.0.1"].includes(window.location.hostname) ? "http://127.0.0.1:8787" : "");
