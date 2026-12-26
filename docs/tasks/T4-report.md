# T4 report: Models, accounts and groups

## What changed

| File | Change |
|---|---|
| `server/src/models/User.js` | New. `name`, `email` (unique, lower-cased, trimmed), `passwordHash` |
| `server/src/models/Group.js` | New. `name`, `inviteCode` (unique), `members` (in joining order, indexed), `createdBy` |
| `server/src/utils/session.js` | New. Cookie name, shared 7-day lifetime, cookie options, `signToken`, `verifyToken` (HS256 only) |
| `server/src/utils/dbErrors.js` | New. `isDuplicateKeyError(err)`, used by both services (not in the plan; see below) |
| `server/src/middleware/requireAuth.js` | New. Valid cookie: sets `req.userId`. Otherwise: 401 `NOT_LOGGED_IN` |
| `server/src/services/auth.service.js` | New. `register` (409 on duplicate key), `login` (same answer and timing for unknown email and wrong password), `getUser` |
| `server/src/services/group.service.js` | New. `createGroup`, `listGroups`, `getGroup`, `joinGroup`, `findGroupForMember` |
| `server/src/controllers/auth.controller.js` | New. Zod schemas and the register / login / logout / me handlers |
| `server/src/controllers/group.controller.js` | New. Zod schemas and the create / list / view / join handlers |
| `server/src/routes/auth.routes.js`, `group.routes.js` | New. Only `/me` and the group router use `requireAuth` |
| `server/src/app.js` | Mounts `/api/auth` and `/api/groups` before `notFound` |
| `server/test/api/t4-auth-groups.test.js` | Removed both `.skip`. Nothing else changed |

## Decisions

**Agreed with Anugya (plan approved):**
1. Passwords are 8–72 characters **and** at most 72 bytes in UTF-8, because bcrypt ignores what comes after 72 bytes.
2. The session lasts 7 days for both the cookie (`maxAge`) and the token (`expiresIn`), from one constant.
3. Invite codes are 8 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no 0/O/1/I), made with `crypto.randomInt` and accepted in any case. If a code collides, it tries again, up to 3 times.
4. User and group names are 1–60 characters after trimming. Emails are at most 254 characters.
5. bcrypt cost 10.
6. An unknown email is compared against a dummy hash, so it takes as long as a wrong password.
7. Logout always returns 204.
8. `/me` for a deleted user returns 401 `NOT_LOGGED_IN`.
9. `joinGroup` uses `{ returnDocument: 'after' }`, not the deprecated `{ new: true }`. No deprecation warning appears in the test output.

**How the brief's rules are met:**
- **Repeated email:** there is no "check first" step. `User.create` runs, and MongoDB's duplicate-key error (11000) becomes 409 `EMAIL_TAKEN`. This holds even when two sign-ups arrive together.
- **Joining:** a single `findOneAndUpdate` with `$addToSet`. Joining twice adds nobody twice, and two people joining at once are both kept (tested).
- **The login check** is on `/me` and on the group router, not on all of `/api`, so an unknown route still returns 404.
- **"Find this group if I am a member, otherwise 404"** lives only in `findGroupForMember`. It's one query, `{ _id, members: userId }`. A stranger gets the same 404 as for a group that doesn't exist. T6 and T7 should call it.
- **What leaves the server:** only `{ id, name, email }` for the logged-in user, and only `{ id, name }` for group members. The password hash and other people's emails never leave.

**Decided on my own:**
- **`utils/dbErrors.js`**, a one-line helper. Both services needed the "duplicate key" check, so the number 11000 lives in one place.
- **Login checks only that the password isn't empty**, not 8–72 characters. A short password at login simply fails as a wrong password.
- **Group list order:** groups are listed in the order they were created (`sort({ _id: 1 })`).
- **Error messages:** `"Please log in."`, `"The email or password is not right."`, `"An account with this email already exists."`, `"Group not found."` and `"No group has that invite code."`

## Security review

The Security Reviewer read the whole change. It found **no critical, high or medium issues**, rated the overall risk **low**, and confirmed these as fine:
- the cookie flags;
- HS256 only;
- the same login answer and timing;
- NoSQL operator injection is blocked by `z.string()`;
- the membership checks and 404s;
- members are shown by name only;
- no secrets in the change.

Its four low or info findings, checked against the code:

1. **Logout does not end the token (low).** A token copied before logout keeps working until it expires (up to 7 days). This is true, and it's how stateless JWTs work. **Not changed.** Listed under "What could still go wrong". The fix, if wanted later, is a `tokenVersion` on the user that is checked on every request.
2. **`isValidObjectId` might accept 12-character strings and cause a 500 (low, medium confidence).** I checked the installed versions: Mongoose 9.13.6 calls bson 7.4.0, whose `ObjectId` only accepts a 24-character hex string (`node_modules/bson/lib/bson.mjs:2748-2756`). So `abcdefghijkl` is rejected and gets a 404. **Doesn't apply here; not changed.** If Mongoose is ever downgraded, `mongoose.isObjectIdOrHexString` is the version-proof choice.
3. **Invite codes never expire (info).** Rotating codes and removing members are out of scope. **Not changed.**
4. **The login password has no maximum length (info).** The 200kb body limit applies, and bcrypt only reads 72 bytes, so the cost is negligible. **Not changed.** Adding `.max(72)` would only be for tidiness.

## What could still go wrong

1. **A stolen token works until it expires**, even after logout (see finding 1).
2. **No rate limiting** on `/login` or `/join`, so passwords and invite codes can be guessed at the speed of the server. It's out of scope; listed for "Future work" in the README.
3. **An invite code that has been forwarded** lets anyone join for good, because there's no way to remove members (out of scope).
4. **Sign-up reveals that an email has an account** through 409 `EMAIL_TAKEN`. The tests and the brief require this.
5. **Indexes:** if a database already holds duplicate emails or invite codes, Mongoose can't build the unique index, and duplicates would no longer be refused. That's not a problem on a fresh database.
6. **Production secret:** `env.js` requires a `JWT_SECRET` of 32+ characters but can't stop someone reusing the test value from `vitest.config.js`. Generate a fresh one with `npm run setup`.
7. **A deleted user's token** still passes `requireAuth` on group routes, but every group query filters by membership, so it sees nothing. `/me` returns 401.

## Test output

Before writing the code, with both `.skip` removed: `Test Files  1 failed (1)`, `Tests  15 failed (15)`.

After the accounts part only: `Tests  5 failed | 10 passed (15)`. The failures were the four group tests and "refuses a missing or fake login cookie", which calls `/api/groups`.

`npm test -- t4`

```
> poolledger@0.1.0 test
> npm run test --workspace server t4

> @poolledger/server@0.1.0 test
> vitest run t4

 RUN  v5.1.2 D:/Frigga/server

 Test Files  1 passed (1)
      Tests  15 passed (15)
   Start at  13:11:20
   Duration  8.68s (tests 75%, import 24%, transform 1%)
```

`npm test` (full suite)

```
 Test Files  5 passed | 5 skipped (10)
      Tests  69 passed | 38 skipped (107)
   Start at  13:11:32
   Duration  8.63s (import 64%, tests 33%, transform 2%, worker 1%)
```

The 38 skipped tests are T5–T7.

`npm run lint`

```
> poolledger@0.1.0 lint
> eslint .
```

(no problems)

No code changed after these runs: the security review led to no code changes.

Nothing was committed.
