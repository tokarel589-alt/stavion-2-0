import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
/** Resolved dist of workspace `@stavion/shared` (symlinks may point here without `node_modules` in the path). */
const sharedDistRoot = path.resolve(__dirname, "../shared/dist");

const isFromSharedPackage = (moduleId: string) => {
  const n = moduleId.replace(/\\/g, "/");
  if (n.includes("@stavion/shared")) return true;
  const root = sharedDistRoot.replace(/\\/g, "/");
  return n.startsWith(root) || n.includes(`${root}/`);
};

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (isFromSharedPackage(id)) {
            return "vendor-stavion-shared";
          }
          if (!id.includes("node_modules")) {
            return undefined;
          }
          if (id.includes("node_modules/firebase/") || id.includes("node_modules/@firebase/")) {
            return "vendor-firebase";
          }
          if (id.includes("node_modules/react-router") || id.includes("node_modules/@remix-run/router")) {
            return "vendor-router";
          }
          if (id.includes("node_modules/react/") || id.includes("node_modules/react-dom/")) {
            return "vendor-react";
          }
          return "vendor";
        }
      }
    }
  }
});
