import {
  ActiveTab,
  CartItem,
  Customer,
  Order,
  Product,
  StoreSummary,
  ToastMessage,
} from '../types/ecommerce';

export interface StoreState {
  products: Product[];
  customers: Customer[];
  orders: Order[];
  cart: CartItem[];
  summary: StoreSummary;
  selectedCategory: string;
  searchQuery: string;
  selectedCustomerId: number | null;
  activeTab: ActiveTab;
  apiKey: string;
  backendConnected: boolean;
  loading: boolean;
  submitting: boolean;
  toast: ToastMessage | null;
}

export const initialStoreState: StoreState = {
  products: [],
  customers: [],
  orders: [],
  cart: [],
  summary: {
    totalProducts: 0,
    totalCustomers: 0,
    totalOrders: 0,
    totalRevenue: 0,
  },
  selectedCategory: 'All',
  searchQuery: '',
  selectedCustomerId: null,
  activeTab: 'store',
  apiKey: 'demo-key',
  backendConnected: false,
  loading: false,
  submitting: false,
  toast: null,
};

export type StoreAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_SUBMITTING'; payload: boolean }
  | { type: 'SET_BACKEND_STATUS'; payload: boolean }
  | {
      type: 'HYDRATE_ALL';
      payload: {
        products: Product[];
        customers: Customer[];
        orders: Order[];
        summary: StoreSummary;
      };
    }
  | { type: 'SET_PRODUCTS'; payload: Product[] }
  | { type: 'ADD_PRODUCT'; payload: Product }
  | { type: 'UPDATE_PRODUCT'; payload: Product }
  | { type: 'REMOVE_PRODUCT'; payload: number }
  | { type: 'ADD_CUSTOMER'; payload: Customer }
  | { type: 'ADD_ORDER'; payload: Order }
  | { type: 'UPDATE_ORDER'; payload: Order }
  | { type: 'SET_CATEGORY'; payload: string }
  | { type: 'SET_SEARCH'; payload: string }
  | { type: 'SET_SELECTED_CUSTOMER'; payload: number | null }
  | { type: 'SET_ACTIVE_TAB'; payload: ActiveTab }
  | { type: 'SET_API_KEY'; payload: string }
  | { type: 'ADD_TO_CART'; payload: Product }
  | { type: 'UPDATE_CART_QTY'; payload: { productId: number; quantity: number } }
  | { type: 'REMOVE_FROM_CART'; payload: number }
  | { type: 'CLEAR_CART' }
  | { type: 'SHOW_TOAST'; payload: Omit<ToastMessage, 'id'> }
  | { type: 'DISMISS_TOAST' };

export function storeReducer(state: StoreState, action: StoreAction): StoreState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, loading: action.payload };

    case 'SET_SUBMITTING':
      return { ...state, submitting: action.payload };

    case 'SET_BACKEND_STATUS':
      return { ...state, backendConnected: action.payload };

    case 'HYDRATE_ALL': {
      const firstCustomerId =
        state.selectedCustomerId ?? action.payload.customers[0]?.id ?? null;
      return {
        ...state,
        products: action.payload.products,
        customers: action.payload.customers,
        orders: action.payload.orders,
        summary: action.payload.summary,
        selectedCustomerId: firstCustomerId,
        backendConnected: true,
        loading: false,
      };
    }

    case 'SET_PRODUCTS':
      return { ...state, products: action.payload };

    case 'ADD_PRODUCT':
      return {
        ...state,
        products: [...state.products, action.payload],
        summary: {
          ...state.summary,
          totalProducts: state.summary.totalProducts + 1,
        },
      };

    case 'UPDATE_PRODUCT':
      return {
        ...state,
        products: state.products.map((p) =>
          p.id === action.payload.id ? action.payload : p,
        ),
        cart: state.cart.map((c) =>
          c.productId === action.payload.id
            ? {
                ...c,
                name: action.payload.name,
                price: action.payload.price,
                maxStock: action.payload.stock,
                quantity: Math.min(c.quantity, Math.max(1, action.payload.stock)),
              }
            : c,
        ),
      };

    case 'REMOVE_PRODUCT':
      return {
        ...state,
        products: state.products.filter((p) => p.id !== action.payload),
        cart: state.cart.filter((c) => c.productId !== action.payload),
        summary: {
          ...state.summary,
          totalProducts: Math.max(0, state.summary.totalProducts - 1),
        },
      };

    case 'ADD_CUSTOMER':
      return {
        ...state,
        customers: [...state.customers, action.payload],
        selectedCustomerId: state.selectedCustomerId ?? action.payload.id,
        summary: {
          ...state.summary,
          totalCustomers: state.summary.totalCustomers + 1,
        },
      };

    case 'ADD_ORDER':
      return {
        ...state,
        orders: [...state.orders, action.payload],
        cart: [],
      };

    case 'UPDATE_ORDER':
      return {
        ...state,
        orders: state.orders.map((o) =>
          o.id === action.payload.id ? action.payload : o,
        ),
      };

    case 'SET_CATEGORY':
      return { ...state, selectedCategory: action.payload };

    case 'SET_SEARCH':
      return { ...state, searchQuery: action.payload };

    case 'SET_SELECTED_CUSTOMER':
      return { ...state, selectedCustomerId: action.payload };

    case 'SET_ACTIVE_TAB':
      return { ...state, activeTab: action.payload };

    case 'SET_API_KEY':
      return { ...state, apiKey: action.payload };

    case 'ADD_TO_CART': {
      const prod = action.payload;
      if (prod.stock <= 0) {
        return {
          ...state,
          toast: {
            id: Date.now(),
            type: 'error',
            message: `'${prod.name}' is currently out of stock.`,
          },
        };
      }
      const existing = state.cart.find((item) => item.productId === prod.id);
      if (existing) {
        if (existing.quantity >= prod.stock) {
          return {
            ...state,
            toast: {
              id: Date.now(),
              type: 'info',
              message: `Maximum available stock (${prod.stock}) already in cart for '${prod.name}'.`,
            },
          };
        }
        return {
          ...state,
          cart: state.cart.map((item) =>
            item.productId === prod.id
              ? { ...item, quantity: item.quantity + 1, maxStock: prod.stock }
              : item,
          ),
        };
      }
      return {
        ...state,
        cart: [
          ...state.cart,
          {
            productId: prod.id,
            name: prod.name,
            price: prod.price,
            quantity: 1,
            maxStock: prod.stock,
          },
        ],
      };
    }

    case 'UPDATE_CART_QTY': {
      const { productId, quantity } = action.payload;
      if (quantity <= 0) {
        return {
          ...state,
          cart: state.cart.filter((item) => item.productId !== productId),
        };
      }
      return {
        ...state,
        cart: state.cart.map((item) =>
          item.productId === productId
            ? { ...item, quantity: Math.min(quantity, item.maxStock) }
            : item,
        ),
      };
    }

    case 'REMOVE_FROM_CART':
      return {
        ...state,
        cart: state.cart.filter((item) => item.productId !== action.payload),
      };

    case 'CLEAR_CART':
      return { ...state, cart: [] };

    case 'SHOW_TOAST':
      return {
        ...state,
        toast: { id: Date.now(), ...action.payload },
      };

    case 'DISMISS_TOAST':
      return { ...state, toast: null };

    default:
      return state;
  }
}
