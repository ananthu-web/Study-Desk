# Settings blueprint

Stage 7. A small, calm place to personalise the desk. Heading: "Your space, your way."

## What it contains

- **Appearance:** Light, Dark or System (unchanged; stored on the device).
- **Study timer** (saved to the account in `study_settings`):
  - Study block: 15, 25, 30, 45, 50, 60 or 90 minutes (default 45; the API accepts 5–180 whole minutes).
  - Break: 5, 10, 15, 20 or 30 minutes (default 10; the API accepts 1–60).
  - Daily study goal: 30 minutes to 8 hours (default 2 hours; the API accepts 15–720). Same value as Focus's "Edit daily goal".
  - Timezone: the saved study-day timezone, with a one-tap "Use this device's timezone".
  - One Save button, an Undo changes button and a four-second saved notice. Only changed fields are sent.
- **Your account:** name and email (email is read-only), Change name, Change password and Sign out.
  - Change name: 1–100 characters, trimmed, enforced on the server as well as the form.
  - Change password: current password, new password (8–128 characters, different from the current one) and confirmation, with a Show passwords toggle and a "Sign out my other devices" choice (on by default). Rate-limited to 5 tries a minute; this device stays signed in.
  - Forgot-password recovery by email is **not** available yet; the card says so honestly. It needs an email provider.
  - Changing the email address is not offered.

## When changes take effect

- Study and break lengths apply to the **next** session. A new session stores its lengths when it starts, so a running timer keeps its own length.
- Daily goal and timezone apply immediately. Time already recorded is kept.
- Focus and Home read the same settings: Focus shows "N min study · N min break", the idle clock and the next-session wording from them.

## States

Loading ("Opening your settings…"), offline (Save disabled with a message), failed save (draft kept, message and Try again), unchanged (Save disabled), preview (controls disabled with a labelled notice; nothing is saved).

## Verification

Type-check passed. Against a disposable database, 17 API checks passed: defaults, partial saves, goal and timezone still saving, rejection of out-of-range, fractional, string, unknown, empty and bad-timezone input, a new session using the saved length, a running timer keeping its length after a change, the next session using the new length, and signed-out 401. In Chrome at 390px a signed-in account changed study, break and goal, saved, and Focus then showed 25 min / 5 min and a 25:00 clock; light and dark layouts checked with no horizontal overflow. The disposable database and accounts were removed.

Account checks: 14 more API checks passed against a disposable database (wrong and too-short passwords rejected, password changed, this device kept, other device signed out, old password dead and new one working, name trimmed and saved, empty and 101-character names rejected, email change refused, signed-out refused). In Chrome at 390px a name change and a password change completed from the page and the shown name updated.

Responsive review: all sections checked at 320, 360, 390, 768, 1024 and 1440px with no horizontal overflow; 320px (study block and break stack) and desktop reviewed. On wide screens the fields and details are capped at 560px so they stay readable. Helper text is 13px and fields show a visible keyboard focus ring.

Not yet done: a physical iPhone check, and email-based recovery, verification and email changes (they need an email provider).

## UI rule alignment — 29 November 2026

The shared uppercase kicker now has an 11px base size, including the desktop Settings heading. Removed the older 340ms child-card fade and its stagger; Settings uses the existing shared 160ms sheet entrance (opacity .92 to 1, 4px movement) without hiding cards or animating them twice. Reduced motion continues to disable the entrance.

Targeted verification: Chrome and WebKit development previews passed at 320, 390, 801 and 1440px in light and dark mode: kicker at least 11px, shared 160ms entrance with .92 initial opacity and 4px movement, no child-card animation, no horizontal overflow, reduced motion disabled the entrance, and no browser runtime errors. Phone/light and desktop/dark screenshots reviewed. This check did not change account data; physical iPhone verification remains.


Typography refinement — 3 December 2026: follow [the shared typography hierarchy](typography-blueprint.md) for consistent page/section/card titles, readable supporting text, form labels and mobile wrapping. Preserve this section’s palette, layout, data and interactions.

Saved accounts — 5 December 2026: the action is labelled Sign out all accounts because it clears saved sign-ins on this device. Other devices remain signed in. See [account switching](account-switching-blueprint.md).

Copy adjustment — 5 December 2026: removed only the Settings subtitle “A few small choices for a more comfortable desk.” at the user’s request. Heading, controls and behaviour stay unchanged.
