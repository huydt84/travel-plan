# Group trip features

Running late, settling up, the day map, the Leader assistant and offline access. The choices below were made by the product owner on 2027-01-02. Live updates and push alerts were left out on purpose: the group travels together and talks directly or through a messaging app.

## Decisions

| Topic | Decision |
| --- | --- |
| Running late | Use free time first, then shorten flexible activities before the next fixed one, to no less than half. If that is not enough, name the fixed activity at risk and let people skip stops. Always show before and after first. |
| Who may shift the day | Any Member, with preview, undo and an audit entry. This does not let Members edit anything else. |
| Fixed times | Guessed from the type: Transit, Show, Reservation and FlightBooking are fixed. Each activity can override it in the editor or with `fixedTime` in an import. |
| Day map | Leaflet with OpenStreetMap. Pins come from saved coordinates and from coordinates inside Google Maps links; stops without a location are listed. |
| Cost split | Equal shares among the ticked people, everyone by default. Expenses recorded before this count as shared by everyone. |
| Who records expenses | Every Member, and they manage their own. The Leader and approved Members manage all. Members see names, never email addresses. |
| Assistant | On for every Leader, 10 requests a day and 40 a week, adjustable per person. Leaders reach only trips they lead. |
| Offline | The last opened trip only, view-only, refreshed on every online open, without expenses. Signing out deletes it. |

## Where each rule lives

- **Running late**: `lib/schedule-delay.mjs` computes the new day for the preview and for the write. `lib/schedule-delay-store.mjs` rejects a write when the plan changed after the preview, and an undo when the schedule was edited after the shift.
- **Settling up**: `settleExpenses` in `lib/expense-money.mjs` is the only place that computes balances and payments. No rows in `activity_expense_shares` means everyone shares the expense, including Members added later.
- **Day map**: `lib/day-map.mjs` reads coordinates without contacting Google. Short links such as `maps.app.goo.gl` contain none, so those stops are listed as missing. Map images come from OpenStreetMap's public servers, which suits a small group; switch provider before wider use.
- **Leader assistant**: `assistant_effective_policy` enforces the limits and `execute_assistant_action_with_membership` checks leadership again at approval, both in `migrations/1800000017000_leader-assistant.mjs`. `lib/v1/context.mjs` limits what the assistant can read. Shared place collections stay with admins.
- **Offline**: see below.

## Offline copy

`components/TripTracker.jsx` saves the plan two seconds after it settles. `lib/offline-trip.mjs` stores it, the `/offline` page and the files that page needs in one browser cache. `public/sw.js` opens that page when a page request fails or takes more than eight seconds. It never touches API requests, so an online page always shows live data.

- The `/offline` page is fetched without cookies, so the saved page holds nothing about the account.
- `signOut` in `lib/auth-client.mjs` deletes the cache. So does the sign-in screen, which covers an expired session, and the screen for people without trips.
- Someone removed from a trip keeps what was saved until they next open the app online.
- Safari may delete saved data for sites not opened for about a week. Opening the trip online shortly before leaving is enough.

Development pages cannot start offline because they wait for the hot-reload connection. `bun run test:offline` therefore builds the app and opens the saved copy from a production server with the network off. `tests/e2e/offline.spec.mjs` covers saving and signing out. Other browser tests block the worker in `playwright.config.mjs`.
