import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { categoriesApi, requestsApi } from '../api/client';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  ALL_PRIORITIES,
  ALL_STATUSES,
  PriorityBadge,
  STATUS_LABELS,
  StatusBadge,
} from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';

export default function RequestsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [requests, setRequests] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    totalItems: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Controlled filter inputs synced with URL search params
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const statusFilter = searchParams.get('status') || '';
  const priorityFilter = searchParams.get('priority') || '';
  const categoryFilter = searchParams.get('categoryId') || '';
  const currentPage = Number(searchParams.get('page') || 1);

  useEffect(() => {
    categoriesApi
      .list()
      .then((data) => setCategories(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await requestsApi.list({
        search: searchParams.get('search') || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        categoryId: categoryFilter || undefined,
        page: currentPage,
        limit: 10,
      });
      setRequests(data.items || []);
      setPagination(
        data.pagination || { page: 1, limit: 10, totalItems: 0, totalPages: 0 },
      );
    } catch (err) {
      setError(err.message || 'Failed to load requests.');
    } finally {
      setLoading(false);
    }
  }, [searchParams, statusFilter, priorityFilter, categoryFilter, currentPage]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    if (key !== 'page') {
      next.set('page', '1');
    }
    setSearchParams(next);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    updateFilter('search', searchInput.trim());
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearchParams({});
  };

  const hasFilters = Boolean(
    searchParams.get('search') || statusFilter || priorityFilter || categoryFilter,
  );

  const getCategoryName = (id) => {
    const match = categories.find((c) => c.id === id);
    return match ? match.name : `Category #${id}`;
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>
            {user?.role === 'TECHNICIAN' ? 'Assigned Jobs' : 'Service Requests'}
          </h1>
          <p className="page-subtitle">
            Showing {pagination.totalItems} request
            {pagination.totalItems === 1 ? '' : 's'} in your scope.
          </p>
        </div>
        {user?.role === 'REQUESTER' && (
          <Link to="/requests/new" className="btn btn-primary">
            + New Request
          </Link>
        )}
      </div>

      {/* Filters */}
      <section className="card filter-card">
        <form onSubmit={handleSearchSubmit} className="filter-grid">
          <div className="search-field">
            <input
              type="search"
              className="form-input"
              placeholder="Search by request title..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            <button type="submit" className="btn btn-secondary">
              Search
            </button>
          </div>

          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => updateFilter('status', e.target.value)}
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            {ALL_STATUSES.map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          <select
            className="form-select"
            value={priorityFilter}
            onChange={(e) => updateFilter('priority', e.target.value)}
            aria-label="Filter by priority"
          >
            <option value="">All Priorities</option>
            {ALL_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p.charAt(0) + p.slice(1).toLowerCase()}
              </option>
            ))}
          </select>

          <select
            className="form-select"
            value={categoryFilter}
            onChange={(e) => updateFilter('categoryId', e.target.value)}
            aria-label="Filter by category"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={clearFilters}
            >
              Clear
            </button>
          )}
        </form>
      </section>

      <section className="card">
        {loading ? (
          <LoadingSpinner label="Loading requests..." />
        ) : error ? (
          <div className="page-error-box">
            <div className="alert alert-error">{error}</div>
            <button type="button" className="btn btn-secondary" onClick={loadRequests}>
              Retry
            </button>
          </div>
        ) : requests.length === 0 ? (
          <EmptyState
            title="No matching requests"
            description={
              hasFilters
                ? 'Try clearing or adjusting your search filters.'
                : 'There are no service requests to show yet.'
            }
            action={
              hasFilters ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={clearFilters}
                >
                  Clear Filters
                </button>
              ) : (
                user?.role === 'REQUESTER' && (
                  <Link to="/requests/new" className="btn btn-primary">
                    Create First Request
                  </Link>
                )
              )
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Location</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {requests.map((req) => (
                    <tr key={req.id}>
                      <td className="mono">#{req.id}</td>
                      <td>
                        <Link to={`/requests/${req.id}`} className="row-title-link">
                          {req.title}
                        </Link>
                      </td>
                      <td>{getCategoryName(req.categoryId)}</td>
                      <td className="muted">
                        {req.building}, Rm {req.room}
                      </td>
                      <td>
                        <PriorityBadge priority={req.priority} />
                      </td>
                      <td>
                        <StatusBadge status={req.status} />
                      </td>
                      <td className="muted">
                        {new Date(req.createdAt).toLocaleDateString()}
                      </td>
                      <td className="text-right">
                        <Link to={`/requests/${req.id}`} className="text-link">
                          Details →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination.totalPages > 1 && (
              <div className="pagination">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pagination.page <= 1}
                  onClick={() => updateFilter('page', String(pagination.page - 1))}
                >
                  ← Previous
                </button>
                <span className="pagination-info">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => updateFilter('page', String(pagination.page + 1))}
                >
                  Next →
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
