import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import { ecommerceApi } from '../api/ecommerceApi';
import { OrderStatus, Product } from '../types/ecommerce';
import { initialStoreState, StoreAction, storeReducer, StoreState } from './storeReducer';

interface StoreContextValue {
  state: StoreState;
  dispatch: React.Dispatch<StoreAction>;
  filteredProducts: Product[];
  categories: string[];
  cartTotal: number;
  cartItemCount: number;
  refreshAll: () => Promise<void>;
  placeOrder: () => Promise<void>;
  changeOrderStatus: (orderId: number, status: OrderStatus) => Promise<void>;
  createProduct: (payload: { name: string; category: string; price: number; stock: number }) => Promise<boolean>;
  restockProduct: (id: number, stock: number, price?: number) => Promise<void>;
  deleteProduct: (id: number) => Promise<void>;
  registerCustomer: (payload: { name: string; email: string; phone?: string; city?: string }) => Promise<boolean>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(storeReducer, initialStoreState);

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    dispatch({ type: 'SHOW_TOAST', payload: { type, message } });
  }, []);

  const refreshAll = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const [products, customers, orders, summary] = await Promise.all([
        ecommerceApi.getProducts(),
        ecommerceApi.getCustomers(),
        ecommerceApi.getOrders(),
        ecommerceApi.getSummary(),
      ]);
      dispatch({
        type: 'HYDRATE_ALL',
        payload: { products, customers, orders, summary },
      });
    } catch (err: any) {
      dispatch({ type: 'SET_BACKEND_STATUS', payload: false });
      dispatch({ type: 'SET_LOADING', payload: false });
      notify('error', err?.message || 'Unable to connect to NestJS backend on http://localhost:3003');
    }
  }, [notify]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (!state.toast) return;
    const timer = setTimeout(() => {
      dispatch({ type: 'DISMISS_TOAST' });
    }, 4500);
    return () => clearTimeout(timer);
  }, [state.toast]);

  const placeOrder = useCallback(async () => {
    if (!state.selectedCustomerId) {
      notify('error', 'Please select a customer before placing an order.');
      return;
    }
    if (state.cart.length === 0) {
      notify('error', 'Your cart is empty.');
      return;
    }

    dispatch({ type: 'SET_SUBMITTING', payload: true });
    try {
      const created = await ecommerceApi.createOrder(
        {
          customerId: state.selectedCustomerId,
          items: state.cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
        },
        state.apiKey,
      );
      dispatch({ type: 'ADD_ORDER', payload: created });
      await refreshAll();
      notify('success', `Order #${created.id} placed (Total: Rs. ${created.totalAmount.toLocaleString()}).`);
    } catch (err: any) {
      notify('error', err?.message || 'Failed to place order');
    } finally {
      dispatch({ type: 'SET_SUBMITTING', payload: false });
    }
  }, [state.selectedCustomerId, state.cart, state.apiKey, refreshAll, notify]);

  const changeOrderStatus = useCallback(
    async (orderId: number, status: OrderStatus) => {
      dispatch({ type: 'SET_SUBMITTING', payload: true });
      try {
        const updated = await ecommerceApi.updateOrderStatus(orderId, status, state.apiKey);
        dispatch({ type: 'UPDATE_ORDER', payload: updated });
        await refreshAll();
        notify(
          'success',
          status === 'cancelled'
            ? `Order #${orderId} cancelled and product stock restored.`
            : `Order #${orderId} updated to '${status}'.`,
        );
      } catch (err: any) {
        notify('error', err?.message || 'Failed to update order status');
      } finally {
        dispatch({ type: 'SET_SUBMITTING', payload: false });
      }
    },
    [state.apiKey, refreshAll, notify],
  );

  const createProduct = useCallback(
    async (payload: { name: string; category: string; price: number; stock: number }) => {
      dispatch({ type: 'SET_SUBMITTING', payload: true });
      try {
        const created = await ecommerceApi.createProduct(payload, state.apiKey);
        dispatch({ type: 'ADD_PRODUCT', payload: created });
        await refreshAll();
        notify('success', `Product '${created.name}' added to database.`);
        return true;
      } catch (err: any) {
        notify('error', err?.message || 'Failed to create product');
        return false;
      } finally {
        dispatch({ type: 'SET_SUBMITTING', payload: false });
      }
    },
    [state.apiKey, refreshAll, notify],
  );

  const restockProduct = useCallback(
    async (id: number, stock: number, price?: number) => {
      dispatch({ type: 'SET_SUBMITTING', payload: true });
      try {
        const updated = await ecommerceApi.updateProduct(
          id,
          price !== undefined ? { stock, price } : { stock },
          state.apiKey,
        );
        dispatch({ type: 'UPDATE_PRODUCT', payload: updated });
        notify('success', `Updated '${updated.name}' (Stock: ${updated.stock}).`);
      } catch (err: any) {
        notify('error', err?.message || 'Failed to update product');
      } finally {
        dispatch({ type: 'SET_SUBMITTING', payload: false });
      }
    },
    [state.apiKey, notify],
  );

  const deleteProduct = useCallback(
    async (id: number) => {
      dispatch({ type: 'SET_SUBMITTING', payload: true });
      try {
        await ecommerceApi.deleteProduct(id, state.apiKey);
        dispatch({ type: 'REMOVE_PRODUCT', payload: id });
        await refreshAll();
        notify('info', `Product #${id} removed.`);
      } catch (err: any) {
        notify('error', err?.message || 'Cannot delete product (may be referenced by existing orders).');
      } finally {
        dispatch({ type: 'SET_SUBMITTING', payload: false });
      }
    },
    [state.apiKey, refreshAll, notify],
  );

  const registerCustomer = useCallback(
    async (payload: { name: string; email: string; phone?: string; city?: string }) => {
      dispatch({ type: 'SET_SUBMITTING', payload: true });
      try {
        const created = await ecommerceApi.createCustomer(payload, state.apiKey);
        dispatch({ type: 'ADD_CUSTOMER', payload: created });
        dispatch({ type: 'SET_SELECTED_CUSTOMER', payload: created.id });
        await refreshAll();
        notify('success', `Customer '${created.name}' registered.`);
        return true;
      } catch (err: any) {
        notify('error', err?.message || 'Failed to register customer');
        return false;
      } finally {
        dispatch({ type: 'SET_SUBMITTING', payload: false });
      }
    },
    [state.apiKey, refreshAll, notify],
  );

  const categories = useMemo(() => {
    const unique = Array.from(new Set(state.products.map((p) => p.category)));
    return ['All', ...unique];
  }, [state.products]);

  const filteredProducts = useMemo(() => {
    return state.products.filter((p) => {
      const matchesCat =
        state.selectedCategory === 'All' ||
        p.category.toLowerCase() === state.selectedCategory.toLowerCase();
      const q = state.searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [state.products, state.selectedCategory, state.searchQuery]);

  const cartTotal = useMemo(
    () => state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [state.cart],
  );

  const cartItemCount = useMemo(
    () => state.cart.reduce((sum, item) => sum + item.quantity, 0),
    [state.cart],
  );

  const value: StoreContextValue = {
    state,
    dispatch,
    filteredProducts,
    categories,
    cartTotal,
    cartItemCount,
    refreshAll,
    placeOrder,
    changeOrderStatus,
    createProduct,
    restockProduct,
    deleteProduct,
    registerCustomer,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside a StoreProvider');
  }
  return ctx;
}
