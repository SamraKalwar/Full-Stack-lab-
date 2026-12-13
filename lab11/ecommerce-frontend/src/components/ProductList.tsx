import React from 'react';
import { useStore } from '../state/StoreContext';
import { ProductCard } from './ProductCard';

export const ProductList: React.FC = () => {
  const { state, filteredProducts, dispatch } = useStore();

  if (state.loading && state.products.length === 0) {
    return <div className="empty-state">Loading products from database...</div>;
  }

  if (filteredProducts.length === 0) {
    return (
      <div className="empty-state">
        <p>No products match your current filter.</p>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            dispatch({ type: 'SET_CATEGORY', payload: 'All' });
            dispatch({ type: 'SET_SEARCH', payload: '' });
          }}
        >
          Reset Filters
        </button>
      </div>
    );
  }

  return (
    <div className="product-grid">
      {filteredProducts.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
};
