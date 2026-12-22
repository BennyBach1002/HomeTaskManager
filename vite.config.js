import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { aqaraDevPlugin } from "./IoT/aqara-vite-plugin.mjs";
import { chatDevPlugin } from "./api/ChatBot/_vite-plugin.mjs";
import { scanDevPlugin } from "./api/ScanDocument/_vite-plugin.mjs";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    aqaraDevPlugin(),
    chatDevPlugin(),
    scanDevPlugin(),
  ],
  server: {
    fs: {
      // Setting deny replaces Vite's defaults, so they are repeated here.
      // The Aqara session file holds live tokens, and --host shares this server on the network.
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem,key,p12,pfx,cer,der}",
        ".npmrc",
        ".yarnrc.yml",
        "**/.git/**",
        ".aqara-session.json",
      ],
    },
  },
  test: {
    include: ["{src,api,IoT,functions,scriptable}/**/*.test.{js,jsx,mjs}"],
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.js"],
    css: false,
  },
});
