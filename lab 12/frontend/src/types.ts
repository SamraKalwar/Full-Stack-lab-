export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface Task {
  id: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
  assignee_id: number | null;
  assignee_name: string | null;
  assignee_email: string | null;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: number;
  name: string;
  color: string;
  created_at: string;
  task_count: number;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'member';
  created_at: string;
  assigned_count: number;
}

export interface Stats {
  total: number;
  todo: number;
  in_progress: number;
  done: number;
  high_priority_open: number;
  categories: number;
  users: number;
}

export interface TaskPayload {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  category_id: number | null;
  assignee_id: number | null;
}
