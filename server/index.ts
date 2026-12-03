import { createApp } from "./app.ts";
import { resolveServerAddress } from "./config.ts";
import { configuredProvider } from "./intentProvider.ts";

const { host, port } = resolveServerAddress(
  process.env,
  process.argv.includes("--development"),
);

createApp({ provider: configuredProvider(process.env) }).listen(
  port,
  host,
  (error) => {
    if (error) throw error;
    console.log(`AccessMorph server listening at http://${host}:${port}`);
  },
);
