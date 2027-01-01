# CLAUDE.md — Client Agent Rules

**AirFlow Relay** is the web client (`liquid-democracy-client`) of our liquid democracy project, for the employees of the fictional airline AirFlow. Web Programming course project.

## Team Agent Sync Rule (mandatory)

Applies to **every** agent working in this repo, Sagi's and Noa's alike. This file is how the agents stay in sync after `git pull`.

1. **Before coding:** read this whole file. When touching API calls, also read `../liquid-democracy-server/docs/api-contract.md`.
2. **Before finishing any feature branch:** update this file in the same branch, so it is merged together with the code:
   - the status table below: completed phases, routes, UI components and hooks
   - the code map (section 4), and any rule or library that changed
3. List only what exists in the code. Correct or remove outdated lines instead of adding contradicting ones.

A feature branch is **not done** until this file matches the code.

**Mobile readiness (permanent):** at the end of EVERY feature stage (until React Native is implemented), review what changed and append any new React Native considerations to [docs/mobile-readiness.md](docs/mobile-readiness.md): documentation only. Do not build physical mobile infrastructure until explicitly instructed.

| Current status | |
| --- | --- |
| Completed client phases | 1B: web auth (register, login, logout, session restore), design system, field validation. 2 (proposals): dashboard, proposal page, new proposal. 3 (direct voting): personal vote card, live results ring, vote summaries on the dashboard, motion tokens, the verdict of closed proposals. 4 (delegation): navigation tabs, the delegation page, the path of my vote, direct and delegated votes in the results. Test suite: 1432 tests in 22 files; `src/test/e2e/` holds the QA journeys, the client pen-tests, the field matrix, the login test plan (FE-01 to FE-24), the proposal journeys, the proposals test plan (PFE-01 to PFE-20), the navigation test plan (NAV-01 to NAV-10) , the voting test plan (VFE-01 to VFE-26) and the delegation test plan (DFE-01 to DFE-28, in `delegation-plan` and `vote-path-plan`) and the liquid democracy journeys (E2E-LD-01 to E2E-LD-16, in `liquid-journeys`) |
| Next | Simulation with a live event feed. Build only what the contract marks `[IMPLEMENTED]` |
| Routes | `/login`, `/register` (guests only); `/` dashboard with `?status=` and `?topic=` filters, `/proposals/new`, `/proposals/:id`, `/delegation` (protected); any other path redirects to `/` |
| UI components (`src/components/ui/`) | `Alert`, `AnimatedNumber`, `BackLink`, `Badge`, `BusyLabel`, `Button`, `Card`, `ChoiceChips`, `DropdownSelect`, `HelpTip`, `Input`, `LiveBadge`, `LoadingScreen`, `Modal`, `Skeleton`, `SubmitButton`, `TextArea`, `Tooltip`, `FieldMark`, `FieldMessage`, `FormError`; `MotionPrimitives` (`PageTransition`, `FormTransition`, `SmoothCollapse`, `SmoothHeight`, `StaggerItem`, `CrossFade`) |
| Hooks | `useAuth()` from `src/context/AuthContext.jsx`; `useForm()` (values, touched fields, errors, submit lock) `useLiveData()` (loading, quiet refresh, retry, `update`), `useVote()` and `useDelegate()` (one request at a time), `useProposalStream()` and `useDelegationStream()` (live data, both on `useEventStream()`) from `src/hooks/`; `useServerNow()` from `src/utils/serverClock.js` |

## 1. Source of Truth & Sync

- **Before any feature or API call, read** `../liquid-democracy-server/PROJECT_CONTEXT.md` (scope, domain rules, roadmap) and `../liquid-democracy-server/docs/api-contract.md` (API). Link to them; never copy them into this repo.
- **Never invent endpoints, field names or error codes.** Build only against items marked `[IMPLEMENTED]` in the contract. `[PLANNED]` items may change and are not a basis for client code.
- If something is missing on the server, or the contract and server code disagree, **stop and tell the user**. Do not guess, and do not fake server data to get past it.
- Edit the server repo only when the user explicitly asks.

## 2. Communication & Workflow

