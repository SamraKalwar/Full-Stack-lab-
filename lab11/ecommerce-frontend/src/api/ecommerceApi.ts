import { Customer, Order, OrderStatus, Product, StoreSummary } from '../types/ecommerce';

const API_BASE = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3003';

interface ApiEnvelope<T> {
  success: boolean;
  statusCode: number;
  timestamp: string;
  data: T;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  apiKey?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (apiKey) {
    headers['x-api-key'] = apiKey;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as unknown as T;
  }

  const json = await res.json().catch(() => null);

  if (!res.ok) {
    const errMsg =
      (Array.isArray(json?.error?.message)
        ? json.error.message.join(', ')
        : json?.error?.message) ||
      json?.message ||
      `Request failed (${res.status})`;
    throw new Error(errMsg);
  }

  if (json && typeof json === 'object' && 'data' in json && 'success' in json) {
    return (json as ApiEnvelope<T>).data;
  }
  return json as T;
}

export const ecommerceApi = {
  getHealth: () => request<{ status: string; database: string; driver?: string }>('/health'),
  getSummary: () => request<StoreSummary>('/summary'),

  getProducts: (category?: string, search?: string) => {
    const params = new URLSearchParams();
    if (category && category !== 'All') params.set('category', category);
    if (search && search.trim()) params.set('search', search.trim());
    const qs = params.toString();
    return request<Product[]>(`/products${qs ? `?${qs}` : ''}`);
  },
  createProduct: (
    payload: { name: string; category: string; price: number; stock: number },
    apiKey?: string,
  ) =>
    request<Product>(
      '/products',
      { method: 'POST', body: JSON.stringify(payload) },
      apiKey,
    ),
  updateProduct: (
    id: number,
    payload: Partial<{ name: string; category: string; price: number; stock: number }>,
    apiKey?: string,
  ) =>
    request<Product>(
      `/products/${id}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      apiKey,
    ),
  deleteProduct: (id: number, apiKey?: string) =>
    request<void>(`/products/${id}`, { method: 'DELETE' }, apiKey),

  getCustomers: () => request<Customer[]>('/customers'),
  createCustomer: (
    payload: { name: string; email: string; phone?: string; city?: string },
    apiKey?: string,
  ) =>
    request<Customer>(
      '/customers',
      { method: 'POST', body: JSON.stringify(payload) },
      apiKey,
    ),

  getOrders: () => request<Order[]>('/orders'),
  createOrder: (
    payload: { customerId: number; items: { productId: number; quantity: number }[] },
    apiKey?: string,
  ) =>
    request<Order>(
      '/orders',
      { method: 'POST', body: JSON.stringify(payload) },
      apiKey,
    ),
  updateOrderStatus: (id: number, status: OrderStatus, apiKey?: string) =>
    request<Order>(
      `/orders/${id}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      apiKey,
    ),
};
