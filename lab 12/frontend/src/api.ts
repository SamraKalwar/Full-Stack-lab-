import { Category, Stats, Task, TaskPayload, TaskStatus, User } from './types';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export const api = {
  health: () => request<{ status: string; database: string; dbPath: string }>('/health'),
  getStats: () => request<Stats>('/stats'),

  getTasks: (params?: { status?: string; priority?: string; category_id?: string; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.priority && params.priority !== 'all') query.set('priority', params.priority);
    if (params?.category_id && params.category_id !== 'all') query.set('category_id', params.category_id);
    if (params?.search?.trim()) query.set('search', params.search.trim());
    const qs = query.toString();
    return request<Task[]>(`/tasks${qs ? `?${qs}` : ''}`);
  },
  createTask: (payload: TaskPayload) =>
    request<Task>('/tasks', { method: 'POST', body: JSON.stringify(payload) }),
  updateTask: (id: number, payload: Partial<TaskPayload>) =>
    request<Task>(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  updateTaskStatus: (id: number, status: TaskStatus) =>
    request<Task>(`/tasks/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  deleteTask: (id: number) =>
    request<{ deleted: boolean; id: number }>(`/tasks/${id}`, { method: 'DELETE' }),

  getCategories: () => request<Category[]>('/categories'),
  createCategory: (name: string, color: string) =>
    request<Category>('/categories', { method: 'POST', body: JSON.stringify({ name, color }) }),
  deleteCategory: (id: number) =>
    request<{ deleted: boolean; id: number }>(`/categories/${id}`, { method: 'DELETE' }),

  getUsers: () => request<User[]>('/users'),
  createUser: (name: string, email: string, role: 'admin' | 'member') =>
    request<User>('/users', { method: 'POST', body: JSON.stringify({ name, email, role }) }),
};
