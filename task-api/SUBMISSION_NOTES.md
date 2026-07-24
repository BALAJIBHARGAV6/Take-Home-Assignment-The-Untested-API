# Submission Notes

## `PATCH /tasks/:id/assign` — design decisions

- **Validation:** `assignee` must be a non-empty string after trimming.
  Whitespace-only input (`"   "`) is rejected with a 400 — an "assignee" that
  is invisible isn't meaningfully different from no assignee at all, and
  silently accepting it would let a task look assigned in the UI while
  actually being unowned.
- **Already-assigned tasks:** I allow re-assignment (overwriting the current
  assignee) rather than rejecting the request with a 409. The assignment
  brief doesn't mention needing an explicit "unassign" or "reassign"
  endpoint, and in most task trackers reassigning is a normal, frequent
  action — blocking it would just force callers to unassign first for no
  real benefit. If this needs an audit trail (who assigned it before, when)
  that would be a separate feature.
- **Storage:** I store `assignee` as a plain string field on the task rather
  than validating it against a list of known users, since there's no user
  model anywhere else in this codebase (no `/users` endpoint, no auth). Given
  the current scope, a free-text name matches everything else in the API.
- **Order of checks:** validation runs before the existence check (400 before
  404), matching the pattern already used in `PUT /tasks/:id`.

## What I'd test next with more time

- Concurrent request handling — the in-memory store isn't thread-safe in any
  meaningful sense here since Node is single-threaded, but I'd still want a
  test asserting that two rapid updates to the same task don't produce a
  torn write.
- Malformed JSON bodies / wrong `Content-Type` — right now a bad `Content-Type`
  header would presumably be caught by `express.json()`, but there's no test
  confirming the app returns a clean 400 rather than a 500.
- Boundary values for pagination (`limit=0`, negative `page`, huge `limit`) —
  `parseInt(page) || 1` means `page=0` or `page=-5` both fall back to `1`
  today, which may or may not be intended.
- `getStats` behavior when `dueDate` is an invalid string that slipped past
  validation somehow (defensive test, low priority).

## What surprised me in the codebase

- The pagination bug (Bug 2) is the kind of thing that's invisible in casual
  manual testing — if you don't have more than one page of tasks, you'd
  never notice page 1 is silently wrong.
- `completeTask` (Bug 3) resetting priority looked, at first glance, like it
  might be intentional ("done tasks don't need urgency anymore"), but nothing
  in the API docs or task shape says priority should change on completion,
  and it would quietly break anything relying on priority for historical
  reporting. I treated it as unintentional but flagged the ambiguity rather
  than assuming.
- There's no persistence layer at all — the store is a plain in-memory array
  that resets on restart. Fine for this exercise, but worth calling out
  explicitly before this goes anywhere near production.

## Questions I'd ask before shipping this to production

1. Is the in-memory store intentional for now (e.g., a Postgres layer is
   planned next), or does this need persistence before it ships?
2. Should `assignee` reference a real user/account system, or is free-text
   fine long-term?
3. Is there an expected max `limit` for pagination, to avoid someone passing
   `limit=1000000`?
4. Was the `completeTask` priority reset (Bug 3) intentional? I don't want to
   "fix" a bug that's actually a product decision I'm not aware of.
