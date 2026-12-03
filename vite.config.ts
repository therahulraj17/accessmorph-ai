import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { apiHost, parseApiPort } from "./server/config.ts";

export default defineConfig(({ command }) => {
  const plugins = [react()];
  if (command === "build") return { plugins };

  const envFile = fileURLToPath(new URL(".env", import.meta.url));
  const filePort = existsSync(envFile)
    ? parseEnv(readFileSync(envFile, "utf8")).API_PORT
    : undefined;
  const apiPort = parseApiPort(process.env.API_PORT ?? filePort);

  return {
    plugins,
    server: {
      host: apiHost,
      proxy: {
        "^/api(?:/|\\?|$)": `http://${apiHost}:${apiPort}`,
      },
    },
  };
});
