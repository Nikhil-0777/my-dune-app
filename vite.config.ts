import path from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import mkcert from "vite-plugin-mkcert";

import { fusionOpenPlugin } from "@cognite/dune/vite";

const useHttps = process.env.VITE_HTTPS !== "false";
const serverPort = Number(process.env.VITE_PORT ?? 3005);

export default defineConfig({
  base: "./",
  plugins: [react(), ...(useHttps ? [mkcert()] : []), fusionOpenPlugin(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    host: "127.0.0.1",
    port: Number.isNaN(serverPort) ? 3005 : serverPort,
    https: useHttps,
  },
  worker: {
    format: "es",
  },
});

