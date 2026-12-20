import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardApi, requestsApi } from '../api/client';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import StarRating from '../components/StarRating';
import {
  ALL_STATUSES,
  PriorityBadge,
  STATUS_LABELS,
  StatusBadge,
} from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';

export default function DashboardPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [recentRequests, setRecentRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashData, reqData] = await Promise.all([
        dashboardApi.get(),
        requestsApi.list({ page: 1, limit: 5 }),
      ]);
      setDashboard(dashData);
      setRecentRequests(reqData.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) return <LoadingSpinner label="Loading your dashboard..." />;

  if (error) {
    return (
      <div className="page-error-box">
        <div className="alert alert-error">{error}</div>
        <button type="button" className="btn btn-secondary" onClick={loadData}>
          Try Again
        </button>
      </div>
    );
  }

  const statusCounts =
    dashboard?.countsByStatus || dashboard?.assignedCountsByStatus || {};

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Welcome, {user?.fullName?.split(' ')[0]}</h1>
          <p className="page-subtitle">
            {user?.role === 'DISPATCHER' &&
              'System-wide maintenance overview, technician workloads, and category metrics.'}
            {user?.role === 'TECHNICIAN' &&
              'Your assigned jobs, active capacity, and service feedback summary.'}
            {user?.role === 'REQUESTER' &&
              'Track your submitted maintenance requests and remaining active quota.'}
          </p>
        </div>
        <div className="header-actions">
          {user?.role === 'REQUESTER' && (
            <Link to="/requests/new" className="btn btn-primary">
              + New Request
            </Link>
          )}
          <Link to="/requests" className="btn btn-secondary">
            View All Requests
          </Link>
        </div>
      </div>

      {/* Role Summary KPI Strip */}
      <div className="kpi-grid">
        {user?.role === 'REQUESTER' && (
          <>
            <div className="kpi-card kpi-accent">
              <div className="kpi-label">Active Quota Used</div>
              <div className="kpi-value">
                {dashboard.activeCount} / {dashboard.maxActiveRequests}
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${Math.min(
                      100,
                      (dashboard.activeCount / dashboard.maxActiveRequests) * 100,
                    )}%`,
                  }}
                />
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Total Submitted</div>
              <div className="kpi-value">{dashboard.totalCount}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Awaiting Your Review</div>
              <div className="kpi-value">{statusCounts.RESOLVED || 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Open Requests</div>
              <div className="kpi-value">{statusCounts.OPEN || 0}</div>
            </div>
          </>
        )}

        {user?.role === 'TECHNICIAN' && (
          <>
            <div className="kpi-card kpi-accent">
              <div className="kpi-label">Active Workload</div>
              <div className="kpi-value">
                {dashboard.currentWorkload} / {dashboard.maxWorkload}
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${Math.min(
                      100,
                      (dashboard.currentWorkload / dashboard.maxWorkload) * 100,
                    )}%`,
                  }}
                />
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Assigned (To Start)</div>
              <div className="kpi-value">{statusCounts.ASSIGNED || 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">In Progress</div>
              <div className="kpi-value">{statusCounts.IN_PROGRESS || 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Average Rating</div>
              <div className="kpi-value rating-kpi">
                {dashboard.averageRating !== null
                  ? dashboard.averageRating.toFixed(2)
                  : '—'}
              </div>
              <div className="kpi-meta">
                {dashboard.feedbackCount} review
                {dashboard.feedbackCount === 1 ? '' : 's'}
              </div>
            </div>
          </>
        )}

        {user?.role === 'DISPATCHER' && (
          <>
            <div className="kpi-card kpi-accent">
              <div className="kpi-label">Total Requests</div>
              <div className="kpi-value">{dashboard.totalRequests}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Needs Dispatch (Open)</div>
              <div className="kpi-value">{statusCounts.OPEN || 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Active Work Orders</div>
              <div className="kpi-value">
                {(statusCounts.ASSIGNED || 0) + (statusCounts.IN_PROGRESS || 0)}
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Resolved / Closed</div>
              <div className="kpi-value">
                {(statusCounts.RESOLVED || 0) + (statusCounts.CLOSED || 0)}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Status Breakdown */}
      <section className="card">
        <div className="card-header">
          <h2>Status Breakdown</h2>
        </div>
        <div className="status-strip">
          {ALL_STATUSES.map((status) => (
            <Link
              key={status}
              to={`/requests?status=${status}`}
              className="status-tile"
            >
              <StatusBadge status={status} />
              <span className="status-tile-count">{statusCounts[status] || 0}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Dispatcher-only Analytics */}
      {user?.role === 'DISPATCHER' && (
        <div className="two-col-grid">
          <section className="card">
            <div className="card-header">
              <h2>Technician Workloads &amp; Ratings</h2>
            </div>
            <div className="workload-list">
              {dashboard.technicianWorkloads.map((tech) => {
                const pct = Math.min(
                  100,
                  (tech.currentWorkload / tech.maxWorkload) * 100,
                );
                const full = tech.currentWorkload >= tech.maxWorkload;
                return (
                  <div key={tech.technicianId} className="workload-item">
                    <div className="workload-top">
                      <div>
                        <div className="workload-name">{tech.fullName}</div>
                        <div className="workload-email">{tech.email}</div>
                      </div>
                      <div className="workload-stats">
                        <span className={`capacity-pill ${full ? 'full' : ''}`}>
                          {tech.currentWorkload} / {tech.maxWorkload} jobs
                        </span>
                      </div>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${full ? 'progress-danger' : ''}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="workload-bottom">
                      <span>
                        Assigned: {tech.assignedCount} · In Progress:{' '}
                        {tech.inProgressCount}
                      </span>
                      <span className="tech-rating-inline">
                        {tech.averageRating !== null ? (
                          <>
                            <StarRating value={Math.round(tech.averageRating)} readOnly />
                            <span>
                              {tech.averageRating.toFixed(2)} ({tech.feedbackCount})
                            </span>
                          </>
                        ) : (
                          'No ratings yet'
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <h2>Requests by Category</h2>
              <Link to="/categories" className="text-link">
                Manage →
              </Link>
            </div>
            <div className="category-bars">
              {dashboard.countsByCategory.map((cat) => {
                const maxCount = Math.max(
                  1,
                  ...dashboard.countsByCategory.map((c) => c.count),
                );
                const pct = Math.round((cat.count / maxCount) * 100);
                return (
                  <div key={cat.categoryId} className="category-bar-row">
                    <div className="category-bar-label">
                      <span>
                        {cat.name}{' '}
                        {!cat.active && (
                          <span className="muted-tag">Inactive</span>
                        )}
                      </span>
                      <strong>{cat.count}</strong>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${!cat.active ? 'progress-muted' : ''}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Recent Requests */}
      <section className="card">
        <div className="card-header">
          <h2>Recent Requests</h2>
          <Link to="/requests" className="text-link">
            See all →
          </Link>
        </div>

        {recentRequests.length === 0 ? (
          <EmptyState
            title="No requests yet"
            description={
              user?.role === 'REQUESTER'
                ? 'Submit your first campus maintenance request to get started.'
                : 'Requests assigned to your view will appear here.'
            }
            action={
              user?.role === 'REQUESTER' && (
                <Link to="/requests/new" className="btn btn-primary">
                  Submit a Request
                </Link>
              )
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title</th>
                  <th>Location</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {recentRequests.map((req) => (
                  <tr key={req.id}>
                    <td className="mono">#{req.id}</td>
                    <td>
                      <Link to={`/requests/${req.id}`} className="row-title-link">
                        {req.title}
                      </Link>
                    </td>
                    <td className="muted">
                      {req.building}, Rm {req.room}
                    </td>
                    <td>
                      <PriorityBadge priority={req.priority} />
                    </td>
                    <td>
                      <StatusBadge status={req.status} />
                    </td>
                    <td className="text-right">
                      <Link to={`/requests/${req.id}`} className="text-link">
                        Open →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
