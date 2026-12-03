import { fileURLToPath } from "node:url";
import express from "express";
import { intentRouter, type IntentApiOptions } from "./intentRoute.ts";

export function createApp(intentOptions?: IntentApiOptions) {
  const app = express();
  app.disable("x-powered-by");

  const api = express.Router();
  api.get("/health", (_request, response) => {
    response.set("Cache-Control", "no-store").json({ status: "ok" });
  });
  api.use("/intent", intentRouter(intentOptions));
  api.use((_request, response) => {
    response.status(404).json({ error: "Not found" });
  });

  app.use("/api", api);
  app.use(express.static(fileURLToPath(new URL("../dist/", import.meta.url))));
  return app;
}
