import { defineConfig } from "vite";

// Les en-têtes COOP/COEP permettent à onnxruntime-web d'utiliser plusieurs fils d'exécution.
// /api est renvoyé vers le service d'analyse Python (service/).
export default defineConfig({
  server: {
    port: 5173,
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "credentialless",
    },
    proxy: {
      "/api": { target: "http://127.0.0.1:8765", rewrite: (p) => p.replace(/^\/api/, "") },
    },
  },
  optimizeDeps: { exclude: ["onnxruntime-web"] },
});
