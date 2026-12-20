import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { categoriesApi, requestsApi } from '../api/client';
import LoadingSpinner from '../components/LoadingSpinner';
import { ALL_PRIORITIES } from '../components/StatusBadge';
import { useToast } from '../context/ToastContext';

export default function CreateRequestPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [categories, setCategories] = useState([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    categoryId: '',
    building: '',
    room: '',
    priority: 'MEDIUM',
  });

  useEffect(() => {
    categoriesApi
      .list()
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setCategories(list);
        if (list.length > 0) {
          setForm((prev) => ({ ...prev, categoryId: String(list[0].id) }));
        }
      })
      .catch((err) => setError(err.message || 'Could not load categories.'))
      .finally(() => setLoadingCats(false));
  }, []);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.title.trim().length < 3) {
      setError('Title must be at least 3 characters.');
      return;
    }
    if (form.description.trim().length < 5) {
      setError('Please provide a clear description (at least 5 characters).');
      return;
    }
    if (!form.categoryId) {
      setError('Please select a service category.');
      return;
    }
    if (!form.building.trim() || !form.room.trim()) {
      setError('Please enter both the building and room number.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await requestsApi.create({
        title: form.title.trim(),
        description: form.description.trim(),
        categoryId: Number(form.categoryId),
        building: form.building.trim(),
        room: form.room.trim(),
        priority: form.priority,
      });
      showToast(`Request #${created.id} submitted!`, 'success');
      navigate(`/requests/${created.id}`);
    } catch (err) {
      setError(err.message || 'Failed to submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingCats) return <LoadingSpinner label="Loading service categories..." />;

  return (
    <div className="page page-narrow">
      <div className="page-header">
        <div>
          <Link to="/requests" className="back-link">
            ← Back to Requests
          </Link>
          <h1>Submit Maintenance Request</h1>
          <p className="page-subtitle">
            Describe the issue clearly so dispatch can assign the right technician quickly.
          </p>
        </div>
      </div>

      <section className="card">
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="stacked-form" noValidate>
          <div className="form-group">
            <label htmlFor="req-title">Issue Title</label>
            <input
              id="req-title"
              type="text"
              className="form-input"
              placeholder="e.g. Projector HDMI port damaged"
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              maxLength={120}
              required
            />
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="req-category">Service Category</label>
              <select
                id="req-category"
                className="form-select"
                value={form.categoryId}
                onChange={(e) => updateField('categoryId', e.target.value)}
                required
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="req-priority">Priority</label>
              <select
                id="req-priority"
                className="form-select"
                value={form.priority}
                onChange={(e) => updateField('priority', e.target.value)}
              >
                {ALL_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p.charAt(0) + p.slice(1).toLowerCase()}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="req-building">Building</label>
              <input
                id="req-building"
                type="text"
                className="form-input"
                placeholder="e.g. CS Building"
                value={form.building}
                onChange={(e) => updateField('building', e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="req-room">Room / Area</label>
              <input
                id="req-room"
                type="text"
                className="form-input"
                placeholder="e.g. 302"
                value={form.room}
                onChange={(e) => updateField('room', e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="req-description">Detailed Description</label>
            <textarea
              id="req-description"
              className="form-textarea"
              rows={5}
              placeholder="Explain what happened, when it started, and any safety concerns..."
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              required
            />
          </div>

          <div className="form-actions">
            <Link to="/requests" className="btn btn-ghost">
              Cancel
            </Link>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
