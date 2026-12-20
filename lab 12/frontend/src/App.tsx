import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { Category, Stats, Task, TaskPayload, TaskPriority, TaskStatus, User } from './types';

const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
};

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  todo: 'in_progress',
  in_progress: 'done',
  done: 'todo',
};

const EMPTY_FORM: TaskPayload = {
  title: '',
  description: '',
  status: 'todo',
  priority: 'medium',
  due_date: '',
  category_id: null,
  assignee_id: null,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<'tasks' | 'manage'>('tasks');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [dbConnected, setDbConnected] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Task Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [form, setForm] = useState<TaskPayload>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Manage Forms
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#6366f1');
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<'admin' | 'member'>('member');

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [healthRes, statsRes, catsRes, usersRes, tasksRes] = await Promise.all([
        api.health(),
        api.getStats(),
        api.getCategories(),
        api.getUsers(),
        api.getTasks({
          status: statusFilter,
          priority: priorityFilter,
          category_id: categoryFilter,
          search,
        }),
      ]);
      setDbConnected(healthRes.database === 'connected');
      setStats(statsRes);
      setCategories(catsRes);
      setUsers(usersRes);
      setTasks(tasksRes);
    } catch (err) {
      setDbConnected(false);
      notify(err instanceof Error ? err.message : 'Failed to connect to backend API', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter, categoryFilter, search, notify]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAll();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadAll]);

  function openCreateModal() {
    setEditingTask(null);
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0]?.id ?? null,
      assignee_id: users[0]?.id ?? null,
    });
    setModalOpen(true);
  }

  function openEditModal(task: Task) {
    setEditingTask(task);
    setForm({
      title: task.title,
      description: task.description || '',
      status: task.status,
      priority: task.priority,
      due_date: task.due_date || '',
      category_id: task.category_id,
      assignee_id: task.assignee_id,
    });
    setModalOpen(true);
  }

  async function handleSaveTask(e: FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) {
      notify('Task title is required.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload: TaskPayload = {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        due_date: form.due_date ? form.due_date : null,
      };
      if (editingTask) {
        await api.updateTask(editingTask.id, payload);
        notify('Task updated in database.');
      } else {
        await api.createTask(payload);
        notify('Task created and saved to database.');
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save task', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleCycleStatus(task: Task) {
    const next = NEXT_STATUS[task.status];
    try {
      await api.updateTaskStatus(task.id, next);
      notify(`Moved "${task.title}" to ${STATUS_LABEL[next]}.`);
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update status', 'error');
    }
  }

  async function handleDeleteTask(task: Task) {
    try {
      await api.deleteTask(task.id);
      notify(`Deleted "${task.title}".`);
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete task', 'error');
    }
  }

  async function handleAddCategory(e: FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await api.createCategory(newCatName.trim(), newCatColor);
      setNewCatName('');
      notify('Category added.');
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add category', 'error');
    }
  }

  async function handleDeleteCategory(id: number) {
    try {
      await api.deleteCategory(id);
      notify('Category deleted.');
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete category', 'error');
    }
  }

  async function handleAddUser(e: FormEvent) {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim()) return;
    try {
      await api.createUser(newUserName.trim(), newUserEmail.trim(), newUserRole);
      setNewUserName('');
      setNewUserEmail('');
      notify('Team member added.');
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add team member', 'error');
    }
  }

  return (
    <div className="container">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">T</div>
          <div>
            <h1>TaskFlow — Lab 12</h1>
            <p>Full-Stack App: React Frontend • Express REST API • SQLite Database</p>
          </div>
        </div>

        <div className="topbar-actions">
          <span className="status-pill">
            <span className={`dot ${dbConnected ? 'ok' : 'err'}`} />
            {dbConnected ? 'SQLite Connected' : 'Backend Offline'}
          </span>
          <button className="btn" onClick={() => void loadAll()}>
            Refresh
          </button>
          <button className="btn btn-primary" onClick={openCreateModal}>
            + New Task
          </button>
        </div>
      </header>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Tasks</div>
          <div className="stat-value">{stats?.total ?? '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">To Do</div>
          <div className="stat-value blue">{stats?.todo ?? '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">In Progress</div>
          <div className="stat-value amber">{stats?.in_progress ?? '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Completed</div>
          <div className="stat-value green">{stats?.done ?? '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">High Priority Open</div>
          <div className="stat-value red">{stats?.high_priority_open ?? '—'}</div>
        </div>
      </section>

      <nav className="tabs">
        <button
          className={`tab-btn ${activeTab === 'tasks' ? 'active' : ''}`}
          onClick={() => setActiveTab('tasks')}
        >
          Tasks ({tasks.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'manage' ? 'active' : ''}`}
          onClick={() => setActiveTab('manage')}
        >
          Categories &amp; Team ({categories.length} / {users.length})
        </button>
      </nav>

      {activeTab === 'tasks' ? (
        <>
          <div className="filter-bar">
            <input
              type="search"
              placeholder="Search tasks by title or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="done">Done</option>
            </select>
            <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
              <option value="all">All Priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="empty-state">Loading tasks from backend API...</div>
          ) : tasks.length === 0 ? (
            <div className="empty-state">
              No tasks match your filters. Click <strong>+ New Task</strong> to create one.
            </div>
          ) : (
            <div className="task-list">
              {tasks.map((task) => (
                <article key={task.id} className={`task-card ${task.status === 'done' ? 'done' : ''}`}>
                  <div className="task-main">
                    <div className="task-title-row">
                      <h3 className="task-title">{task.title}</h3>
                      <span className={`badge status-${task.status}`}>{STATUS_LABEL[task.status]}</span>
                      <span className={`badge priority-${task.priority}`}>
                        {task.priority.toUpperCase()}
                      </span>
                    </div>

                    {task.description && <p className="task-desc">{task.description}</p>}

                    <div className="task-meta">
                      {task.category_name && (
                        <span className="badge">
                          <span
                            className="dot"
                            style={{ backgroundColor: task.category_color || '#6366f1' }}
                          />
                          {task.category_name}
                        </span>
                      )}
                      {task.assignee_name && <span className="badge">👤 {task.assignee_name}</span>}
                      {task.due_date && <span className="badge">📅 {task.due_date}</span>}
                    </div>
                  </div>

                  <div className="task-actions">
                    <button className="btn btn-sm" onClick={() => void handleCycleStatus(task)}>
                      → {STATUS_LABEL[NEXT_STATUS[task.status]]}
                    </button>
                    <button className="btn btn-sm" onClick={() => openEditModal(task)}>
                      Edit
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => void handleDeleteTask(task)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="panel-grid">
          <div className="panel">
            <h2>Categories</h2>
            <form className="inline-form" onSubmit={handleAddCategory}>
              <input
                type="text"
                placeholder="New category name"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                required
                style={{ flex: 1 }}
              />
              <input
                type="color"
                value={newCatColor}
                onChange={(e) => setNewCatColor(e.target.value)}
                title="Category color"
              />
              <button className="btn btn-primary" type="submit">
                Add
              </button>
            </form>

            <div className="item-list">
              {categories.map((cat) => (
                <div className="item-row" key={cat.id}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span className="dot" style={{ backgroundColor: cat.color }} />
                    <strong>{cat.name}</strong>
                    <span style={{ color: 'var(--muted)' }}>({cat.task_count} tasks)</span>
                  </span>
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => void handleDeleteCategory(cat.id)}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <h2>Team Members</h2>
            <form className="inline-form" onSubmit={handleAddUser}>
              <input
                type="text"
                placeholder="Full name"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                required
                style={{ flex: 1 }}
              />
              <input
                type="email"
                placeholder="Email"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                required
                style={{ flex: 1 }}
              />
              <select
                value={newUserRole}
                onChange={(e) => setNewUserRole(e.target.value as 'admin' | 'member')}
                style={{ width: 110 }}
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
              <button className="btn btn-primary" type="submit">
                Add
              </button>
            </form>

            <div className="item-list">
              {users.map((user) => (
                <div className="item-row" key={user.id}>
                  <div>
                    <strong>{user.name}</strong>{' '}
                    <span className="badge" style={{ marginLeft: 6 }}>
                      {user.role}
                    </span>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                      {user.email}
                    </div>
                  </div>
                  <span style={{ color: 'var(--muted)', fontSize: 12 }}>
                    {user.assigned_count} assigned
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editingTask ? 'Edit Task' : 'Create New Task'}</h2>
            <form className="form-grid" onSubmit={handleSaveTask}>
              <div>
                <label>Title *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Connect frontend to REST API"
                />
              </div>

              <div>
                <label>Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Optional details about this task"
                />
              </div>

              <div className="form-row">
                <div>
                  <label>Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                  </select>
                </div>

                <div>
                  <label>Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div>
                  <label>Category</label>
                  <select
                    value={form.category_id ?? ''}
                    onChange={(e) =>
                      setForm({ ...form, category_id: e.target.value ? Number(e.target.value) : null })
                    }
                  >
                    <option value="">None</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label>Assignee</label>
                  <select
                    value={form.assignee_id ?? ''}
                    onChange={(e) =>
                      setForm({ ...form, assignee_id: e.target.value ? Number(e.target.value) : null })
                    }
                  >
                    <option value="">Unassigned</option>
                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label>Due Date</label>
                <input
                  type="date"
                  value={form.due_date ?? ''}
                  onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                />
              </div>

              <div className="modal-footer">
                <button type="button" className="btn" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
    </div>
  );
}
