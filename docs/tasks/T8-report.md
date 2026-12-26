# T8 report: Accounts and groups

Built in the combined T8–T11 run (`docs/tasks/T8-T11.md`), under one approval.

**I have not seen these pages in a browser.** I can't open one. `npm run build` proves the code compiles; it doesn't show how the pages look or behave. Please click through them before relying on this.

## What I built

**Shared pieces (used by every page from now on):**

| File | What it does |
|---|---|
| `client/src/lib/api.js` | Still the only place that calls `fetch`. New: `setLoggedOutHandler(fn)`. When any request gets **401 with code `NOT_LOGGED_IN`**, the handler runs |
| `client/src/lib/format.js` | `formatPaise(268366)` → `₹2,683.66`, from whole numbers with Indian commas (`Intl.NumberFormat('en-IN')`). `formatDate('2026-12-20')` → `20 Dec 2026`, by splitting the text; no `Date`, so no time zone can move the day |
| `client/src/lib/useLoad.js` | `useLoad(path)` returns `{ status, data, error, refresh, retry }`. An older answer is ignored when the page is left or the path changes. `refresh()` (after a change) keeps the current data on screen until the new answer arrives. `retry()` ("Try again") shows loading again. `combineLoads(...)` treats several loads as one |
| `client/src/auth/AuthContext.jsx` | The one place for the logged-in user. It calls `GET /auth/me` once at the start and provides `login`, `register` and `logout`. It registers the logged-out handler, so a 401 anywhere sets the user to `null` |
| `client/src/components/RequireAuth.jsx` | While `/auth/me` runs, it shows "Loading…". With no user, it sends you to `/login` and remembers the page you wanted. A 401 in the middle of using the app therefore lands you on the login page, and after logging in you come back |
| `client/src/components/ui.jsx` | `Button` (disabled while busy, with text such as "Logging in…"); `Field` (visible label, error next to it linked by `aria-describedby`, optional hint); `FormError` (`role="alert"`); `Notice` (`role="status"`); `LoadState` (loading / error with "Try again" / empty with a hint / data); `Amount` (right-aligned, `tabular-nums`, no wrapping); `PageTitle` |
| `client/src/index.css` | A teal `:focus-visible` outline on every control |

**Pages:**
- **`/login` and `/register`** (`pages/Login.jsx`, `Register.jsx`):
  - labelled fields, with the server's field errors shown next to each and its message in an alert;
  - a link to each other, which keeps the "page you wanted";
  - someone already logged in is sent straight on;
  - the button is disabled while the request runs.
- **The header** (`components/Layout.jsx`): PoolLedger, Groups, Inbox, Import, the person's name and "Log out".
  - On a phone the links wrap onto their own line under the name, so nothing scrolls sideways.
  - A long name is cut short (`truncate`, full name in `title`).
  - The current page is underlined and bold as well as coloured, so colour isn't the only signal.
- **`/`** (`pages/Groups.jsx`): my groups with their member names, in all four states. When empty, it says "You are not in a group yet. Create one below, or join one with an invite code from a friend." Below are a **Create a group** form and a **Join a group** form, and after either one the group opens.
- **`/groups/:id`** (`pages/Group.jsx`): a link back to all groups, the name, the members, and the invite code with **Copy**. "Invite code copied." is announced, or "Could not copy. Select the code and copy it by hand." when the clipboard isn't available (it needs https or localhost). Balances come in T10.
- **Routes** (`App.jsx`): `/login` and `/register` are public, everything else sits inside `RequireAuth`, and unknown paths get `NotFound`. `main.jsx` wraps the app in `AuthProvider`.

## Decisions I made

1. **Only a 401 with code `NOT_LOGGED_IN` logs you out.** A wrong password (401 `INVALID_CREDENTIALS`) stays on the form and shows its message.
2. **Logout clears the user even if the request fails** (for example the network is down), so private pages stop showing on that screen. If the server never cleared the cookie, the next visit would be logged in again.
3. **If `/auth/me` can't reach the server at the start**, the app treats you as logged out and shows the login page. Trying to log in then shows "Could not reach the server".
4. **Field errors show the server's text as it is** (for example "must be at least 8 characters"), next to the field's label.
5. **`noValidate` on forms:** the browser's own pop-up checks are off, so all errors come from the server in one consistent place.
6. **The group page also has a link back to "All groups".**

## Not done

- **The starter `Status` page was taken out of the routes, but the file `client/src/pages/Status.jsx` still exists.** Deleting a file needs a command that isn't in the approved list, and I should have asked for one in the plan, as I noted after the last run. **Please delete `client/src/pages/Status.jsx`.** Nothing imports it.

## What could still go wrong

1. **Unseen layout.** Spacing, wrapping at 360px and colours have not been checked visually.
2. **The clipboard** is unavailable on plain-HTTP hosts other than localhost; the fallback message covers that.
3. **Server messages like "is required"** read a little terse next to a label; they're the server's words.
4. **No client tests** exist, and adding a test package is ruled out, so client behaviour is checked only by reading and building.

## Checks

`npm run lint`

```
> poolledger@0.1.0 lint
> eslint .
```

`npm run build`

```
vite v8.4.6 building client environment for production...
✓ 105 modules transformed.
dist/index.html                   0.45 kB │ gzip:  0.29 kB
dist/assets/index-DOrHfios.css   11.12 kB │ gzip:  3.20 kB
dist/assets/index-XJl6pqOj.js   268.93 kB │ gzip: 85.17 kB
✓ built in 696ms
```

`npm test`

```
 Test Files  10 passed (10)
      Tests  108 passed (108)
```
