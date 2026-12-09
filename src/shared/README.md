# Shared with the server

Exact copies of Rae Hub's `supabase/functions/_shared/` files: `recurrenceRules.ts`,
`notificationText.ts` and `timezone.ts`. The server job uses the originals; the calendar's screens
use these, so the calendar still builds and runs on its own.

Don't edit them here: change the original in the hub, then copy it over. The hub's tests
(`supabase/functions/_shared/calendarCopies.test.ts`) fail while a copy differs.
