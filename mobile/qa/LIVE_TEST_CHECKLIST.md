# Live API acceptance checklist

Use only disposable accounts and an isolated store. Never paste credentials, OTPs,
cookies, reset tokens, entry codes, or signing secrets into this document or a
terminal command that will be retained in shell history.

## Safe preflight

- Run `node --experimental-strip-types qa/live-api.ts` with no QA variables.
- Confirm health passes and the production mutation guard reports `blocked`.
- Confirm `artifacts/live-api-result.json` contains statuses only.

## Verified authentication handoff

- Set `OMBOR_QA_LIVE=1`, `OMBOR_QA_EMAIL`, `OMBOR_QA_PHONE`, and
  `OMBOR_QA_PASSWORD` in the current process environment.
- Run the harness in an interactive terminal. It sends the signup OTP and then
  waits in the same process for the newly received six-digit code.
- Enter the code at the prompt. Do not restart the harness: restarting creates a
  new challenge and invalidates the handoff.
- Verify signup, cookie session, `/api/auth/me`, signout, and login pass.
- Clear every QA environment variable when finished.

The JSON result uses overall `status: "blocked"` whenever any required check is
not complete. `passed` is true only when every recorded check passes.

## Manual isolated-store acceptance

- Create a store and save its one-time entry code outside source control.
- Create manager and seller disposable accounts; test join request and invitation.
- Confirm owner can manage managers/sellers, manager can manage sellers only, and
  seller cannot see landing cost or stock mutation controls.
- Exercise token-order inventory search and sizes 33–44.
- Exercise pair stock, box stock, open box, retained-image edit, pair sale,
  confirmed box-opening sale, daily sales filtering, and allowed cancellation.
- Cancel all disposable sales and set all disposable stock to zero.
- Verify restart restores the session, signout clears it, and signout-all revokes it.

The current backend cannot complete password reset or migrated-account email
attachment because their start responses omit the challenge ID required by verify.
This is a documented server contract limitation; the APK does not invent a handle.
