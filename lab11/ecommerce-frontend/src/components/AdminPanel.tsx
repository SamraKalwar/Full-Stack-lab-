import React, { useState } from 'react';
import { useStore } from '../state/StoreContext';

export const AdminPanel: React.FC = () => {
  const { state, dispatch, createProduct, restockProduct, deleteProduct, registerCustomer } =
    useStore();

  // Add Product Form State
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState('Electronics');
  const [pPrice, setPPrice] = useState('');
  const [pStock, setPStock] = useState('');

  // Add Customer Form State
  const [cName, setCName] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cCity, setCCity] = useState('');

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await createProduct({
      name: pName,
      category: pCategory,
      price: Number(pPrice),
      stock: Number(pStock),
    });
    if (ok) {
      setPName('');
      setPPrice('');
      setPStock('');
    }
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await registerCustomer({
      name: cName,
      email: cEmail,
      phone: cPhone || undefined,
      city: cCity || undefined,
    });
    if (ok) {
      setCName('');
      setCEmail('');
      setCPhone('');
      setCCity('');
    }
  };

  return (
    <div className="admin-layout">
      <div className="admin-forms">
        <section className="panel">
          <h2>Add New Product</h2>
          <form onSubmit={handleCreateProduct} className="stack-form">
            <div className="form-group">
              <label htmlFor="p-name">Product Name</label>
              <input
                id="p-name"
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="e.g. Logitech MX Master 3S"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="p-cat">Category</label>
                <input
                  id="p-cat"
                  value={pCategory}
                  onChange={(e) => setPCategory(e.target.value)}
                  placeholder="Electronics"
                />
              </div>
              <div className="form-group">
                <label htmlFor="p-price">Price (Rs.)</label>
                <input
                  id="p-price"
                  type="number"
                  min="1"
                  required
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  placeholder="4500"
                />
              </div>
              <div className="form-group">
                <label htmlFor="p-stock">Initial Stock</label>
                <input
                  id="p-stock"
                  type="number"
                  min="0"
                  required
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  placeholder="15"
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={state.submitting}>
              Create Product
            </button>
          </form>
        </section>

        <section className="panel">
          <h2>Register Customer</h2>
          <form onSubmit={handleCreateCustomer} className="stack-form">
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="c-name">Full Name</label>
                <input
                  id="c-name"
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder="Ayesha Malik"
                />
              </div>
              <div className="form-group">
                <label htmlFor="c-email">Email</label>
                <input
                  id="c-email"
                  type="email"
                  required
                  value={cEmail}
                  onChange={(e) => setCEmail(e.target.value)}
                  placeholder="ayesha@example.com"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="c-phone">Phone</label>
                <input
                  id="c-phone"
                  value={cPhone}
                  onChange={(e) => setCPhone(e.target.value)}
                  placeholder="0300-1234567"
                />
              </div>
              <div className="form-group">
                <label htmlFor="c-city">City</label>
                <input
                  id="c-city"
                  value={cCity}
                  onChange={(e) => setCCity(e.target.value)}
                  placeholder="Islamabad"
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={state.submitting}>
              Register Customer
            </button>
          </form>
        </section>

        <section className="panel">
          <h2>Guard Test (x-api-key Header)</h2>
          <p className="muted">
            Switch the API key to test NestJS <code>ApiKeyGuard</code> protection (403 Forbidden when blocked).
          </p>
          <div className="form-row">
            <button
              type="button"
              className={`btn btn-sm ${state.apiKey !== 'blocked' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => dispatch({ type: 'SET_API_KEY', payload: 'demo-key' })}
            >
              Valid Key (demo-key)
            </button>
            <button
              type="button"
              className={`btn btn-sm ${state.apiKey === 'blocked' ? 'btn-danger' : 'btn-secondary'}`}
              onClick={() => dispatch({ type: 'SET_API_KEY', payload: 'blocked' })}
            >
              Blocked Key (blocked)
            </button>
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <h2>Product Inventory</h2>
          <span className="muted">{state.products.length} items</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {state.products.map((p) => (
                <tr key={p.id}>
                  <td>#{p.id}</td>
                  <td>
                    <strong>{p.name}</strong>
                  </td>
                  <td>{p.category}</td>
                  <td>Rs. {p.price.toLocaleString()}</td>
                  <td>{p.stock}</td>
                  <td>
                    <div className="action-row">
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        disabled={state.submitting}
                        onClick={() => restockProduct(p.id, p.stock + 5)}
                      >
                        +5 Stock
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-xs"
                        disabled={state.submitting}
                        onClick={() => deleteProduct(p.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
