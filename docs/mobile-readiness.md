# Mobile Readiness: React Native (client side)

**Documentation only.** There is no mobile code in this repo, and none may be added until it is explicitly requested. This file lists what the web client does that a React Native app must do differently, and what it can reuse.

The server's side (session transport, reCAPTCHA, CORS, addresses, rate limits, paging) is in [`../liquid-democracy-server/docs/mobile-readiness.md`](../../liquid-democracy-server/docs/mobile-readiness.md). It is not repeated here.

**Standing rule:** at the end of every feature stage, review what changed and add new points here (see [CLAUDE.md](../CLAUDE.md)).

Status: **Decide** = needs a team decision. **Replace** = web-only, needs a native version. **Reuse** = plain JavaScript that can be shared.

## 1. Most important, in order

| # | Point | Status |
| --- | --- | --- |
| 1 | `recaptcha.js` loads a web script, so a native login or registration has no token to send | Decide |
| 2 | The session is an `HttpOnly` cookie that our code never touches; a Bearer token would need secure storage | Decide |
| 3 | Every screen uses HTML, Tailwind, Radix and `framer-motion` | Replace |
| 4 | Rules, texts and API functions are separate from the screens | Reuse |

## 2. What can be shared

| File | Status | Note |
| --- | --- | --- |
| `src/constants/errorCodes.js`, `departments.js`, `proposals.js` | Reuse | `color` in `STATUSES` is a Tailwind class; replace that field |
| `src/utils/authValidation.js`, `proposalValidation.js` | Reuse | Check that the Hermes engine supports the `\p{...}` patterns, on real devices |
| `src/utils/dateFormat.js` | Reuse | Check that Hermes supports `Intl.DateTimeFormat('he-IL')` on both systems. `toDateTimeInput` is only for the web date field |
| `src/utils/serverClock.js` | Reuse | Plain React, with no browser API |
| `src/api/apiClient.js` | Reuse, with changes | See section 3 |
| `src/hooks/useForm.js` | Replace | It reads `event.target.value` and focuses fields through the HTML form |
| `src/hooks/useLiveData.js` | Reuse, with changes | Replace `document.visibilityState` with `AppState` |
| `src/hooks/useVote.js`, `src/utils/results.js` | Reuse | Plain React and plain arithmetic |
| `src/hooks/useProposalStream.js` | Reuse, with changes | A thin wrapper around `useEventStream`. See section 5 |
| `src/hooks/useEventStream.js`, `useDelegationStream.js` | Reuse, with changes | The one live connection behind both pages. Only `useEventStream` touches `EventSource` and `visibilitychange` |
| `src/hooks/useDelegate.js`, `src/utils/delegation.js` | Reuse | Plain React and plain filtering |
| `src/constants/votes.js`, `src/motion/tokens.js` | Reuse | In `VOTES`, replace the Tailwind class names with colors |
| `src/utils/safeRedirect.js` | Replace | It checks web addresses, and no web screen uses it today: login always leads to the dashboard. Deep links need their own list of allowed screens |

## 3. Stage 1: login and session

- **Base address:** `import.meta.env.VITE_API_BASE_URL` exists only in Vite. `localhost` on a phone is the phone itself; the server document lists the right address for each device.
- **Requests:** `credentials: 'include'` is browser behavior. Test cookies on real devices, or add the Bearer header in one place, `request()` in `apiClient.js`. Check also that `AbortSignal.timeout()` exists in the React Native version used.
- **Storage:** if a token is ever used, keep it only in Keychain / Keystore storage (for example Expo `SecureStore`), never in `AsyncStorage`.
- **Session checks:** `AuthContext` uses `BroadcastChannel`, `visibilitychange` and `pageshow`. An app has no tabs, so only one check remains: when `AppState` becomes active, at most every 30 seconds.
- **Keep the numbering of session answers** in `AuthContext`: a slow `/auth/me` must not undo a newer login on a phone either.
- **reCAPTCHA:** `getCaptchaToken()` is the only place that creates a token, so a native provider can replace it without changing the forms.
- **Password field:** `Input` removes the HTML `value` attribute. That problem does not exist in `TextInput`; use `secureTextEntry` and turn off auto-correct and auto-capitalization.
- **Navigation:** the route guards become separate navigator stacks for guests and members. On every login, registration, logout and session expiry, **reset** the stack (`navigation.reset`), so that a login always starts on the dashboard screen with no filters, drafts or earlier screens. The Android Back button must not return to a screen of a logged-out user.
- **Right-to-left:** `dir="rtl"` and logical CSS become `I18nManager`, which needs an app restart after a change. Email and password fields stay left-to-right.

