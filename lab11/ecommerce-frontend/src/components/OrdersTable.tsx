import React from 'react';
import { useStore } from '../state/StoreContext';

export const OrdersTable: React.FC = () => {
  const { state, changeOrderStatus } = useStore();

  const getCustomerName = (customerId: number) => {
    const c = state.customers.find((cust) => cust.id === customerId);
    return c ? c.name : `Customer #${customerId}`;
  };

  if (state.orders.length === 0) {
    return <div className="empty-state">No orders found in the database yet.</div>;
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Orders & Transactional Lifecycle</h2>
        <span className="muted">{state.orders.length} total orders</span>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Customer</th>
              <th>Items</th>
              <th>Total</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {[...state.orders].reverse().map((order) => (
              <tr key={order.id}>
                <td>
                  <strong>#{order.id}</strong>
                </td>
                <td>{getCustomerName(order.customerId)}</td>
                <td>
                  <ul className="mini-items">
                    {order.items.map((item, idx) => (
                      <li key={`${order.id}-${item.productId}-${idx}`}>
                        {item.productName} × {item.quantity} (Rs.{' '}
                        {item.unitPrice.toLocaleString()})
                      </li>
                    ))}
                  </ul>
                </td>
                <td>
                  <strong>Rs. {order.totalAmount.toLocaleString()}</strong>
                </td>
                <td>
                  <span className={`status-badge status-${order.status}`}>
                    {order.status}
                  </span>
                </td>
                <td>
                  <div className="action-row">
                    {order.status === 'confirmed' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        disabled={state.submitting}
                        onClick={() => changeOrderStatus(order.id, 'shipped')}
                      >
                        Ship
                      </button>
                    )}
                    {order.status === 'shipped' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        disabled={state.submitting}
                        onClick={() => changeOrderStatus(order.id, 'delivered')}
                      >
                        Deliver
                      </button>
                    )}
                    {order.status !== 'cancelled' && order.status !== 'delivered' && (
                      <button
                        type="button"
                        className="btn btn-danger btn-xs"
                        disabled={state.submitting}
                        onClick={() => changeOrderStatus(order.id, 'cancelled')}
                      >
                        Cancel & Restock
                      </button>
                    )}
                    {(order.status === 'cancelled' || order.status === 'delivered') && (
                      <span className="muted">—</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