- Talk to the user in **English** (Windows/IDE terminals reverse RTL Hebrew). Code, component/file names, CSS classes and Git commits are also in **English**.
- All user-facing text is natural, clear **Hebrew, RTL**. `index.html` already sets `lang="he" dir="rtl"`; keep it.
- **Domain Voice (AirFlow Employees Only):** All user-facing Hebrew copy, placeholders, tooltips, empty states, and demo/simulation labels MUST be written specifically for AirFlow employees (`קהילת עובדי AirFlow`) — never generic `'הקהילה'` / `'חבר קהילה'` template copy.
- One small feature or screen at a time. Plan first, and get approval before large changes or new dependencies.
- Keep code readable at an undergraduate CS/IS level: every team member must be able to explain it. No clever abstractions.
- Use feature branches with small, clear commits. Never push directly to `main`, force-push or rewrite history.
- Record real AI corrections and significant decisions for the deliverables log in `PROJECT_CONTEXT.md` (section 5); propose the entry to the user.

## 3. Commands

Node.js 22.12+. The server must be running on `http://localhost:8080`.

```sh
npm ci           # install
npm run dev      # http://localhost:5173 (the only origin the server's CORS allows)
npm test         # Vitest, one run; must pass before a feature is done
npm run test:e2e # only the QA journeys (also part of npm test)
npm run build    # must pass before a feature is done
```

There is no lint script yet; do not claim that one ran. Copy `.env.example` to `.env.local` for local settings; never commit or print `.env.local`.

## 4. Existing Code Map

| Path | Role |
| --- | --- |
| `src/main.jsx`, `src/App.jsx` | Entry point; providers, routes and page transitions |
| `src/style.css` | Tailwind import, design tokens (`@theme`), `glass` / `glass-dark` / `flight-deck` utilities |
| `src/api/apiClient.js` | Every server call (`authApi`, `teamApi`, `proposalsApi`, `delegationsApi`) and `ApiError` |
| `src/context/AuthContext.jsx` | Logged-in user: `user`, `isInitializing`, `initError`, `login`, `register`, `logout`, `refreshUser` |
| `src/constants/` | Brand name and logo path; error codes with Hebrew messages; departments; proposal topics and statuses; names and colors of the votes |
| `src/motion/tokens.js` | Every duration, easing curve and stagger delay |
| `src/hooks/` | `useForm`, shared by every form; `useLiveData`, for data that changes with time; `useVote`, `useDelegate`; `useEventStream`, the one live connection, with `useProposalStream` and `useDelegationStream` on top of it |
| `public/airflow-logo.png` | The only logo file, used by `AirFlowEmblem` and as the favicon |
| `src/utils/` | `cn`, `recaptcha`, `safeRedirect`, `authValidation`, `proposalValidation`, `serverClock`, `dateFormat`, `delegation` (search, and which answer is newer), `results` (direct and delegated votes, percentages, the verdict, and which answer is newer) |
| `src/components/ui/` | Reusable UI kit. `controlStyles.js` holds the one look of everything that can be pressed |
| `src/components/layout/`, `routing/`, `brand/` | `AppShell` (top bar with the two tabs; a second row on a phone), `AuthLayout`; route guards; logo, interactive relay chart (`RelayDiagram`, `FlightCorridor`, `ChartLines`; its routes, nodes and texts live in `relayData.js`), Flight Deck panel |
| `src/components/PasswordRequirements.jsx`, `CrewPassModal.jsx`, `RecaptchaNotice.jsx` | Shared pieces of the auth screens and the top bar |
| `src/components/proposals/` | `StatusBar` (distribution bar and status filter), `ProposalCard`, `AuthorLine` (the one way to show who published), `StatusBadge`, `Countdown`, `ProposalTimeline`, `ProposalPageSkeleton`, `PublishDialog` |
| `src/components/voting/` | `PersonalVoteCard` (`MyVoteState`, `VoteStatusStrip`, `VotePathDiagram`, `VoteButton`), `LiveResultsCard` (`OutcomeStrip`, `ResultsDonutChart`, `ResultsTable`), and `VoteSummaryStrip` for the dashboard cards |
| `src/components/delegation/` | `DelegationStatusCard`, `DelegationPowerCard` (`IncomingDelegatorsModal`), `DelegatePickerCard` (`CandidateRow`), `DelegationPageSkeleton`; `PersonLine` and `NameChain`, the one way to show a colleague and a chain of names |
| `src/components/TeamStrip.jsx` | Team name and members at the bottom of the dashboard (course requirement) |
| `docs/mobile-readiness.md` | What a future React Native app must handle. Documentation only |
| `src/pages/` | One component per screen |
| `src/test/` | Test setup, app-wide tests, the fake server in `helpers.jsx`, `fakeCommunity.js` (members and delegations), `liquidServer.js` (several members, with the real rules of counting, paths and freezing) and `fakeEventSource.js`. Other tests sit beside their file as `*.test.js(x)` |

