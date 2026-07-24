const request = require('supertest');
const app = require('../src/app');
const taskService = require('../src/services/taskService');

describe('/tasks routes (integration)', () => {
  beforeEach(() => {
    taskService._reset();
  });

  describe('POST /tasks', () => {
    test('creates a task (happy path)', async () => {
      const res = await request(app).post('/tasks').send({ title: 'Write tests' });

      expect(res.status).toBe(201);
      expect(res.body.title).toBe('Write tests');
      expect(res.body.status).toBe('todo');
      expect(res.body.id).toBeDefined();
    });

    test('rejects a missing title', async () => {
      const res = await request(app).post('/tasks').send({ description: 'no title' });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/title/i);
    });

    test('rejects an invalid status', async () => {
      const res = await request(app).post('/tasks').send({ title: 'A', status: 'bogus' });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/status/i);
    });

    test('rejects an invalid dueDate', async () => {
      const res = await request(app).post('/tasks').send({ title: 'A', dueDate: 'not-a-date' });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/dueDate/i);
    });
  });

  describe('GET /tasks', () => {
    test('lists all tasks (happy path)', async () => {
      await request(app).post('/tasks').send({ title: 'A' });
      await request(app).post('/tasks').send({ title: 'B' });

      const res = await request(app).get('/tasks');
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
    });

    test('returns an empty array when there are no tasks', async () => {
      const res = await request(app).get('/tasks');
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });

    test('filters by exact status', async () => {
      await request(app).post('/tasks').send({ title: 'A', status: 'todo' });
      await request(app).post('/tasks').send({ title: 'B', status: 'in_progress' });

      const res = await request(app).get('/tasks?status=in_progress');
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].title).toBe('B');
    });

    test('paginates results', async () => {
      for (let i = 1; i <= 15; i++) {
        await request(app).post('/tasks').send({ title: `Task ${i}` });
      }

      const res = await request(app).get('/tasks?page=1&limit=10');
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(10);
      expect(res.body[0].title).toBe('Task 1');
    });
  });

  describe('GET /tasks/stats', () => {
    test('returns counts by status plus overdue', async () => {
      await request(app).post('/tasks').send({ title: 'A', status: 'todo' });
      await request(app)
        .post('/tasks')
        .send({ title: 'B', status: 'todo', dueDate: '2020-01-01T00:00:00.000Z' });

      const res = await request(app).get('/tasks/stats');
      expect(res.status).toBe(200);
      expect(res.body.todo).toBe(2);
      expect(res.body.overdue).toBe(1);
    });
  });

  describe('PUT /tasks/:id', () => {
    test('updates an existing task (happy path)', async () => {
      const create = await request(app).post('/tasks').send({ title: 'A' });

      const res = await request(app).put(`/tasks/${create.body.id}`).send({ title: 'A v2' });
      expect(res.status).toBe(200);
      expect(res.body.title).toBe('A v2');
    });

    test('returns 404 for an unknown id', async () => {
      const res = await request(app).put('/tasks/does-not-exist').send({ title: 'x' });
      expect(res.status).toBe(404);
    });

    test('rejects an invalid priority', async () => {
      const create = await request(app).post('/tasks').send({ title: 'A' });

      const res = await request(app)
        .put(`/tasks/${create.body.id}`)
        .send({ priority: 'urgent' });
      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /tasks/:id', () => {
    test('deletes an existing task (happy path)', async () => {
      const create = await request(app).post('/tasks').send({ title: 'A' });

      const res = await request(app).delete(`/tasks/${create.body.id}`);
      expect(res.status).toBe(204);

      const getRes = await request(app).get('/tasks');
      expect(getRes.body).toHaveLength(0);
    });

    test('returns 404 for an unknown id', async () => {
      const res = await request(app).delete('/tasks/does-not-exist');
      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /tasks/:id/complete', () => {
    test('marks a task done (happy path)', async () => {
      const create = await request(app).post('/tasks').send({ title: 'A' });

      const res = await request(app).patch(`/tasks/${create.body.id}/complete`);
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('done');
      expect(res.body.completedAt).not.toBeNull();
    });

    test('returns 404 for an unknown id', async () => {
      const res = await request(app).patch('/tasks/does-not-exist/complete');
      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /tasks/:id/assign', () => {
    test('assigns a task to a user (happy path)', async () => {
      const create = await request(app).post('/tasks').send({ title: 'A' });

      const res = await request(app)
        .patch(`/tasks/${create.body.id}/assign`)
        .send({ assignee: 'Priya' });

      expect(res.status).toBe(200);
      expect(res.body.assignee).toBe('Priya');
      expect(res.body.id).toBe(create.body.id);
    });

    test('returns 404 for an unknown id', async () => {
      const res = await request(app)
        .patch('/tasks/does-not-exist/assign')
        .send({ assignee: 'Priya' });

      expect(res.status).toBe(404);
    });

    test('rejects a missing assignee', async () => {
      const create = await request(app).post('/tasks').send({ title: 'A' });

      const res = await request(app).patch(`/tasks/${create.body.id}/assign`).send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/assignee/i);
    });

    test('rejects an empty-string assignee', async () => {
      const create = await request(app).post('/tasks').send({ title: 'A' });

      const res = await request(app)
        .patch(`/tasks/${create.body.id}/assign`)
        .send({ assignee: '   ' });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/assignee/i);
    });

    test('allows reassigning an already-assigned task', async () => {
      const create = await request(app).post('/tasks').send({ title: 'A' });
      await request(app).patch(`/tasks/${create.body.id}/assign`).send({ assignee: 'Priya' });

      const res = await request(app)
        .patch(`/tasks/${create.body.id}/assign`)
        .send({ assignee: 'Rohit' });

      expect(res.status).toBe(200);
      expect(res.body.assignee).toBe('Rohit');
    });
  });
});