## 4. Stage 2: proposals

- **Date and time:** the form uses the browser's `datetime-local` field. A native picker returns a `Date`, so `parseDateTimeInput` is not needed, but the limits (1 minute to 365 days, 60 seconds of tolerance) are.
- **Countdowns:** timers stop while an app is in the background. `useServerNow()` computes from the clock and not by counting ticks, so it is right again on return. Load the data again at that moment, as `useLiveData` does for a hidden tab.
- **Refresh:** once a minute, and when a proposal opens or closes. Add pull-to-refresh, and stop in the background to save battery and data.
- **Long lists:** the web renders every card. Use `FlatList`, and ask for pages on the server before the list grows.
- **Lost connection while publishing:** much more common on a phone. Keep the web behavior: say that the proposal may already exist, and offer the list before a second try.
- **Unsaved text:** an app can be closed by the system at any moment. The web form does not save a draft; decide whether the app should. **Decide.**
- **Hover:** the status bar and the "?" explanations open on hover on the web. `HelpTip` already opens on a tap; the filter buttons under the bar show the same numbers as the bar's tooltips.
- **Filters** live in the address on the web. In an app, keep them in the screen's route parameters.
- **Small targets:** a bar segment can be 24px wide, which is enough for a mouse. On a phone the filter buttons (44px) are the main control.
- **Opening a link in a new tab** (after a failed publish) has no equivalent; open the list as a screen above the form.

## 5. Stage 3: voting and live results

- **Live connection:** React Native has no `EventSource`. Use a polyfill that supports custom headers, or ask `GET /proposals/{id}` every few seconds. The web page already works without the connection (every 10 seconds), so only `useEventStream` changes. **Decide.**
- **Background:** pause the connection or the polling when `AppState` leaves `active`. On return, load the proposal first and connect only if it is still open, as the web does with `visibilitychange`. The server allows 5 streams per user, so a forgotten one matters.
- **Older answers:** keep `applyResult` and `getNewestProposal`. Answers arrive out of order more often on a mobile network, and `serverTime` decides which one is newer.
- **Voting on a weak network:** a double tap must send one request, so keep the lock of `useVote`. When no answer arrives, the vote may still have been saved. Repeating it is safe, because the server keeps one vote per member.
- **Results chart:** the ring is plain SVG, so `react-native-svg` can draw the same arcs from `getArcs`. A finger has no hover: a tap selects a slice, and a tap elsewhere clears it, as the web already does. The rows of the table are larger targets than a thin slice.
- **Motion:** the values in `src/motion/tokens.js` fit Reanimated (`withTiming` with `Easing.bezier`), and `LayoutAnimation` fits simple enter and exit changes. Animate the arcs with `useAnimatedProps`, from the old value and never from zero. Read the reduced-motion setting with `AccessibilityInfo.isReduceMotionEnabled()`.
- **Numbers:** `tabular-nums` becomes `fontVariant: ['tabular-nums']`.
- **Screen readers:** the slices use `aria-label`, which becomes `accessibilityLabel`. The status strip uses `role="status"`, which becomes `accessibilityLiveRegion` on Android and an announcement on iOS.
- **Clickable vs. read-only grammar on touch:** a phone has no hover and no cursor, so shape and elevation are the only cues. Keep the same split: flat, borderless `rounded-full` badges in a plain `View`, and bordered, slightly elevated `rounded-lg` / `rounded-xl` buttons in a `Pressable`, with opacity or scale feedback while pressed and a target of at least 44px (use `hitSlop` for small icons). Quiet actions show their surface only on hover on the web, so in an app they need a visible pressed state.
- **Scroll-to-top equivalence:** `history.scrollRestoration` and `window.scrollTo` do not exist. Call `ScrollView.scrollTo({ y: 0, animated: false })` when a screen gets focus (`useFocusEffect`) or is refreshed. React Navigation's `useScrollToTop` adds the usual scroll when the active tab is tapped again; by itself it does nothing on focus.
- **Verdict of a closed proposal:** `getProposalOutcome` is plain JavaScript and can be reused as is. Only the strip and the badge need native components.

