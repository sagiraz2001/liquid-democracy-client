# CLAUDE.md — Client Agent Rules

Liquid Democracy web client (`liquid-democracy-client`) for **AirFlow**, a fictional airline employee community. Web Programming course project.

## 1. Source of Truth & Sync

- **Before any feature or API call, read** `../liquid-democracy-server/PROJECT_CONTEXT.md` (scope, domain rules, roadmap) and `../liquid-democracy-server/docs/api-contract.md` (API). Link to them; never copy them into this repo.
- **Never invent endpoints, field names or error codes.** Build only against items marked `[IMPLEMENTED]` in the contract. `[PLANNED]` items may change and are not a basis for client code.
- If something is missing on the server, or the contract and server code disagree, **stop and tell the user**. Do not guess, and do not fake server data to get past it.
- Edit the server repo only when the user explicitly asks.

## 2. Communication & Workflow

- Talk to the user in **English** (Windows/IDE terminals reverse RTL Hebrew). Code, component/file names, CSS classes and Git commits are also in **English**.
- All user-facing text is natural, clear **Hebrew, RTL**. `index.html` already sets `lang="he" dir="rtl"`; keep it.
- One small feature or screen at a time. Plan first, and get approval before large changes or new dependencies.
- Keep code readable at an undergraduate CS/IS level: every team member must be able to explain it. No clever abstractions.
- Use feature branches with small, clear commits. Never push directly to `main`, force-push or rewrite history.
- Record real AI corrections and significant decisions for the deliverables log in `PROJECT_CONTEXT.md` (section 5); propose the entry to the user.

## 3. Commands

Node.js 22.12+. The server must be running on `http://localhost:8080`.

```sh
npm ci           # install
npm run dev      # http://localhost:5173 (the only origin the server's CORS allows)
npm run build    # must pass before a feature is done
```

There is no lint or test script yet; do not claim that one ran.

## 4. Existing Code Map

| File | Role |
| --- | --- |
| `src/main.jsx` | Entry point; renders `App` and imports `style.css` |
| `src/App.jsx` | Axios instance (`server`), team loading, demo toggle between the two screens |
| `src/Login.jsx` | Demo login form; inputs are uncontrolled and nothing is sent |
| `src/Dashboard.jsx` | Shows team name and members, with loading and error states |
| `src/style.css` | The only stylesheet (there is no `App.css` or `index.css`) |

The demo toggle is temporary: real login and routing replace it.

## 5. Tech Stack & Course Conventions

- React 19.3.1, Vite 8, Axios, standard CSS. **JavaScript only, no TypeScript.** No UI kits or CSS frameworks.
- **Functional components only**, PascalCase names, one component per file. Compose small components (`ProposalCard`, `LiveResultsBoard`, `VoteStatusBanner`).
- **Controlled inputs** (`useState` bound to `value` + `onChange`) for every form and filter.
- **Web only.** The React Native app is DEFERRED: no mobile code and no Bearer tokens.

**Routing: a true SPA that loads once (mandatory)**
- Use `react-router-dom` (`BrowserRouter`, `Routes`, `Route`). It is **not installed yet**; add it with the first routing task.
- Navigate internally only with `<Link>`, `<NavLink>` or `useNavigate()` (`<Navigate>` for redirects). **Never** use `<a href="/...">` for internal routes, and never call `window.location.href = ...` or `window.location.reload()`.
- Keep the layout shell (fixed top navigation bar) mounted **outside** `<Routes>`, so navigation swaps only the page content, with no reload or flicker.
- Protected routes redirect to `/login` when the server returns `success: false` with the invalid/expired token code.
- That code is planned as `ERROR_CODE_INVALID_TOKEN` and **has no number yet**. Take the number from the contract once it is implemented. Other errors must not log the user out.

**Single source of truth (mandatory)**

Create each file with the first feature that needs it, not before.

| Concern | Only place it lives |
| --- | --- |
| Axios instance: base URL, credentials, shared response and auth-expiry handling | `src/api/client.js` (move the instance out of `App.jsx`) |
| Server error codes and their Hebrew messages | `src/constants/errorCodes.js`, matching the contract's `[IMPLEMENTED]` codes |
| Logged-in user state | `src/context/AuthContext.jsx`, loaded from the server |

- Components never import `axios` directly or contain a server URL.
- On auth expiry, clear the user in `AuthContext` and let the protected route redirect.
- Never copy derived values into `useState`. Compute them during render from the one state that owns the data (for example, a filtered list from `proposals` + `filter`).

