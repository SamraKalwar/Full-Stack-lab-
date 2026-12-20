const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, token, query } = options;

  let url = `${API_BASE}${path}`;
  if (query) {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, String(value));
      }
    });
    const qs = params.toString();
    if (qs) {
      url += `?${qs}`;
    }
  }

  const headers = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const storedToken = token ?? localStorage.getItem('fixflow_token');
  if (storedToken) {
    headers.Authorization = `Bearer ${storedToken}`;
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the FixFlow server. Make sure the backend API is running on port 3000.',
      0,
    );
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await response.json();
  }

  if (!response.ok) {
    if (response.status === 401 && unauthorizedHandler && !path.startsWith('/auth/')) {
      unauthorizedHandler();
    }

    let message = `Request failed (${response.status})`;
    if (payload && payload.message) {
      message = Array.isArray(payload.message)
        ? payload.message.join(' • ')
        : String(payload.message);
    }

    throw new ApiError(message, response.status, payload);
  }

  // Unwrap NestJS { success: true, data, requestId } envelope
  if (
    payload !== null &&
    typeof payload === 'object' &&
    'success' in payload &&
    'data' in payload
  ) {
    return payload.data;
  }

  return payload;
}

export const authApi = {
  login: (credentials) =>
    apiRequest('/auth/login', { method: 'POST', body: credentials }),
  register: (data) =>
    apiRequest('/auth/register', { method: 'POST', body: data }),
};

export const dashboardApi = {
  get: () => apiRequest('/dashboard'),
};

export const categoriesApi = {
  list: () => apiRequest('/categories'),
  create: (data) =>
    apiRequest('/categories', { method: 'POST', body: data }),
  update: (id, data) =>
    apiRequest(`/categories/${id}`, { method: 'PATCH', body: data }),
};

export const requestsApi = {
  list: (query) => apiRequest('/requests', { query }),
  getById: (id) => apiRequest(`/requests/${id}`),
  create: (data) => apiRequest('/requests', { method: 'POST', body: data }),
  update: (id, data) =>
    apiRequest(`/requests/${id}`, { method: 'PATCH', body: data }),
  cancel: (id) => apiRequest(`/requests/${id}/cancel`, { method: 'POST' }),
  assign: (id, technicianId) =>
    apiRequest(`/requests/${id}/assign`, {
      method: 'POST',
      body: { technicianId: Number(technicianId) },
    }),
  start: (id) => apiRequest(`/requests/${id}/start`, { method: 'POST' }),
  resolve: (id, resolutionNote) =>
    apiRequest(`/requests/${id}/resolve`, {
      method: 'POST',
      body: { resolutionNote },
    }),
  close: (id) => apiRequest(`/requests/${id}/close`, { method: 'POST' }),
  reopen: (id, reason) =>
    apiRequest(`/requests/${id}/reopen`, {
      method: 'POST',
      body: { reason },
    }),
  submitFeedback: (id, rating, comment) =>
    apiRequest(`/requests/${id}/feedback`, {
      method: 'POST',
      body: comment ? { rating: Number(rating), comment } : { rating: Number(rating) },
    }),
};
