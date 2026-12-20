require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { dbPath, get, initDatabase } = require('./db');
const tasksRouter = require('./routes/tasks');
const categoriesRouter = require('./routes/categories');
const usersRouter = require('./routes/users');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors());
app.use(express.json());

// Simple request logger
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// Root route
app.get('/', (req, res) => {
  res.json({
    name: 'Lab 12 TaskFlow API',
    status: 'running',
    endpoints: [
      'GET /api/health',
      'GET /api/stats',
      'GET/POST /api/tasks',
      'GET/PUT/DELETE /api/tasks/:id',
      'PATCH /api/tasks/:id/status',
      'GET/POST /api/categories',
      'DELETE /api/categories/:id',
      'GET/POST /api/users',
    ],
  });
});

// Health check
app.get('/api/health', async (req, res, next) => {
  try {
    await get('SELECT 1 AS ok');
    res.json({ status: 'ok', database: 'connected', dbPath });
  } catch (err) {
    next(err);
  }
});

// Summary dashboard statistics
app.get('/api/stats', async (req, res, next) => {
  try {
    const summary = await get(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'todo' THEN 1 ELSE 0 END) AS todo,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress,
        SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) AS done,
        SUM(CASE WHEN priority = 'high' AND status != 'done' THEN 1 ELSE 0 END) AS high_priority_open
      FROM tasks
    `);
    const categoryCount = await get('SELECT COUNT(*) AS count FROM categories');
    const userCount = await get('SELECT COUNT(*) AS count FROM users');

    res.json({
      total: summary.total || 0,
      todo: summary.todo || 0,
      in_progress: summary.in_progress || 0,
      done: summary.done || 0,
      high_priority_open: summary.high_priority_open || 0,
      categories: categoryCount.count || 0,
      users: userCount.count || 0,
    });
  } catch (err) {
    next(err);
  }
});

// Feature routers
app.use('/api/tasks', tasksRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/users', usersRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Global error handler
app.use((err, req, res, _next) => {
  console.error('Server error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

async function start() {
  await initDatabase({ seed: true });
  app.listen(PORT, () => {
    console.log(`TaskFlow API listening on http://localhost:${PORT}`);
    console.log(`SQLite database ready at ${dbPath}`);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { app, start };