## 5. Tech Stack & Course Conventions

- React 19, Vite 8, Tailwind CSS 4, `framer-motion`, Radix (Dialog, Popover, Tooltip), `sonner`, `lucide-react`. **JavaScript only, no TypeScript.** Do not add other UI libraries.
- **Functional components only**, PascalCase names, one component per file. Compose small components (`ProposalCard`, `LiveResultsBoard`, `VoteStatusBanner`).
- **Controlled inputs** (`useState` bound to `value` + `onChange`) for every form and filter.
- **Web only.** The React Native app is DEFERRED: no mobile code and no Bearer tokens.

**Routing: a true SPA that loads once (mandatory)**
- Use `react-router-dom` (`BrowserRouter`, `Routes`, `Route`).
- Navigate internally only with `<Link>`, `<NavLink>` or `useNavigate()` (`<Navigate>` for redirects). **Never** use `<a href="/...">` for internal routes, and never call `window.location.href = ...` or `window.location.reload()`.
- Keep the layout shell (fixed top navigation bar) mounted **outside** `<Routes>`, so navigation swaps only the page content, with no reload or flicker.
- **Every page starts at its top**, also after a refresh and on Back: `App.jsx` sets `history.scrollRestoration = 'manual'` and scrolls instantly when the `pathname` or the user changes. A filter changes only the search part and does not scroll.
- `ProtectedRoute` redirects to `/login` when there is no user; `GuestOnlyRoute` redirects after login. Only code `8` (`ERROR_CODE_INVALID_TOKEN`) means logged out. Other errors must not log the user out.
- **Every login and registration lands on the clean dashboard `/`.** Logout, session expiry and a logout in another tab lead to `/login` with no `returnTo`, `from` or other trace of the page that was left. When another tab replaces the user, this tab also moves to `/`. A refresh while logged in stays on its page.
- No address parameter decides where login leads. If a feature ever needs a target from the address, it must go through `getSafeRedirect()`, which allows only paths inside this app and is unused today.

**Single source of truth (mandatory)**

| Concern | Only place it lives |
| --- | --- |
| Base URL, `credentials: 'include'`, timeout, error and session-expiry handling (native `fetch`) | `src/api/apiClient.js` |
| Server error codes and their Hebrew messages | `src/constants/errorCodes.js`, matching the contract's `[IMPLEMENTED]` codes |
| Field rules and their Hebrew messages | `src/utils/authValidation.js`: may be stricter than the server, never looser |
| Proposal rules and their Hebrew messages | `src/utils/proposalValidation.js`: same limits as the server's `ProposalService` |
| Topics, statuses and their Hebrew names | `src/constants/proposals.js`, matching section 5 of the contract |
| The server's time | `src/utils/serverClock.js`, set by `apiClient` and `useEventStream` from every `serverTime` |
| Names and colors of For, Against and not counted | `src/constants/votes.js` |
| The open proposal, its results and my vote | State of `ProposalPage` (`useLiveData`); the cards only receive props |
| My delegate, my delegators and the list of colleagues | State of `DelegationPage` (`useDelegationStream`). Who my delegate is comes from `GET /delegations/me`, not from `isCurrentDelegate` in the list |
| Durations and easing | `src/motion/tokens.js` |
| Dashboard filters | The address (`?status=`, `?topic=`) |
| Relay diagram routes, nodes and Hebrew texts | `src/components/brand/relayData.js` |
| Brand name and logo path | `src/constants/brand.js` (`index.html` repeats them, because it is static) |
| Logged-in user state | `src/context/AuthContext.jsx`, loaded from `GET /auth/me` |

