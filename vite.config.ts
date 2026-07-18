import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  // No hardcoded host/port: `npm run dev -- --host --port <n>` CLI args apply.
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
