import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveServerAddress } from "./config.ts";

test("hosting honors platform PORT while development stays on loopback", () => {
  const env = { NODE_ENV: "production", PORT: "10000", API_PORT: "3100" };
  assert.deepEqual(resolveServerAddress(env), { host: "0.0.0.0", port: 10000 });
  assert.deepEqual(resolveServerAddress({ PORT: "8080" }), {
    host: "0.0.0.0",
    port: 8080,
  });
  assert.deepEqual(resolveServerAddress(env, true), {
    host: "127.0.0.1",
    port: 3100,
  });
  assert.deepEqual(resolveServerAddress({}), { host: "127.0.0.1", port: 3001 });
  assert.deepEqual(resolveServerAddress({ NODE_ENV: "production" }), {
    host: "0.0.0.0",
    port: 3001,
  });
  assert.throws(() => resolveServerAddress({ PORT: "65536" }), /PORT must be/);
  assert.throws(
    () => resolveServerAddress({ API_PORT: "no" }),
    /API_PORT must be/,
  );
});
