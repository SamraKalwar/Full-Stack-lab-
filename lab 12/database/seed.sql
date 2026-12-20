PRAGMA foreign_keys = ON;

INSERT OR IGNORE INTO users (id, name, email, role) VALUES
  (1, 'Ali Hassan', 'ali.hassan@example.com', 'admin'),
  (2, 'Sara Khan', 'sara.khan@example.com', 'member'),
  (3, 'Usman Tariq', 'usman.tariq@example.com', 'member');

INSERT OR IGNORE INTO categories (id, name, color) VALUES
  (1, 'Frontend', '#3b82f6'),
  (2, 'Backend', '#10b981'),
  (3, 'Database', '#f59e0b'),
  (4, 'Testing', '#8b5cf6'),
  (5, 'Deployment', '#ef4444');

INSERT OR IGNORE INTO tasks (id, title, description, status, priority, due_date, category_id, assignee_id) VALUES
  (1, 'Design database ER schema', 'Create normalized tables for users, categories, and tasks with foreign keys.', 'done', 'high', '2026-12-21', 3, 1),
  (2, 'Build REST API endpoints', 'Implement CRUD routes for tasks, categories, users, and summary stats.', 'done', 'high', '2026-12-22', 2, 1),
  (3, 'Connect SQLite database layer', 'Configure sqlite3 connection, foreign key enforcement, and schema migration.', 'in_progress', 'high', '2026-12-23', 3, 2),
  (4, 'Create React dashboard UI', 'Build KPI summary cards, filter bar, task list, and responsive layout.', 'in_progress', 'medium', '2026-12-24', 1, 2),
  (5, 'Add create/edit task modal', 'Support title, description, status, priority, category, assignee, and due date.', 'todo', 'medium', '2026-12-25', 1, 3),
  (6, 'Write API verification tests', 'Verify health check, CRUD lifecycle, validation errors, and persistence.', 'todo', 'medium', '2026-12-26', 4, 3),
  (7, 'Prepare deployment README', 'Document setup commands, API contract, and environment variables.', 'todo', 'low', '2026-12-27', 5, 1);
