# Bug Report

## Bug 1: `getByStatus` does a substring match instead of an exact match

**Where:** `src/services/taskService.js`, `getByStatus`:
```js
const getByStatus = (status) => tasks.filter((t) => t.status.includes(status));
```

**Expected:** `GET /tasks?status=in_progress` should return only tasks whose
status is exactly `in_progress`.

**Actual:** `String.prototype.includes()` is a substring check, not equality.
So a query of `?status=in` matches `in_progress`, and `?status=do` matches
both `todo` and `done`. Any status value that happens to be a substring of
another valid status silently returns the wrong tasks.

**How I found it:** Writing a unit test that queried `getByStatus('in')`
against a mix of `todo` and `in_progress` tasks and asserting zero results —
it returned one. See `tests/taskService.test.js` ("does not substring-match
an unrelated status query"), which fails against the current code.

**Fix:** Use exact equality: `tasks.filter((t) => t.status === status)`.
(Not fixed in this submission — see Bug 2 for the one I did fix.)

---

## Bug 2: Pagination offset is off by one page (FIXED)

**Where:** `src/services/taskService.js`, `getPaginated`:
```js
const getPaginated = (page, limit) => {
  const offset = page * limit;   // bug
  return tasks.slice(offset, offset + limit);
};
```

**Expected:** `GET /tasks?page=1&limit=10` (page is 1-indexed, per the route
handler's default of `pageNum = parseInt(page) || 1`) should return the
*first* 10 tasks.

**Actual:** With `offset = page * limit`, page 1 returns tasks 11–20, and the
first 10 tasks are never reachable through the paginated endpoint at all.

**How I found it:** Unit test `getPaginated(1, 10)` on a list of 25 tasks
expected `Task 1` as the first result; it returned `Task 11` instead.

**Fix:** `const offset = (page - 1) * limit;`. Applied in this submission —
tests in both `taskService.test.js` and `tasks.routes.test.js` (`paginates
results`) now pass.

---

## Bug 3: `completeTask` silently resets `priority` to `'medium'`

**Where:** `src/services/taskService.js`, `completeTask`:
```js
const updated = {
  ...task,
  priority: 'medium',   // bug — overwrites whatever priority was set
  status: 'done',
  completedAt: new Date().toISOString(),
};
```

**Expected:** Marking a task complete should only change `status` and
`completedAt`. A `high`-priority task shouldn't lose that fact just because
it's done (this matters if anything downstream reports on "high-priority
work completed this week," for example).

**Actual:** Every task's priority is force-reset to `medium` on completion,
regardless of its original priority.

**How I found it:** Unit test creating a `high`-priority task, completing it,
then asserting `priority === 'high'` — it came back `medium`.

**Fix:** Drop the `priority: 'medium'` line entirely so the spread preserves
the original value. (Not fixed in this submission, per the assignment's "you
don't have to fix them all" — I fixed Bug 2 instead since it affects an
existing, documented API contract (pagination) more directly than a field
that isn't in active use elsewhere yet.)
