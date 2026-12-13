import assert from 'node:assert/strict';
import test from 'node:test';
import { initialStoreState, storeReducer } from '../.tmp-test/state/storeReducer.js';

const sampleProduct = {
  id: 1,
  name: 'Wireless Mouse',
  category: 'Electronics',
  price: 1500,
  stock: 2,
};

test('ADD_TO_CART adds product and caps quantity at available stock', () => {
  let state = storeReducer(initialStoreState, {
    type: 'ADD_TO_CART',
    payload: sampleProduct,
  });
  assert.equal(state.cart.length, 1);
  assert.equal(state.cart[0].quantity, 1);

  state = storeReducer(state, { type: 'ADD_TO_CART', payload: sampleProduct });
  assert.equal(state.cart[0].quantity, 2);

  state = storeReducer(state, { type: 'ADD_TO_CART', payload: sampleProduct });
  assert.equal(state.cart[0].quantity, 2);
  assert.equal(state.toast?.type, 'info');
});

test('UPDATE_CART_QTY updates quantity and removes item when <= 0', () => {
  let state = storeReducer(initialStoreState, {
    type: 'ADD_TO_CART',
    payload: sampleProduct,
  });
  state = storeReducer(state, {
    type: 'UPDATE_CART_QTY',
    payload: { productId: 1, quantity: 2 },
  });
  assert.equal(state.cart[0].quantity, 2);

  state = storeReducer(state, {
    type: 'UPDATE_CART_QTY',
    payload: { productId: 1, quantity: 0 },
  });
  assert.equal(state.cart.length, 0);
});

test('HYDRATE_ALL populates products, customers, orders, summary and selects first customer', () => {
  const state = storeReducer(initialStoreState, {
    type: 'HYDRATE_ALL',
    payload: {
      products: [sampleProduct],
      customers: [
        { id: 10, name: 'Ahmed', email: 'ahmed@gmail.com', phone: '', city: 'Lahore' },
      ],
      orders: [],
      summary: { totalProducts: 1, totalCustomers: 1, totalOrders: 0, totalRevenue: 0 },
    },
  });
  assert.equal(state.products.length, 1);
  assert.equal(state.selectedCustomerId, 10);
  assert.equal(state.backendConnected, true);
});
