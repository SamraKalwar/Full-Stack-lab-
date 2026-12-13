import React from 'react';
import { useStore } from '../state/StoreContext';
import { Product } from '../types/ecommerce';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { state, dispatch } = useStore();
  const inCart = state.cart.find((item) => item.productId === product.id);
  const remaining = product.stock - (inCart?.quantity ?? 0);

  const stockStatus =
    product.stock <= 0
      ? { text: 'Out of Stock', cls: 'badge-danger' }
      : product.stock <= 5
        ? { text: `Low Stock (${product.stock})`, cls: 'badge-warning' }
        : { text: `In Stock (${product.stock})`, cls: 'badge-success' };

  return (
    <article className="product-card">
      <div className="product-card-top">
        <span className="category-tag">{product.category}</span>
        <span className={`badge ${stockStatus.cls}`}>{stockStatus.text}</span>
      </div>

      <h3 className="product-title">{product.name}</h3>

      <div className="product-meta">
        <span className="product-price">Rs. {product.price.toLocaleString()}</span>
        {inCart && (
          <span className="in-cart-tag">{inCart.quantity} in cart</span>
        )}
      </div>

      <button
        type="button"
        className="btn btn-primary btn-block"
        disabled={remaining <= 0}
        onClick={() => dispatch({ type: 'ADD_TO_CART', payload: product })}
      >
        {product.stock <= 0
          ? 'Unavailable'
          : remaining <= 0
            ? 'Max Stock in Cart'
            : 'Add to Cart'}
      </button>
    </article>
  );
};