- Components never call `fetch` directly, and never contain a server URL. Add a function to `apiClient.js`.
- On auth expiry, `apiClient` notifies `AuthContext`, which clears the user, and the protected route redirects.
- **A refresh never flashes `/login`:** routes render only after `/auth/me` answers. If the server is unreachable, show a retry, not the login page.
- **`/auth/me` runs once per page load**, and again only when another tab reports a login or logout (`BroadcastChannel`), when Back restores the page from memory, or when a logged-in user returns to the tab (at most every 30 seconds). Never tie it to `focus`: that flooded the server with 401s. Every check, login and logout is numbered, and an answer older than the last one applied is ignored. Page keys include `user.id`, so no state passes from one user to another.
- If logout cannot reach the server, keep the user logged in and say so: the cookie is still valid.
- Never copy derived values into `useState`. Compute them during render from the one state that owns the data (for example, a filtered list from `proposals` + `filter`).

**Proposals**
- **Status comes only from the server.** Countdowns use `useServerNow()`, never `Date.now()`. When one ends, `useLiveData` asks the server again; it also refreshes once a minute, and never while the tab is hidden.
- Leave an unused filter out of the request: the server rejects an empty `status` or `topic`. Unknown filters in the address mean "all". Never re-sort the server's list.
- **A published proposal never changes:** no edit, delete or early-close button. Publishing always goes through `PublishDialog`. When no answer arrives, it warns that the proposal may already exist, because a second try could publish it twice.
- Send only `title`, `description`, `topic`, `openNow`, `opensAt`, `closesAt`. Times are shown in the device's time zone and sent as UTC. "Open now" sends no time.

**Voting and live results**
- `PUT` / `DELETE /proposals/{id}/vote`, one request at a time through `useVote`. There is no optimistic update: the page shows only what the server confirmed.
- **An older answer never replaces a newer one.** Vote answers, live events and refreshes meet in `applyResult` / `getNewestProposal`, which compare `serverTime`. My vote has its own time, because a live event can come without it. An event that is older than my vote never changes it.
- `useProposalStream` connects only on the page of an `OPEN` proposal in a visible tab, never per dashboard card. It closes on the final result, when the tab is hidden and when the page is left. On return it loads the proposal first. Without a connection it refreshes every 10 seconds and shows `עדכון אוטומטי`, with no error message.
- Codes `11`, `12` and `9` after a vote load the proposal again, and so do a missing answer and a server error, because the vote may have been saved. Voting errors use `VOTE_ERROR_MESSAGES`, never the texts of login or publishing.
- A closed or scheduled proposal has no voting buttons at all. Voting buttons use `aria-disabled` while busy, so keyboard focus is not lost.
- The chart keeps the same `<svg>` and slices for the whole life of the page, so new results move each slice from where it was. Never reset it to zero.
- Never show the words SSE, EventSource, Snapshot or status numbers to users.
- **The verdict** (passed, rejected, tie, no votes) comes only from `getProposalOutcome(tally)`, by `forTotal` and `againstTotal`. Show it only when the status is `CLOSED`, never while voting is open.
- Never show sample votes or results.

**Delegation**
- `PUT` / `DELETE /delegations/me`, one request at a time through `useDelegate`, with no optimistic update. My own change, live events and refreshes meet in `applyState`, where the newest `serverTime` wins.
- `useDelegationStream` connects only on `/delegation` in a visible tab. Every event also loads the candidates again, because any change can alter `wouldCreateCycle`, but never two requests at once.
- **A colleague who would create a cycle stays clickable**, with the quieter `muted` button (flat, but text and border keep their contrast) and the pill `יוצר מעגל האצלה`: the server alone refuses, and its `cyclePath` is shown name by name.
- Names repeat, so every list shows the email (`PersonLine`), and the button's accessible name includes it. Never shorten it to a handle. The vote path never shows an email.
- **`VotePathDiagram` only draws `myVote.path`.** Never work out a path, a total or a reason in the client. With fewer than two steps (no delegate, or closed before Stage 4) there is no diagram. Plain HTML and SVG, with no graph library.
- A closed proposal speaks in the past and offers no action, because its path is frozen.
- The gender of other members is unknown: use neutral forms (`הצביע/ה`, `נעקף/ה`).