## 6. Stage 4: delegation

- **Navigation:** the two links of the top bar (`הצעות`, `האצלת קול`) become bottom tabs in React Navigation, each with its own stack. A proposal stays inside the first tab. The link from a proposal to the delegation page switches tabs.
- **Live delegations:** `useDelegationStream` follows the same rules as the results. Pause when `AppState` leaves `active`, load first on return, and otherwise ask `GET /delegations/me` every 10 seconds. Ask for the list of candidates again only after a change, and never twice at the same time, as `refreshPeople` does.
- **Limits:** the server allows 5 delegation streams per user, counted separately from the live results. Close the connection of a tab that is not on the screen: in React Navigation a hidden tab stays mounted, so use `useIsFocused`.
- **Vote path:** `VotePathDiagram` is plain data in a list. On a phone use the compact vertical form of the web (one row per member, arrows pointing down), with `View` and `react-native-svg` for the dashed line. Nothing in it can be pressed.
- **Results table:** three number columns fit a 360px screen only with short headers (`בעצמם`, `דרך האצלה`, `סך הכול`). Test with a large system font; if it does not fit, show the two parts under the total.
- **List of delegators:** the dialog becomes a native bottom sheet that closes by dragging down and with the Android Back button. It must keep updating while it is open. Names and emails of others are private, so also hide the sheet in the app switcher. **Decide.**
- **Choosing a delegate:** use `FlatList` with a fixed search field, and close the keyboard on scroll. The web list scrolls inside its card; an app should scroll the whole screen. Show the email in every row, because names repeat.
- **Help tips:** every `?` opens on a tap on the web already. Use a small popover, not a system alert.
- **Weak network:** choosing a delegate twice is safe, because the server keeps one delegate per member. Keep the lock of `useDelegate`, and load again after an error.
- **Motion:** rows that glide after a search, and rows that open and close in the live dialog, become Reanimated layout transitions. Keep the durations of `motion/tokens.js`, and turn them off when `AccessibilityInfo.isReduceMotionEnabled()` is true.

## 7. History

| Stage | Date | Reviewed |
| --- | --- | --- |
| 1: login and session | 2026-12-31 | Retrospective review of `apiClient`, `AuthContext`, `recaptcha`, the forms, the route guards and the validation rules |
| 2: proposals | 2026-12-31 | Dashboard, proposal page, new proposal, server clock and refresh |
| Navigation after login and logout | 2026-12-31 | Route guards: always the clean dashboard |
| 3: voting and live results | 2026-12-31 | Voting card, live connection, results ring, motion tokens |
| 3: visual grammar and scroll position | 2026-12-31 | Badges, buttons, quiet actions, scroll to top |
| 3: verdict of closed proposals | 2027-01-01 | `getProposalOutcome`, the verdict strip and badge |
| 4: delegation | 2027-01-01 | Navigation, delegation page, live delegations, vote path, three-column results |
| 4: motion of the delegation page | 2027-01-01 | Gliding rows, live dialog rows, busy buttons, reduced motion |
