import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";

// Independent static distribution of the same routes without editor services.
export default defineConfig({
  plugins: [
    tsConfigPaths(),
    tanstackStart({
      spa: { enabled: true, prerender: { outputPath: "/index" } },
      prerender: { autoStaticPathsDiscovery: false, crawlLinks: false },
    }),
    react(),
    tailwindcss(),
  ],
  server: { host: "0.0.0.0", port: 3000 },
});