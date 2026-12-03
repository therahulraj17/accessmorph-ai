import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { createApp } from "./app.ts";
import { apiHost } from "./config.ts";

test("the API reports health and returns JSON for unknown routes", async (context) => {
  const server = createApp().listen(0, apiHost);
  await once(server, "listening");
  context.after(
    () => new Promise<void>((resolve) => server.close(() => resolve())),
  );
  const { port } = server.address() as AddressInfo;
  const origin = `http://${apiHost}:${port}`;

  const health = await fetch(`${origin}/api/health`);
  assert.equal(health.status, 200);
  assert.equal(health.headers.get("cache-control"), "no-store");
  assert.equal(health.headers.has("x-powered-by"), false);
  assert.deepEqual(await health.json(), { status: "ok" });

  const missing = await fetch(`${origin}/api/missing`);
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), { error: "Not found" });
});
