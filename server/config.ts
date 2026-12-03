export const apiHost = "127.0.0.1";

export function parseApiPort(value = "3001", name = "API_PORT") {
  const port = Number(value);
  if (
    !/^\d+$/.test(value) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65_535
  ) {
    throw new Error(`${name} must be an integer from 1 to 65535`);
  }
  return port;
}

export function resolveServerAddress(
  env: NodeJS.ProcessEnv,
  development = false,
) {
  const hosted =
    !development && (env.NODE_ENV === "production" || env.PORT !== undefined);
  return {
    host: hosted ? "0.0.0.0" : apiHost,
    port:
      hosted && env.PORT !== undefined
        ? parseApiPort(env.PORT, "PORT")
        : parseApiPort(env.API_PORT),
  };
}
