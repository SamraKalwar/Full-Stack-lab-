import React from 'react';
import { useStore } from '../state/StoreContext';

export const ProductFilterBar: React.FC = () => {
  const { state, dispatch, categories } = useStore();

  return (
    <div className="filter-bar">
      <div className="search-box">
        <input
          type="text"
          value={state.searchQuery}
          onChange={(e) => dispatch({ type: 'SET_SEARCH', payload: e.target.value })}
          placeholder="Search products by name or category..."
          aria-label="Search products"
        />
        {state.searchQuery && (
          <button
            type="button"
            className="clear-btn"
            onClick={() => dispatch({ type: 'SET_SEARCH', payload: '' })}
            aria-label="Clear search"
          >
            ×
          </button>
        )}
      </div>

      <div className="category-pills" role="group" aria-label="Category filters">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`pill ${state.selectedCategory === cat ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'SET_CATEGORY', payload: cat })}
          >
            {cat}
          </button>
        ))}
      </div>
    </div>
  );
};