**Security & XSS (mandatory)**
- **Never** use `dangerouslySetInnerHTML` or `innerHTML`, or inject HTML or scripts from user or API data. Render it as plain JSX text, which React escapes.
- **Never** store tokens, passwords or sensitive user info in `localStorage` or `sessionStorage`. Rely only on the server's `HttpOnly` cookie, and never try to read it.

**Password policy**
- Register: 8–128 characters, printable ASCII only (`[\x21-\x7E]`: no Hebrew, no spaces), at least one `A-Z` and one special character. `PasswordRequirements` shows the live checklist from `PASSWORD_REQUIREMENTS`.
- Login: required, up to 128 characters, no Hebrew or other non-ASCII text. It does not repeat the register rules.
- The server enforces the same registration policy (`PasswordPolicy`). Change both together.
- `Input` removes the HTML `value` attribute of password fields, which React would otherwise fill with the typed password.
- Email and password inputs use `dir="ltr"`; their labels, icons and errors stay RTL.

**reCAPTCHA v3 on auth forms (mandatory)**
- `getCaptchaToken('login' | 'register')` runs on every submit and returns a new one-time `captchaToken` for the server to verify. It is **never** an authorization decision in the client, and is never stored or reused.
- `grecaptcha.execute()` returns an object with `then()` but no `finally()`. Use it only through `await` or `Promise.race`, and mock it that way in tests (`googlePromise` in `helpers.jsx`).
- Loading and executing each have a 10-second limit, so a silent Google never leaves the button busy. A failure shows the code `6` message, sends nothing and allows a retry.
- Without `VITE_RECAPTCHA_SITE_KEY`, no script is loaded and the token is `''`; the server's `RECAPTCHA_MODE=auto` fallback accepts it. Set both the site key and the server's secret key, or neither.
- Only the public site key may appear in the client. Google's floating badge is hidden, so `RecaptchaNotice` with both links must stay visible.
- Google's own script writes a `_grecaptcha` entry to `localStorage`. Our code writes nothing there.

**API calls**
- Failures use HTTP 4xx/5xx, but `/get-system-info` reports codes `1` and `2` with HTTP 200, so `apiClient` checks both the status and `success`. Every failure becomes an `ApiError` whose `message` is Hebrew and safe to show. Payload fields are top-level, with no inner `data` wrapper. The server's own `message` is shown only for codes `3` and `11`–`14` (`CODES_WITH_SERVER_MESSAGE`), where the contract defines it as Hebrew text for the user; `/proposals` has its own texts for codes `3`, `7` and `9` (`PROPOSAL_ERROR_MESSAGES`).
- Never show raw codes, English errors or internal details (database, schema) to users. Forms show only the message of an `ApiError`; any other exception becomes the general message.
- Every request-driven view handles loading, empty, error and success states.

