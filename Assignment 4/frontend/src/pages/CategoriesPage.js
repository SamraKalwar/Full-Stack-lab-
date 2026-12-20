import { useCallback, useEffect, useState } from 'react';
import { categoriesApi, dashboardApi } from '../api/client';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';
import { useToast } from '../context/ToastContext';

export default function CategoriesPage() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create form modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // Combine active category details with dispatcher dashboard counts (which include inactive!)
      const [activeCats, dash] = await Promise.all([
        categoriesApi.list(),
        dashboardApi.get(),
      ]);
      const activeMap = new Map(activeCats.map((c) => [c.id, c]));
      const merged = (dash.countsByCategory || []).map((c) => {
        const detail = activeMap.get(c.categoryId);
        return {
          id: c.categoryId,
          name: c.name,
          description: detail?.description || '',
          active: c.active,
          requestCount: c.count,
        };
      });
      setCategories(merged);
    } catch (err) {
      setError(err.message || 'Failed to load categories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openCreateModal = () => {
    setEditingCat(null);
    setName('');
    setDescription('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (cat) => {
    setEditingCat(cat);
    setName(cat.name);
    setDescription(cat.description || '');
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (name.trim().length < 2) {
      setFormError('Category name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      if (editingCat) {
        await categoriesApi.update(editingCat.id, {
          name: name.trim(),
          description: description.trim() || undefined,
        });
        showToast('Category updated.', 'success');
      } else {
        await categoriesApi.create({
          name: name.trim(),
          description: description.trim() || 'Campus maintenance service category.',
          active: true,
        });
        showToast('Category created!', 'success');
      }
      setModalOpen(false);
      await loadCategories();
    } catch (err) {
      setFormError(err.message || 'Could not save category.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (cat) => {
    try {
      await categoriesApi.update(cat.id, { active: !cat.active });
      showToast(
        `${cat.name} ${cat.active ? 'deactivated' : 'activated'}.`,
        'success',
      );
      await loadCategories();
    } catch (err) {
      showToast(err.message || 'Failed to update category status.', 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading categories..." />;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Service Categories</h1>
          <p className="page-subtitle">
            Manage maintenance categories available for new requests and technician routing.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          + New Category
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="category-grid">
        {categories.map((cat) => (
          <div
            key={cat.id}
            className={`card category-card ${!cat.active ? 'inactive' : ''}`}
          >
            <div className="category-card-top">
              <div>
                <h3>{cat.name}</h3>
                <span className="category-id-label">ID #{cat.id}</span>
              </div>
              <span className={`badge ${cat.active ? 'badge-resolved' : 'badge-cancelled'}`}>
                <span className="badge-dot" aria-hidden="true" />
                {cat.active ? 'Active' : 'Inactive'}
              </span>
            </div>

            {cat.description && (
              <p className="category-desc">{cat.description}</p>
            )}

            <div className="category-card-bottom">
              <span className="muted">
                {cat.requestCount} request{cat.requestCount === 1 ? '' : 's'}
              </span>
              <div className="inline-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => openEditModal(cat)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${cat.active ? 'btn-ghost' : 'btn-primary'}`}
                  onClick={() => toggleActive(cat)}
                >
                  {cat.active ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal
        isOpen={modalOpen}
        title={editingCat ? `Edit Category: ${editingCat.name}` : 'Create Service Category'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="category-form"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Saving...' : editingCat ? 'Save Changes' : 'Create Category'}
            </button>
          </>
        }
      >
        {formError && <div className="alert alert-error">{formError}</div>}
        <form id="category-form" onSubmit={handleSave} className="stacked-form">
          <div className="form-group">
            <label htmlFor="cat-name">Category Name</label>
            <input
              id="cat-name"
              type="text"
              className="form-input"
              placeholder="e.g. HVAC & Cooling"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="cat-desc">Description</label>
            <textarea
              id="cat-desc"
              className="form-textarea"
              rows={3}
              placeholder="Describe what issues belong under this category."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
