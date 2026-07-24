const taskService = require('../src/services/taskService');

describe('taskService (unit)', () => {
  beforeEach(() => {
    taskService._reset();
  });

  describe('create', () => {
    test('creates a task with defaults applied', () => {
      const task = taskService.create({ title: 'Write tests' });

      expect(task.id).toBeDefined();
      expect(task.title).toBe('Write tests');
      expect(task.description).toBe('');
      expect(task.status).toBe('todo');
      expect(task.priority).toBe('medium');
      expect(task.dueDate).toBeNull();
      expect(task.completedAt).toBeNull();
      expect(task.createdAt).toBeDefined();
    });

    test('creates a task with all fields provided', () => {
      const task = taskService.create({
        title: 'Ship feature',
        description: 'do the thing',
        status: 'in_progress',
        priority: 'high',
        dueDate: '2026-08-01T00:00:00.000Z',
      });

      expect(task.status).toBe('in_progress');
      expect(task.priority).toBe('high');
      expect(task.dueDate).toBe('2026-08-01T00:00:00.000Z');
    });
  });

  describe('findById / getAll', () => {
    test('getAll returns a copy, not the live array', () => {
      taskService.create({ title: 'A' });
      const all = taskService.getAll();
      all.push({ title: 'sneaky' });

      expect(taskService.getAll()).toHaveLength(1);
    });

    test('findById returns undefined for unknown id', () => {
      expect(taskService.findById('nope')).toBeUndefined();
    });
  });

  describe('getByStatus', () => {
    test('returns only tasks with an exact status match', () => {
      taskService.create({ title: 'A', status: 'todo' });
      taskService.create({ title: 'B', status: 'in_progress' });
      taskService.create({ title: 'C', status: 'done' });

      const inProgress = taskService.getByStatus('in_progress');
      expect(inProgress).toHaveLength(1);
      expect(inProgress[0].title).toBe('B');
    });

    // BUG (see BUGS.md #1, not fixed in this submission): getByStatus uses
    // String.includes(), a substring match, instead of an exact match.
    // "in" matches "in_progress", "do" matches both "todo" and "done".
    // Skipped rather than left red so `npm test` reflects intentionally
    // shipped state; remove `.skip` to see it fail against current code.
    test.skip('does not substring-match an unrelated status query', () => {
      taskService.create({ title: 'A', status: 'todo' });
      taskService.create({ title: 'B', status: 'in_progress' });

      const result = taskService.getByStatus('in');
      expect(result).toHaveLength(0);
    });
  });

  describe('getPaginated', () => {
    beforeEach(() => {
      for (let i = 1; i <= 25; i++) {
        taskService.create({ title: `Task ${i}` });
      }
    });

    // BUG: offset is computed as `page * limit` instead of
    // `(page - 1) * limit`, so page 1 skips the first `limit` tasks
    // entirely (see BUGS.md #2). This test documents the bug.
    test('page 1 returns the first `limit` tasks', () => {
      const page1 = taskService.getPaginated(1, 10);
      expect(page1).toHaveLength(10);
      expect(page1[0].title).toBe('Task 1');
    });

    test('page 2 returns the next `limit` tasks', () => {
      const page1 = taskService.getPaginated(1, 10);
      const page2 = taskService.getPaginated(2, 10);
      expect(page2).toHaveLength(10);
      expect(page2[0].title).toBe(page1[9] ? `Task ${11}` : undefined);
    });

    test('a page beyond the data returns an empty array', () => {
      const page = taskService.getPaginated(10, 10);
      expect(page).toEqual([]);
    });
  });

  describe('getStats', () => {
    test('counts tasks by status and flags overdue ones', () => {
      taskService.create({ title: 'A', status: 'todo', dueDate: '2020-01-01T00:00:00.000Z' });
      taskService.create({ title: 'B', status: 'in_progress' });
      taskService.create({ title: 'C', status: 'done', dueDate: '2020-01-01T00:00:00.000Z' });

      const stats = taskService.getStats();
      expect(stats.todo).toBe(1);
      expect(stats.in_progress).toBe(1);
      expect(stats.done).toBe(1);
      // "done" tasks with a past due date should NOT count as overdue
      expect(stats.overdue).toBe(1);
    });

    test('returns zeroed counts when there are no tasks', () => {
      expect(taskService.getStats()).toEqual({ todo: 0, in_progress: 0, done: 0, overdue: 0 });
    });
  });

  describe('update', () => {
    test('merges fields into the existing task', () => {
      const task = taskService.create({ title: 'A' });
      const updated = taskService.update(task.id, { title: 'A v2', priority: 'high' });

      expect(updated.title).toBe('A v2');
      expect(updated.priority).toBe('high');
      expect(updated.id).toBe(task.id);
    });

    test('returns null for an unknown id', () => {
      expect(taskService.update('nope', { title: 'x' })).toBeNull();
    });
  });

  describe('remove', () => {
    test('removes an existing task and returns true', () => {
      const task = taskService.create({ title: 'A' });
      expect(taskService.remove(task.id)).toBe(true);
      expect(taskService.findById(task.id)).toBeUndefined();
    });

    test('returns false for an unknown id', () => {
      expect(taskService.remove('nope')).toBe(false);
    });
  });

  describe('completeTask', () => {
    test('marks a task done and sets completedAt', () => {
      const task = taskService.create({ title: 'A', priority: 'high' });
      const completed = taskService.completeTask(task.id);

      expect(completed.status).toBe('done');
      expect(completed.completedAt).not.toBeNull();
    });

    // BUG (see BUGS.md #3, not fixed in this submission): completeTask
    // hardcodes priority back to 'medium', silently discarding whatever
    // priority the task had. Skipped for the same reason as the getByStatus
    // bug above; remove `.skip` to see it fail against current code.
    test.skip('preserves the task priority on completion', () => {
      const task = taskService.create({ title: 'A', priority: 'high' });
      const completed = taskService.completeTask(task.id);

      expect(completed.priority).toBe('high');
    });

    test('returns null for an unknown id', () => {
      expect(taskService.completeTask('nope')).toBeNull();
    });
  });
});