**Server authority**
- Validate on the client for UX only. The server alone decides auth, permissions, eligibility, proposal state and vote counts.
- Never send privileged or derived fields (the acting user's `userId`, `voteWeight`, `role`) to control server behavior, and never compute official totals in the client.
- Countdowns are display only; the server clock decides whether a proposal is open.
- **Privacy:** the only choice of another member that may be shown is the one of the member who decides my vote, exactly as `myVote.path` sends it; the delegation page tells delegates about it. Never show or work out what others on the path chose. Voter names beside choices appear only for simulated users in simulation mode.

## 6. UX & Design System

**Always invoke the `frontend-design` plugin** when designing or building a screen, layout or visual component. The rules below take precedence over its suggestions.

**Direction: "Precision Flight Deck meets Tactile Liquid Glass".** Bespoke, art-directed Hebrew RTL at the level of Linear, Stripe and an airline crew portal, immediately scannable by a first-time user.

**Banned (Anti-AI-Slop):** purple/indigo/pink gradients, neon blobs, default blue buttons, a lone white card on grey, native `<select>`, `alert()` / `confirm()`, `transition: all`, clipart, emoji icons, invented statistics.

**Brand:** the product name is **AirFlow Relay**; "דמוקרטיה נזילה" appears only in explanatory text. Always show the logo through `AirFlowEmblem`, with no border or box around it, because it has its own frame. No game-HUD labels: no `//`, no monospace ALL-CAPS English tags.

**Color:** tokens live in `@theme` in `src/style.css`. Use the class names (`bg-ink`, `text-sky-ink`), not raw hex.

| Token | Value | Use |
| --- | --- | --- |
| `canvas` | `#f2f4f7` | Page, with the subtle chart grid |
| `cockpit` / `cockpit-soft` | `#071324` / `#0d213b` | Flight Deck surfaces |
| `porcelain` / `hairline` | `#ffffff` / `#d8e0ea` | Cards / 1px borders |
| `ink` / `ink-muted` | `#091a32` / `#4a5b73` | Text and primary buttons / secondary text |
| `sky` | `#0284c7` | Focus, active state |
| `amber`, `emerald`, `crimson` | `#d97706`, `#059669`, `#dc2626` | Warning, verified, error |
| `emerald`, `rose`, `uncounted` | `#059669`, `#be123c`, `#cbd5e1` | Votes: For, Against, not counted. `rose` is never an error, and `crimson` is never a vote |

- The base accents are for shapes and icons. For small text use the `-ink` shades (`sky-ink`, `amber-ink`, `emerald-ink`, `crimson-ink`), which pass AA.

**Liquid Glass:** only on elevated overlays: top bar, modals, dropdowns, tooltips, and toasts. The cards on the Flight Deck and the modal backdrop only look like glass (plain translucent color, no blur), because they animate. Never on ordinary cards or behind long text. Do not nest one glass element inside another's DOM: `backdrop-filter` would not see the page.

**Clickable or read-only (mandatory, every screen and every future stage):** the shape alone tells the user what can be pressed.

| Kind | Look | Use |
| --- | --- | --- |
| Read-only information | Flat `rounded-full` pill with a soft tint: no border, shadow or hover, `cursor-default`, `select-none` | `Badge`, always. Topics, statuses, department, "my vote", live state |
| Control | `rounded-lg` / `rounded-xl`, 1px border and a small shadow, or a solid fill for the primary and the selected one. On hover the border darkens, the surface shifts and the shadow lifts (a layer that fades in, because an animated shadow is painted again in every frame); `cursor-pointer`; visible focus. All from `controlStyles.js` | `Button` (`primary`, `secondary`, and `muted` for a choice with a warning), `ChoiceChips`, `DropdownSelect`, filter and vote buttons |
| Quiet action | No border until hover, then a clear surface (`hover:bg-ink/7`; rose for logout and for cancelling something of one's own) | `Button` (`ghost`, `ghostRose`), `BackLink`, `HelpTip` |

- Never put a `Badge` inside a button (the only exception is the department in the profile button of the top bar, which is a part of the profile it opens), never make a button `rounded-full`, and never give read-only information a border like that of a control. A proposal card is one large link, so the badges in it are covered by that link.
- Read-only panels never have a shadow or hover. The vote status strip is a tint with no border; the verdict strip is a pale neutral surface with a thin `hairline` border, and only the pill inside it is colored.
- A vote or a verdict is marked by a dot or a pill in its color, never by a check or X icon: a red check beside `נגד` is confusing, and an X looks like an error or a close button. The check on the selected vote button stays, because it marks the selection.
- **Hover only where it means something:** every control answers the mouse, and so does data that reveals more when pointed at (`StatusBar` segments, chart slices, result rows). Read-only information never changes on hover.

**UI kit:** use `src/components/ui/` for every screen: `Button`, `Input`, `DropdownSelect`, `Modal`, `Tooltip`, `Card`, `Badge`, `Alert`, `LoadingScreen`. Extend a component instead of making a second version. Toasts use `toast` from `sonner`.

**Auth screens:** no inner scrollbars. When a window is too short, the whole page scrolls and the dark panel stays in place. Keep `/register` fitting a 768px-high window without errors.

**Form feedback:** a field shows its error (red border, icon and text) or green mark only after its first blur, then follows every change; submit checks all fields and focuses the first invalid one. Use `SubmitButton` in forms, so that pressing it does not blur the field and move the button.

**Motion:** use `TRANSITIONS` from `src/motion/tokens.js` (`EASE_FLUID` for things that move, `EASE_MICRO` for hover and press; nothing bounces. Only the brand diagram, the loading screen and very short exits have their own values) with `PageTransition`, `SmoothCollapse`, `StaggerItem` and `CrossFade` from `MotionPrimitives.jsx`. Motion shows what changed. Animate `transform`, `opacity`, colors and SVG strokes, not sizes, shadows or blur. A height may move only through `SmoothCollapse` (a whole extra part, such as the verdict when voting ends), `SmoothHeight` (around content that swaps, never one inside another) and the rows of the live delegators dialog. Lists that scroll inside a card use `scroll-slim`, and the area of a filtered list keeps its height, so a search never moves the page. A busy button keeps its size: `BusyLabel` puts the spinner in the place of its text. Field messages use the always-reserved line of `FieldMessage`, and server errors go below the button (`FormError`), so typing and submitting never move the form. Pages only enter (a fade and 6px), because the route guards empty the old page at once. `AnimatePresence initial={false}` also turns off the first animation of everything inside it; use `CrossFade` with `animateFirst` when that matters. Skeletons have the size of the content they replace. The scrollbar's place is always kept on the app pages (`scrollbar-gutter` in `style.css`), so neither a longer page nor an open dialog moves the content sideways. A hover target must not move itself: move an inner element. With reduced motion, `App.jsx` turns off all framer-motion animations (`skipAnimations`) and `style.css` the CSS transitions; a repeating CSS animation needs its own `motion-reduce:animate-none`. Hover effects on the auth screens belong only to the dark panel, never to the form. Pointer tracking uses motion values, not React state. No fake cursors, spotlights or second grids: only the curved chart lines near the pointer brighten (`ChartLines`), and the matching flight paths light up. Switching between login and register uses `FormTransition`; it must not re-mount or move the dark panel. Every diagram node is labeled and works with hover and keyboard focus.

- Give For, Against and Uncounted one distinct semantic color each, used identically everywhere. Always pair color with a text label.
- Text contrast meets WCAG AA (4.5:1).

**Typography & RTL**
- `IBM Plex Sans Hebrew` for everything; `JetBrains Mono` (`font-mono`) for codes, timestamps and counters.
- `font-variant-numeric: tabular-nums` on **all** live vote counters and countdowns, so numbers never jitter during the 1,000+ voter simulation.
- Use logical CSS properties (`margin-inline-start`, not `margin-left`). Wrap names, emails and mixed-direction text in `<bdi>`. Logical margins follow the element's **own** `dir`, so avoid them on `dir="ltr"` elements.
- Use semantic HTML, real labels, visible focus and full keyboard access. Respect `prefers-reduced-motion`.

**Every open proposal screen shows at a glance:**
1. **My Vote Status:** voted personally, counted through delegation, or uncounted. If uncounted, say **why** and **what the user can do**.
2. **Live Results Board:** direct votes vs. total counted including delegations vs. uncounted, updating without a manual refresh.
3. **Live event feed** during simulation (not built yet): readable at speed and clearly badged as simulation mode.

Live results use Server-Sent Events. The **event feed must be added to the contract first**; raise this before building it.

## 7. Visual QA & Tooling

After building or updating any UI screen, use **Playwright MCP** against `http://localhost:5173`, and fix defects **before** reporting done:

1. Take and inspect screenshots at Desktop (`1440px`) and Mobile (`390px`).
2. Check RTL alignment, text contrast, overflow and live data readability.
3. Check loading, empty and error states, not only the success path.
4. Confirm the console has no errors or warnings.

- Use `context7` for current React 19, Vite and library docs when needed.
- Run `code-review` before wrapping up a feature.
- If a tool or the server is unavailable, say which check was skipped. Never report an unverified screen as verified.

**Tests:** cover new behaviour. Keep the suites for cookies and storage, refresh persistence, XSS, open redirects, reCAPTCHA, error codes and the field validation matrix passing.

**Done means:** `npm test` and `npm run build` pass, visual QA is clean, and every API call matches the contract.
