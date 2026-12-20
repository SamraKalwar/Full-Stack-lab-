const express = require('express');
const { all, get, run } = require('../db');

const router = express.Router();

// GET /api/users
router.get('/', async (req, res, next) => {
  try {
    const rows = await all(`
      SELECT
        u.id,
        u.name,
        u.email,
        u.role,
        u.created_at,
        COUNT(t.id) AS assigned_count
      FROM users u
      LEFT JOIN tasks t ON t.assignee_id = u.id
      GROUP BY u.id
      ORDER BY u.name ASC
    `);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST /api/users
router.post('/', async (req, res, next) => {
  try {
    const { name, email, role = 'member' } = req.body || {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanRole = role === 'admin' ? 'admin' : 'member';

    if (!cleanName || !cleanEmail) {
      return res.status(400).json({ error: 'Name and email are required.' });
    }

    const result = await run(
      'INSERT INTO users (name, email, role) VALUES (?, ?, ?)',
      [cleanName, cleanEmail, cleanRole]
    );
    const created = await get('SELECT id, name, email, role, created_at, 0 AS assigned_count FROM users WHERE id = ?', [result.id]);
    res.status(201).json(created);
  } catch (err) {
    if (err.message && err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'User with that email already exists.' });
    }
    next(err);
  }
});

module.exports = router;
