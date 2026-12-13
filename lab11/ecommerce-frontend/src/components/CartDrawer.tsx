import React from 'react';
import { useStore } from '../state/StoreContext';

export const CartDrawer: React.FC = () => {
  const { state, dispatch, cartTotal, cartItemCount, placeOrder } = useStore();

  return (
    <aside className="cart-panel" aria-label="Shopping Cart">
      <div className="panel-header">
        <h2>Shopping Cart ({cartItemCount})</h2>
        {state.cart.length > 0 && (
          <button
            type="button"
            className="btn-link"
            onClick={() => dispatch({ type: 'CLEAR_CART' })}
          >
            Clear
          </button>
        )}
      </div>

      <div className="form-group">
        <label htmlFor="customer-select">Customer Account</label>
        <select
          id="customer-select"
          value={state.selectedCustomerId ?? ''}
          onChange={(e) =>
            dispatch({
              type: 'SET_SELECTED_CUSTOMER',
              payload: e.target.value ? Number(e.target.value) : null,
            })
          }
        >
          {state.customers.length === 0 && <option value="">No customers available</option>}
          {state.customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.city || c.email})
            </option>
          ))}
        </select>
      </div>

      {state.cart.length === 0 ? (
        <div className="cart-empty">
          <p>Your cart is empty.</p>
          <span>Add products from the catalog to place an order.</span>
        </div>
      ) : (
        <ul className="cart-items">
          {state.cart.map((item) => (
            <li key={item.productId} className="cart-item">
              <div className="cart-item-info">
                <strong>{item.name}</strong>
                <span>Rs. {item.price.toLocaleString()} each</span>
              </div>

              <div className="qty-controls">
                <button
                  type="button"
                  aria-label={`Decrease quantity for ${item.name}`}
                  onClick={() =>
                    dispatch({
                      type: 'UPDATE_CART_QTY',
                      payload: { productId: item.productId, quantity: item.quantity - 1 },
                    })
                  }
                >
                  −
                </button>
                <span>{item.quantity}</span>
                <button
                  type="button"
                  aria-label={`Increase quantity for ${item.name}`}
                  disabled={item.quantity >= item.maxStock}
                  onClick={() =>
                    dispatch({
                      type: 'UPDATE_CART_QTY',
                      payload: { productId: item.productId, quantity: item.quantity + 1 },
                    })
                  }
                >
                  +
                </button>
              </div>

              <div className="cart-item-sub">
                <span>Rs. {(item.price * item.quantity).toLocaleString()}</span>
                <button
                  type="button"
                  className="remove-btn"
                  title="Remove item"
                  onClick={() =>
                    dispatch({ type: 'REMOVE_FROM_CART', payload: item.productId })
                  }
                >
                  ×
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="cart-footer">
        <div className="cart-total-row">
          <span>Total Amount</span>
          <strong>Rs. {cartTotal.toLocaleString()}</strong>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-block"
          disabled={state.cart.length === 0 || !state.selectedCustomerId || state.submitting}
          onClick={placeOrder}
        >
          {state.submitting ? 'Processing Order...' : 'Place Order'}
        </button>
      </div>
    </aside>
  );
};
