# Saved account switching

Implemented for the user's filled-account ↔ fresh-account workflow. Both live accounts are ordinary persisted accounts, without sample/test/demo mode or labels. The filled account has three subjects, nine folders, three subject notes, three textbook links, five tasks and three calendar events. Fresh starts empty. Switching does not copy, delete or reset either account. Credentials are handed over privately and never committed.

## Interface

Home shows account-name capsules below the greeting, with a check on the active account. Add account opens a native email/password dialog. Sign into each account once on the device, then select its capsule to switch. Existing sign-ins from before the feature may require signing in once again. Up to five signed-in accounts are supported. Expired sessions require another sign-in. The account order is stable, based on email.

Preserve the existing green hero, paper/charcoal capsule, 14px semibold labels, 44px targets and 16px inputs. Allow names and the group to wrap on narrow phones. Keep keyboard focus, Escape/Close, Show/Hide password, busy/disabled feedback and actionable retries. Never embed passwords or a privileged account bypass in the app. Normal accounts show only their own saved data.

## Authentication and account boundaries

Better Auth's installed multi-session plugin provides signed HttpOnly device cookies. GET `/api/auth/multi-session/list-device-sessions` returns valid saved sign-ins; POST `/api/auth/multi-session/set-active` switches only with the corresponding signed cookie. A token alone cannot select another account. Existing owner checks and Origin protection remain authoritative. The interface keeps returned session tokens only in memory, never in URLs or browser storage.

Successful sign-in/switch performs a full document navigation, and the dashboard layout is keyed by authenticated user ID. Other tabs receive a storage/BroadcastChannel account-change signal, unmount previous-account components and reload. Restored bfcache pages reload. Failed/lost mutations recheck the current session; if identity cannot be confirmed the document reloads rather than retaining a stale account view. Existing note-draft recovery and server-authoritative timers remain intact; switching never transfers or ends another account's timer.

Sign out all accounts clears saved sign-ins on this device while leaving other devices signed in. Password changes and session expiry retain existing policies. No new environment secrets are required.

## Verification

Chrome and WebKit checks on 3 December passed Add account, invalid-password retention, switching both ways, private-data isolation, timer preservation, cross-tab clearing, failed switching, a successful sign-in with an unreadable response, expiry and sign-out. Layouts passed 320/390/768/1440px, both themes, 44px controls and Escape dismissal without runtime errors; phone screenshots were reviewed. Physical iPhone/PWA persistence remains a device check.

`npm run test:accounts` covers signed-cookie proof, Origin protection, owner isolation, timer preservation, expiry, sign-out and separate-device independence. The existing auth regression covers hashes, duplicate emails, copied-session revocation, forged/expired sessions and rate limits; its protected-page check recognizes Next's validated streamed redirects as well as HTTP redirects. Test accounts are isolated locally and cleaned by their generated owner IDs. The two requested live accounts were provisioned separately through normal signup and owner-scoped APIs.

Final verification — 5 December 2026: saved-account API regressions, the existing authentication suite, TypeScript and the isolated production build passed. Both provisioned live-account sign-ins were rechecked; the filled account has three subjects and Fresh has zero.
