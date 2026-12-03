# Phase 00 foundation

Date: 2026-12-03

## Starting state

The existing repository was on `main`, tracking `origin/main`. Git tracked only the root README. The root instructions and harness were already present as untracked planning files. There was no application code, npm manifest, or lockfile. Verification ran on Windows with Node.js 25.8.2 and npm 11.11.1.

## Changed files

| Files | Purpose |
| --- | --- |
| `package.json`, `package-lock.json`, `tsconfig.json`, `biome.json`, `vite.config.ts` | npm scripts, reproducible dependencies, TypeScript checking, linting, and the development API proxy |
| `index.html`, `src/main.tsx`, `src/App.tsx`, `src/styles.css` | React entry point with a semantic main landmark, heading, system typography, and warm-neutral and forest-green tokens |
| `server/app.ts`, `server/index.ts`, `server/config.ts`, `server/app.test.ts` | Express app, loopback listener and validated port, and HTTP integration test |
| `.env.example`, `.gitignore` | Non-secret API port template and exclusions for local environment files and generated output |
| `README.md`, `harness/build-log.md`, `harness/context/00-foundation.md` | Run instructions and verification evidence. The README retained its harness text and dropped a malformed duplicate heading. |

## Decisions

- One npm package keeps install and verification simple. React/Vite uses TypeScript and React Fast Refresh. Node runs the Express TypeScript directly and supplies the test runner. A separate TypeScript check runs during the build.
- Vite proxies same-origin `/api` requests during development. After the build, Express serves the static bundle and API from one local origin. Both listeners bind to loopback, and Vite and Express share the `API_PORT` setting.
- The Express app factory is separate from the listener. The integration test binds an ephemeral port and checks real HTTP behavior. Health reports that the process can respond.
- The foundation page uses the design palette and a narrow set of semantic elements. It has no interactive controls at this phase.

## Verification

| Command or check | Observed result |
| --- | --- |
| `npm install --fetch-retries=0` | Sandboxed attempt failed with `ENOTFOUND` for the npm registry. Approved retry passed, installed 145 packages, and reported zero vulnerabilities. |
| `npm run lint` | Initial pass reported a deprecated Biome config option. The final pass reported no issues. |
| `npm test` | One HTTP integration test passed. It checked the 200 JSON health response, cache and framework headers, and JSON 404 for an unknown API route. |
| `npm run build` | TypeScript checking and the Vite bundle passed. |
| `npm run dev:api` and `npm run dev` | Both started. Separate sandboxed HTTP requests timed out. The first approved API retry hit `EADDRINUSE` while the original listener was still active. After stopping the original processes, Express ran on port 3001 and the Vite retry ran on port 5174. |
| `API_PORT=39131` with `npm start` | Express started on the overridden port and served the production build. |
| Local HTTP assertions via `node --input-type=module` | The first inline assertion command had a PowerShell quoting error. The corrected check passed. Vite and Express each served frontend HTML and JavaScript with HTTP 200. Direct, proxied, and built-app health requests each returned `200 {"status":"ok"}`. |
| Browser smoke | In-app browser and Chrome timed out on sandboxed port 5173. The user stopped Computer Use before the retry on the reachable listener completed. Browser rendering, console output, and responsive screenshots were unverified. |
| `git diff --check` and `git diff --no-index --check` on the new files | Passed. Environment and generated paths were also checked with `git check-ignore`, and `.env.example` is trackable. |

## Interview explanation

I split the Express application from the process that starts it so the test can exercise real HTTP on a temporary port. Vite forwards the same relative API URL during development that Express serves with the built frontend. This gives the browser a consistent origin while keeping the foundation small. The health route measures server liveness, and the next phase adds student workflows independently of future intent ranking.

## Remaining work and gate

Desktop and narrow-viewport rendering remain unverified. The workspace, fixture data, and persisted assignment draft and confirmation flow are Phase 01 work. Await approval before starting [Phase 01](../build/01-baseline.md).