**Security & XSS (mandatory)**
- **Never** use `dangerouslySetInnerHTML` or `innerHTML`, or inject HTML or scripts from user or API data. Render it as plain JSX text, which React escapes.
- **Never** store tokens, passwords or sensitive user info in `localStorage` or `sessionStorage`. Rely only on the server's `HttpOnly` cookie, and never try to read it.

**CAPTCHA on auth forms (mandatory)**
- The `/register` and `/login` forms include the CAPTCHA widget and send the provider's one-time `captchaToken` with the form. The server verifies it with the provider; completing the widget in the client is **never** an authorization decision.
- The token is single-use: reset the widget after every failed submit or token expiry, and never store or reuse a token.
- Only the provider's public site key may appear in the client. The secret key stays on the server.
- `captchaToken`, `ERROR_CODE_CAPTCHA_FAILED` and `ERROR_CODE_TOO_MANY_ATTEMPTS` are still `[PLANNED]` in the contract, and no provider is chosen yet. Wait until they are `[IMPLEMENTED]` before building this flow.

**API calls**
- Cookie auth requires `withCredentials: true`. **Enable it only once the server's CORS allows credentials** (Auth phase); before that, the browser blocks the responses.
- Handled failures return **HTTP 200 with `success: false`**, so always check `success`, then `errorCode`. Also handle network errors and timeouts. Payload fields are top-level, with no inner `data` wrapper.
- Never show raw codes or English errors to users.
- Every request-driven view handles loading, empty, error and success states.

**Server authority**
- Validate on the client for UX only. The server alone decides auth, permissions, eligibility, proposal state and vote counts.
- Never send privileged or derived fields (the acting user's `userId`, `voteWeight`, `role`) to control server behavior, and never compute official totals in the client.
- Countdowns are display only; the server clock decides whether a proposal is open.
- **Privacy:** never show a delegate's For/Against direction. Voter names beside choices appear only for simulated users in simulation mode.

## 6. UX & Design System

**Always invoke the `frontend-design` plugin** when designing or building a screen, layout or visual component. The rules below take precedence over its suggestions.

**Direction:** a clean editorial, civic-tech data interface. Generous whitespace, thin borders, crisp hierarchy, and immediately scannable by a first-time user without instructions.

**Avoid the generic "AI dashboard" look:** no purple/neon gradients, bloated cards, decorative clutter or emoji icons.

**Color:** define as CSS custom properties; do not scatter hex values.

| Role | Value |
| --- | --- |
| Primary text, hover | `#123e3a` |
| Primary action | `#106454` |
| Canvas | `#edf5ef` |
| Accent, focus ring | `#bc5425` |
| Existing border / muted text | `#d5e1db` / `#48615d` |

- Give For, Against and Uncounted one distinct semantic color each, used identically everywhere. Always pair color with a text label.
- Text contrast meets WCAG AA (4.5:1). Small `#bc5425` text passes on white but **not** on the `#edf5ef` canvas.

**Typography & RTL**
- Hebrew font: `Heebo` or `Rubik`; choose one and use it throughout (the boilerplate still uses Arial).
- `font-variant-numeric: tabular-nums` on **all** live vote counters and countdowns, so numbers never jitter during the 1,000+ voter simulation.
- Use logical CSS properties (`margin-inline-start`, not `margin-left`). Wrap names, emails and mixed-direction text in `<bdi>`.
- Use semantic HTML, real labels, visible focus and full keyboard access. Respect `prefers-reduced-motion`.

**Every open proposal screen shows at a glance:**
1. **My Vote Status:** voted personally, counted through delegation, or uncounted. If uncounted, say **why** and **what the user can do**.
2. **Live Results Board:** direct votes vs. total counted including delegations vs. uncounted, updating without a manual refresh.
3. **Live event feed** during simulation: readable at speed and clearly badged as simulation mode.

The contract currently plans only for/against/uncounted totals, and the live transport (SSE or polling) is not approved. The **direct-vs-delegated split and the event feed must be added to the contract first**; raise this before building them.

## 7. Visual QA & Tooling

After building or updating any UI screen, use **Playwright MCP** against `http://localhost:5173`, and fix defects **before** reporting done:

1. Take and inspect screenshots at Desktop (`1440px`) and Mobile (`390px`).
2. Check RTL alignment, text contrast, overflow and live data readability.
3. Check loading, empty and error states, not only the success path.
4. Confirm the console has no errors or warnings.

- Use `context7` for current React 19, Vite and library docs when needed.
- Run `code-review` before wrapping up a feature.
- If a tool or the server is unavailable, say which check was skipped. Never report an unverified screen as verified.

**Done means:** `npm run build` passes, visual QA is clean, and every API call matches the contract.
