import React from 'react';
import { useStore } from '../state/StoreContext';

export const SummaryCards: React.FC = () => {
  const { state } = useStore();
  const { totalProducts, totalCustomers, totalOrders, totalRevenue } = state.summary;

  const cards = [
    { label: 'Total Products', value: totalProducts, accent: 'blue' },
    { label: 'Registered Customers', value: totalCustomers, accent: 'indigo' },
    { label: 'Total Orders', value: totalOrders, accent: 'amber' },
    {
      label: 'Net Revenue',
      value: `Rs. ${totalRevenue.toLocaleString()}`,
      accent: 'emerald',
    },
  ];

  return (
    <section className="summary-grid" aria-label="Store Analytics">
      {cards.map((card) => (
        <div key={card.label} className={`summary-card accent-${card.accent}`}>
          <span className="summary-label">{card.label}</span>
          <strong className="summary-value">{card.value}</strong>
        </div>
      ))}
    </section>
  );
};
