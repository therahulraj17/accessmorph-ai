# Deploy AccessMorph AI to Render

## One Node web service

Use the root [Render Blueprint](../../render.yaml) or enter the equivalent settings for a Node web service. The Blueprint declares a single free service with automatic deploys disabled. Review the plan and repository access in Render before creating the service. [Render Blueprint reference](https://render.com/docs/blueprint-spec) · [Free instance limits](https://render.com/docs/free)

| Setting | Value |
| --- | --- |
| Root directory | Repository root |
| Runtime | Node.js 24.23.0 LTS |
| Build | `npm ci --include=dev && npm run build` |
| Start | `npm start` |
| HTTP health check | `/api/health` |
| Environment | `NODE_ENV=production`, `NODE_VERSION=24.23.0` |
| Port | Platform-supplied `PORT`, takes precedence over `API_PORT` |
| AI provider | Leave `INTENT_AI_PROVIDER`, `OPENAI_API_KEY` and `OPENAI_INTENT_MODEL` unset for the demo |

Render handles public HTTPS and forwards requests to Express listening on `0.0.0.0:$PORT`. Express serves `dist/`, the favicon and `/api/*` on one origin. Hash routes such as `/#assignments/graph-traversal` use the same document on refresh. Vite and `npm run dev:api` remain on `127.0.0.1`. Native TypeScript runs on Node, and the explicit `--include=dev` keeps Vite and TypeScript available during compilation. [Render web services](https://render.com/docs/web-services) · [Node version selection](https://render.com/docs/node-version) · [HTTP health checks](https://render.com/docs/health-checks)

## Local release rehearsal

In a clean source checkout on Node 24.23.0, run:

```sh
npm ci --include=dev
npm run lint
npm test
npm run build
git diff --check
```

For a hosted-path rehearsal in PowerShell with optional AI variables unset:

```powershell
$env:NODE_ENV = 'production'
$env:PORT = '10000'
npm start
```

From a second terminal, `Invoke-RestMethod http://127.0.0.1:10000/api/health` should report status `ok`. Stop the local rehearsal after checking it. For the ordinary loopback start, leave `PORT` and `NODE_ENV=production` unset.

## Participant checks on the actual host

1. Review the source, commit and push the approved release, then create the web service and start its first deployment. The configured remote is listed by `git remote -v`.
2. After the health check passes, open the Render-assigned URL from a clean browser profile. Check HTTPS, health JSON, favicon, and no failed script or stylesheet requests. Refresh a nested course or assignment route.
3. Save a synthetic assignment draft, morph the workspace, then reload and reopen the assignment on the same HTTPS origin. Check the text and access preferences. Use the assigned public origin consistently, because protocol, host, or port changes use different local storage.
4. Exercise a clear local objective and a contradiction with AI off. Check the actual host before including any public URL in submission materials. Keep the tested local build as a recording fallback if the free host is waking up.

The prototype has no login, server-side student database, or shared student accounts. Keep public demos synthetic. The optional provider has a single-process quota and should stay disabled for the public demo until live behavior, abuse controls, and cost limits have been verified.
