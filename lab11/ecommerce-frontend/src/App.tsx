import React from 'react';
import { StoreProvider, useStore } from './state/StoreContext';
import { Navbar } from './components/Navbar';
import { SummaryCards } from './components/SummaryCards';
import { ProductFilterBar } from './components/ProductFilterBar';
import { ProductList } from './components/ProductList';
import { CartDrawer } from './components/CartDrawer';
import { OrdersTable } from './components/OrdersTable';
import { AdminPanel } from './components/AdminPanel';
import { ToastBanner } from './components/ToastBanner';

const StoreShell: React.FC = () => {
  const { state } = useStore();

  return (
    <div className="app-shell">
      <Navbar />
      <ToastBanner />

      <main className="main-container">
        <SummaryCards />

        {state.activeTab === 'store' && (
          <div className="storefront-layout">
            <section className="catalog-section">
              <ProductFilterBar />
              <ProductList />
            </section>
            <CartDrawer />
          </div>
        )}

        {state.activeTab === 'orders' && <OrdersTable />}

        {state.activeTab === 'admin' && <AdminPanel />}
      </main>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <StoreProvider>
      <StoreShell />
    </StoreProvider>
  );
};

export default App;
