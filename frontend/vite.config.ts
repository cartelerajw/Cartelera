import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const pages = mode === "pages";
  // Estas variables se leen en Node, no se exponen al código del navegador.
  const env = loadEnv(mode, process.cwd(), "");
  const proxy = {
    target: env.DJANGO_PROXY_TARGET || "http://127.0.0.1:8000",
    // Conservar Host y Origin para que Django compruebe CSRF.
    changeOrigin: false,
  };

  return {
    plugins: [react()],
    ...(pages && { publicDir: false }),
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: pages ? undefined : {
        "/api/": proxy,
        "/cuenta/": proxy,
        "/admin/": proxy,
        "/static/": proxy,
      },
    },
  };
});

