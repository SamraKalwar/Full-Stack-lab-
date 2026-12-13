import React from 'react';
import { useStore } from '../state/StoreContext';
import { ActiveTab } from '../types/ecommerce';

export const Navbar: React.FC = () => {
  const { state, dispatch, cartItemCount, refreshAll } = useStore();

  const tabs: { id: ActiveTab; label: string }[] = [
    { id: 'store', label: 'Storefront' },
    { id: 'orders', label: `Orders (${state.orders.length})` },
    { id: 'admin', label: 'Inventory & Customers' },
  ];

  return (
    <header className="navbar">
      <div className="navbar-brand">
        <div className="brand-badge">SF</div>
        <div>
          <h1>ShopFlow Store</h1>
          <p className="subtitle">React Components + Context/Reducer State + NestJS TypeORM</p>
        </div>
      </div>

      <nav className="nav-tabs" aria-label="Primary Navigation">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`nav-tab ${state.activeTab === tab.id ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'SET_ACTIVE_TAB', payload: tab.id })}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="navbar-actions">
        <span className={`status-pill ${state.backendConnected ? 'online' : 'offline'}`}>
          <span className="dot" />
          {state.backendConnected ? 'DB Connected' : 'Offline'}
        </span>

        <div className="cart-pill" title="Items currently in cart">
          Cart: <strong>{cartItemCount}</strong>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={refreshAll}
          disabled={state.loading}
        >
          {state.loading ? 'Syncing...' : 'Sync DB'}
        </button>
      </div>
    </header>
  );
};
