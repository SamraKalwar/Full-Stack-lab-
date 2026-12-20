const express = require('express');
const { all, get, run } = require('../db');

const router = express.Router();

// GET /api/categories
router.get('/', async (req, res, next) => {
  try {
    const rows = await all(`
      SELECT
        c.id,
        c.name,
        c.color,
        c.created_at,
        COUNT(t.id) AS task_count
      FROM categories c
      LEFT JOIN tasks t ON t.category_id = c.id
      GROUP BY c.id
      ORDER BY c.name ASC
    `);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST /api/categories
router.post('/', async (req, res, next) => {
  try {
    const { name, color = '#6366f1' } = req.body || {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    if (!cleanName) {
      return res.status(400).json({ error: 'Category name is required.' });
    }
    const cleanColor = /^#[0-9a-fA-F]{6}$/.test(String(color)) ? String(color) : '#6366f1';

    const result = await run(
      'INSERT INTO categories (name, color) VALUES (?, ?)',
      [cleanName, cleanColor]
    );
    const created = await get('SELECT id, name, color, created_at, 0 AS task_count FROM categories WHERE id = ?', [result.id]);
    res.status(201).json(created);
  } catch (err) {
    if (err.message && err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'Category with that name already exists.' });
    }
    next(err);
  }
});

// DELETE /api/categories/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid category ID.' });
    }
    const result = await run('DELETE FROM categories WHERE id = ?', [id]);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Category not found.' });
    }
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
