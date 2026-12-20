const express = require('express');
const { all, get, run } = require('../db');

const router = express.Router();

const VALID_STATUSES = new Set(['todo', 'in_progress', 'done']);
const VALID_PRIORITIES = new Set(['low', 'medium', 'high']);

const TASK_SELECT = `
  SELECT
    t.id,
    t.title,
    t.description,
    t.status,
    t.priority,
    t.due_date,
    t.category_id,
    c.name AS category_name,
    c.color AS category_color,
    t.assignee_id,
    u.name AS assignee_name,
    u.email AS assignee_email,
    t.created_at,
    t.updated_at
  FROM tasks t
  LEFT JOIN categories c ON t.category_id = c.id
  LEFT JOIN users u ON t.assignee_id = u.id
`;

function parseOptionalId(value) {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : NaN;
}

// GET /api/tasks?status=&priority=&category_id=&search=
router.get('/', async (req, res, next) => {
  try {
    const { status, priority, category_id, search } = req.query;
    const conditions = [];
    const params = [];

    if (status && status !== 'all') {
      if (!VALID_STATUSES.has(status)) {
        return res.status(400).json({ error: 'Invalid status filter.' });
      }
      conditions.push('t.status = ?');
      params.push(status);
    }

    if (priority && priority !== 'all') {
      if (!VALID_PRIORITIES.has(priority)) {
        return res.status(400).json({ error: 'Invalid priority filter.' });
      }
      conditions.push('t.priority = ?');
      params.push(priority);
    }

    if (category_id && category_id !== 'all') {
      const catId = Number(category_id);
      if (!Number.isInteger(catId) || catId <= 0) {
        return res.status(400).json({ error: 'Invalid category_id filter.' });
      }
      conditions.push('t.category_id = ?');
      params.push(catId);
    }

    if (search && String(search).trim() !== '') {
      const pattern = `%${String(search).trim()}%`;
      conditions.push('(t.title LIKE ? OR t.description LIKE ?)');
      params.push(pattern, pattern);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      ${TASK_SELECT}
      ${whereClause}
      ORDER BY
        CASE t.status WHEN 'in_progress' THEN 0 WHEN 'todo' THEN 1 ELSE 2 END,
        CASE t.priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
        t.id DESC
    `;

    const rows = await all(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/tasks/:id
router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }
    const row = await get(`${TASK_SELECT} WHERE t.id = ?`, [id]);
    if (!row) {
      return res.status(404).json({ error: 'Task not found.' });
    }
    res.json(row);
  } catch (err) {
    next(err);
  }
});

// POST /api/tasks
router.post('/', async (req, res, next) => {
  try {
    const {
      title,
      description = '',
      status = 'todo',
      priority = 'medium',
      due_date = null,
      category_id = null,
      assignee_id = null,
    } = req.body || {};

    const cleanTitle = typeof title === 'string' ? title.trim() : '';
    if (!cleanTitle) {
      return res.status(400).json({ error: 'Task title is required.' });
    }
    if (!VALID_STATUSES.has(status)) {
      return res.status(400).json({ error: 'Status must be todo, in_progress, or done.' });
    }
    if (!VALID_PRIORITIES.has(priority)) {
      return res.status(400).json({ error: 'Priority must be low, medium, or high.' });
    }

    const catId = parseOptionalId(category_id);
    if (Number.isNaN(catId)) {
      return res.status(400).json({ error: 'category_id must be a positive integer or null.' });
    }
    const userId = parseOptionalId(assignee_id);
    if (Number.isNaN(userId)) {
      return res.status(400).json({ error: 'assignee_id must be a positive integer or null.' });
    }

    const cleanDate = due_date && String(due_date).trim() ? String(due_date).trim() : null;

    const result = await run(
      `INSERT INTO tasks (title, description, status, priority, due_date, category_id, assignee_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [cleanTitle, String(description || '').trim(), status, priority, cleanDate, catId, userId]
    );

    const created = await get(`${TASK_SELECT} WHERE t.id = ?`, [result.id]);
    res.status(201).json(created);
  } catch (err) {
    if (err.message && err.message.includes('FOREIGN KEY')) {
      return res.status(400).json({ error: 'Referenced category or user does not exist.' });
    }
    next(err);
  }
});

// PUT /api/tasks/:id
router.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }

    const existing = await get('SELECT * FROM tasks WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    const body = req.body || {};
    const title = body.title !== undefined ? String(body.title).trim() : existing.title;
    if (!title) {
      return res.status(400).json({ error: 'Task title cannot be empty.' });
    }

    const description = body.description !== undefined ? String(body.description).trim() : existing.description;
    const status = body.status !== undefined ? body.status : existing.status;
    const priority = body.priority !== undefined ? body.priority : existing.priority;

    if (!VALID_STATUSES.has(status)) {
      return res.status(400).json({ error: 'Status must be todo, in_progress, or done.' });
    }
    if (!VALID_PRIORITIES.has(priority)) {
      return res.status(400).json({ error: 'Priority must be low, medium, or high.' });
    }

    const categoryId = body.category_id !== undefined ? parseOptionalId(body.category_id) : existing.category_id;
    if (Number.isNaN(categoryId)) {
      return res.status(400).json({ error: 'category_id must be a positive integer or null.' });
    }

    const assigneeId = body.assignee_id !== undefined ? parseOptionalId(body.assignee_id) : existing.assignee_id;
    if (Number.isNaN(assigneeId)) {
      return res.status(400).json({ error: 'assignee_id must be a positive integer or null.' });
    }

    const dueDate =
      body.due_date !== undefined
        ? body.due_date && String(body.due_date).trim()
          ? String(body.due_date).trim()
          : null
        : existing.due_date;

    await run(
      `UPDATE tasks
       SET title = ?, description = ?, status = ?, priority = ?, due_date = ?,
           category_id = ?, assignee_id = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [title, description, status, priority, dueDate, categoryId, assigneeId, id]
    );

    const updated = await get(`${TASK_SELECT} WHERE t.id = ?`, [id]);
    res.json(updated);
  } catch (err) {
    if (err.message && err.message.includes('FOREIGN KEY')) {
      return res.status(400).json({ error: 'Referenced category or user does not exist.' });
    }
    next(err);
  }
});

// PATCH /api/tasks/:id/status
router.patch('/:id/status', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }

    const { status } = req.body || {};
    if (!VALID_STATUSES.has(status)) {
      return res.status(400).json({ error: 'Status must be todo, in_progress, or done.' });
    }

    const result = await run(
      `UPDATE tasks SET status = ?, updated_at = datetime('now') WHERE id = ?`,
      [status, id]
    );
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    const updated = await get(`${TASK_SELECT} WHERE t.id = ?`, [id]);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/tasks/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }

    const result = await run('DELETE FROM tasks WHERE id = ?', [id]);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
