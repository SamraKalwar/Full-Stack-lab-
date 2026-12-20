import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { categoriesApi, dashboardApi, requestsApi } from '../api/client';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';
import StarRating from '../components/StarRating';
import {
  ALL_PRIORITIES,
  PriorityBadge,
  STATUS_LABELS,
  StatusBadge,
} from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function RequestDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [request, setRequest] = useState(null);
  const [categories, setCategories] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  // Modal state
  const [activeModal, setActiveModal] = useState(null); // 'edit' | 'cancel' | 'assign' | 'resolve' | 'reopen' | 'feedback'
  const [modalError, setModalError] = useState('');

  // Form states for modals
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    categoryId: '',
    building: '',
    room: '',
    priority: 'MEDIUM',
  });
  const [selectedTechId, setSelectedTechId] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [rating, setRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const promises = [requestsApi.getById(id), categoriesApi.list()];
      if (user?.role === 'DISPATCHER') {
        promises.push(dashboardApi.get());
      }
      const results = await Promise.all(promises);
      const reqData = results[0];
      const catList = Array.isArray(results[1]) ? results[1] : [];

      setRequest(reqData);
      setCategories(catList);

      if (user?.role === 'DISPATCHER' && results[2]?.technicianWorkloads) {
        setTechnicians(results[2].technicianWorkloads);
      }
    } catch (err) {
      setError(err.message || 'Could not load request details.');
    } finally {
      setLoading(false);
    }
  }, [id, user?.role]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const closeModal = () => {
    setActiveModal(null);
    setModalError('');
  };

  const openEdit = () => {
    setEditForm({
      title: request.title,
      description: request.description,
      categoryId: String(request.categoryId),
      building: request.building,
      room: request.room,
      priority: request.priority,
    });
    setModalError('');
    setActiveModal('edit');
  };

  const openAssign = () => {
    const eligible = technicians.find(
      (t) =>
        t.supportedCategoryIds.includes(request.categoryId) &&
        t.currentWorkload < t.maxWorkload,
    );
    setSelectedTechId(
      eligible ? String(eligible.technicianId) : technicians[0] ? String(technicians[0].technicianId) : '',
    );
    setModalError('');
    setActiveModal('assign');
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setActionBusy(true);
    try {
      await requestsApi.update(request.id, {
        title: editForm.title.trim(),
        description: editForm.description.trim(),
        categoryId: Number(editForm.categoryId),
        building: editForm.building.trim(),
        room: editForm.room.trim(),
        priority: editForm.priority,
      });
      showToast('Request updated successfully.', 'success');
      closeModal();
      await loadDetail();
    } catch (err) {
      setModalError(err.message || 'Update failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancel = async () => {
    setModalError('');
    setActionBusy(true);
    try {
      await requestsApi.cancel(request.id);
      showToast('Request cancelled.', 'info');
      closeModal();
      await loadDetail();
    } catch (err) {
      setModalError(err.message || 'Could not cancel request.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    if (!selectedTechId) {
      setModalError('Please choose a technician.');
      return;
    }
    setActionBusy(true);
    try {
      await requestsApi.assign(request.id, selectedTechId);
      showToast('Technician assigned successfully.', 'success');
      closeModal();
      await loadDetail();
    } catch (err) {
      setModalError(err.message || 'Assignment failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleStart = async () => {
    setActionBusy(true);
    try {
      await requestsApi.start(request.id);
      showToast('Job marked In Progress.', 'success');
      await loadDetail();
    } catch (err) {
      showToast(err.message || 'Could not start job.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleResolveSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    if (resolutionNote.trim().length < 5) {
      setModalError('Please enter a brief resolution note (at least 5 characters).');
      return;
    }
    setActionBusy(true);
    try {
      await requestsApi.resolve(request.id, resolutionNote.trim());
      showToast('Request marked Resolved!', 'success');
      setResolutionNote('');
      closeModal();
      await loadDetail();
    } catch (err) {
      setModalError(err.message || 'Could not resolve request.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCloseRequest = async () => {
    setActionBusy(true);
    try {
      await requestsApi.close(request.id);
      showToast('Request closed! You can now leave feedback.', 'success');
      await loadDetail();
    } catch (err) {
      showToast(err.message || 'Could not close request.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReopenSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    if (reopenReason.trim().length < 5) {
      setModalError('Please explain why you are reopening this request.');
      return;
    }
    setActionBusy(true);
    try {
      await requestsApi.reopen(request.id, reopenReason.trim());
      showToast('Request reopened and returned to Dispatch.', 'info');
      setReopenReason('');
      closeModal();
      await loadDetail();
    } catch (err) {
      setModalError(err.message || 'Could not reopen request.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setActionBusy(true);
    try {
      await requestsApi.submitFeedback(
        request.id,
        rating,
        feedbackComment.trim(),
      );
      showToast('Thank you for your feedback!', 'success');
      setFeedbackComment('');
      closeModal();
      await loadDetail();
    } catch (err) {
      setModalError(err.message || 'Could not submit feedback.');
    } finally {
      setActionBusy(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading request details..." />;

  if (error || !request) {
    return (
      <div className="page-error-box">
        <div className="alert alert-error">{error || 'Request not found.'}</div>
        <Link to="/requests" className="btn btn-secondary">
          ← Back to Requests
        </Link>
      </div>
    );
  }

  const isOwner = user?.role === 'REQUESTER' && request.requesterId === user.id;
  const isAssignedTech =
    user?.role === 'TECHNICIAN' && request.assignedTechnicianId === user.id;
  const isDispatcher = user?.role === 'DISPATCHER';

  const canEdit = isOwner && request.status === 'OPEN';
  const canCancel = isOwner && request.status === 'OPEN';
  const canAssign = isDispatcher && request.status === 'OPEN';
  const canStart = isAssignedTech && request.status === 'ASSIGNED';
  const canResolve = isAssignedTech && request.status === 'IN_PROGRESS';
  const canClose = isOwner && request.status === 'RESOLVED';
  const canReopen = isOwner && request.status === 'RESOLVED';
  const canFeedback = isOwner && request.status === 'CLOSED' && !request.feedback;

  const hasAnyAction =
    canEdit ||
    canCancel ||
    canAssign ||
    canStart ||
    canResolve ||
    canClose ||
    canReopen ||
    canFeedback;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <Link to="/requests" className="back-link">
            ← Back to Requests
          </Link>
          <div className="detail-title-row">
            <span className="detail-id mono">#{request.id}</span>
            <h1>{request.title}</h1>
          </div>
          <div className="detail-badges">
            <StatusBadge status={request.status} />
            <PriorityBadge priority={request.priority} />
            <span className="meta-pill">
              {request.category?.name || `Category #${request.categoryId}`}
            </span>
          </div>
        </div>
      </div>

      <div className="detail-grid">
        <div className="detail-main">
          {/* Description & Resolution */}
          <section className="card">
            <div className="card-header">
              <h2>Issue Details</h2>
            </div>
            <p className="detail-description">{request.description}</p>

            {request.resolutionNote && (
              <div className="callout callout-success">
                <div className="callout-title">Resolution Note</div>
                <p>{request.resolutionNote}</p>
              </div>
            )}
          </section>

          {/* Feedback Card */}
          {request.feedback && (
            <section className="card">
              <div className="card-header">
                <h2>Requester Feedback</h2>
                <StarRating value={request.feedback.rating} readOnly />
              </div>
              <p className="detail-description">
                {request.feedback.comment || 'No written comment provided.'}
              </p>
              <div className="muted small-text">
                Rated {request.feedback.rating}/5 on{' '}
                {new Date(request.feedback.createdAt).toLocaleString()}
              </div>
            </section>
          )}

          {/* Status History Timeline */}
          <section className="card">
            <div className="card-header">
              <h2>Status History &amp; Audit Trail</h2>
              <span className="muted small-text">
                {request.history?.length || 0} event
                {request.history?.length === 1 ? '' : 's'}
              </span>
            </div>

            {request.history && request.history.length > 0 ? (
              <ol className="timeline">
                {request.history.map((entry, idx) => (
                  <li key={entry.id || idx} className="timeline-item">
                    <span className="timeline-dot" aria-hidden="true" />
                    <div className="timeline-content">
                      <div className="timeline-top">
                        <strong>
                          {entry.fromStatus
                            ? `${STATUS_LABELS[entry.fromStatus] || entry.fromStatus} → ${
                                STATUS_LABELS[entry.toStatus] || entry.toStatus
                              }`
                            : `Created as ${STATUS_LABELS[entry.toStatus] || entry.toStatus}`}
                        </strong>
                        <span className="muted small-text">
                          {new Date(entry.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {entry.note && <p className="timeline-note">{entry.note}</p>}
                      <div className="muted small-text">
                        Actor ID #{entry.changedByUserId}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="muted">No status transitions recorded yet.</p>
            )}
          </section>
        </div>

        {/* Right Sidebar: Actions + Metadata */}
        <aside className="detail-side">
          {hasAnyAction && (
            <section className="card action-card">
              <div className="card-header">
                <h2>Available Actions</h2>
              </div>
              <div className="action-stack">
                {canAssign && (
                  <button
                    type="button"
                    className="btn btn-primary btn-block"
                    onClick={openAssign}
                  >
                    Assign Technician
                  </button>
                )}
                {canStart && (
                  <button
                    type="button"
                    className="btn btn-primary btn-block"
                    onClick={handleStart}
                    disabled={actionBusy}
                  >
                    {actionBusy ? 'Updating...' : 'Start Working'}
                  </button>
                )}
                {canResolve && (
                  <button
                    type="button"
                    className="btn btn-success btn-block"
                    onClick={() => {
                      setModalError('');
                      setActiveModal('resolve');
                    }}
                  >
                    Mark as Resolved
                  </button>
                )}
                {canClose && (
                  <button
                    type="button"
                    className="btn btn-success btn-block"
                    onClick={handleCloseRequest}
                    disabled={actionBusy}
                  >
                    {actionBusy ? 'Closing...' : 'Confirm & Close Request'}
                  </button>
                )}
                {canReopen && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-block"
                    onClick={() => {
                      setModalError('');
                      setActiveModal('reopen');
                    }}
                  >
                    Reopen Issue
                  </button>
                )}
                {canFeedback && (
                  <button
                    type="button"
                    className="btn btn-primary btn-block"
                    onClick={() => {
                      setModalError('');
                      setActiveModal('feedback');
                    }}
                  >
                    Leave Feedback &amp; Rating
                  </button>
                )}
                {canEdit && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-block"
                    onClick={openEdit}
                  >
                    Edit Request
                  </button>
                )}
                {canCancel && (
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-block"
                    onClick={() => {
                      setModalError('');
                      setActiveModal('cancel');
                    }}
                  >
                    Cancel Request
                  </button>
                )}
              </div>
            </section>
          )}

          <section className="card">
            <div className="card-header">
              <h2>Request Info</h2>
            </div>
            <dl className="meta-list">
              <div>
                <dt>Location</dt>
                <dd>
                  {request.building}, Room {request.room}
                </dd>
              </div>
              <div>
                <dt>Category</dt>
                <dd>{request.category?.name || `#${request.categoryId}`}</dd>
              </div>
              <div>
                <dt>Assigned Technician</dt>
                <dd>
                  {request.assignment ? (
                    <div className="assigned-info">
                      <strong>{request.assignment.fullName}</strong>
                      <span className="muted small-text">
                        {request.assignment.email}
                      </span>
                    </div>
                  ) : (
                    <span className="muted">Unassigned</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Submitted</dt>
                <dd>{new Date(request.createdAt).toLocaleString()}</dd>
              </div>
              <div>
                <dt>Last Updated</dt>
                <dd>{new Date(request.updatedAt).toLocaleString()}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      {/* Edit Modal */}
      <Modal
        isOpen={activeModal === 'edit'}
        title="Edit Request"
        onClose={closeModal}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={closeModal}>
              Cancel
            </button>
            <button
              type="submit"
              form="edit-request-form"
              className="btn btn-primary"
              disabled={actionBusy}
            >
              {actionBusy ? 'Saving...' : 'Save Changes'}
            </button>
          </>
        }
      >
        {modalError && <div className="alert alert-error">{modalError}</div>}
        <form id="edit-request-form" onSubmit={handleEditSubmit} className="stacked-form">
          <div className="form-group">
            <label htmlFor="edit-title">Title</label>
            <input
              id="edit-title"
              className="form-input"
              value={editForm.title}
              onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
              required
            />
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="edit-cat">Category</label>
              <select
                id="edit-cat"
                className="form-select"
                value={editForm.categoryId}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, categoryId: e.target.value }))
                }
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="edit-prio">Priority</label>
              <select
                id="edit-prio"
                className="form-select"
                value={editForm.priority}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, priority: e.target.value }))
                }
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
              <label htmlFor="edit-building">Building</label>
              <input
                id="edit-building"
                className="form-input"
                value={editForm.building}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, building: e.target.value }))
                }
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="edit-room">Room</label>
              <input
                id="edit-room"
                className="form-input"
                value={editForm.room}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, room: e.target.value }))
                }
                required
              />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="edit-desc">Description</label>
            <textarea
              id="edit-desc"
              className="form-textarea"
              rows={4}
              value={editForm.description}
              onChange={(e) =>
                setEditForm((p) => ({ ...p, description: e.target.value }))
              }
              required
            />
          </div>
        </form>
      </Modal>

      {/* Assign Technician Modal */}
      <Modal
        isOpen={activeModal === 'assign'}
        title="Assign Technician"
        onClose={closeModal}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={closeModal}>
              Cancel
            </button>
            <button
              type="submit"
              form="assign-form"
              className="btn btn-primary"
              disabled={actionBusy}
            >
              {actionBusy ? 'Assigning...' : 'Confirm Assignment'}
            </button>
          </>
        }
      >
        {modalError && <div className="alert alert-error">{modalError}</div>}
        <form id="assign-form" onSubmit={handleAssignSubmit} className="stacked-form">
          <p className="muted">
            Select a technician who supports{' '}
            <strong>{request.category?.name || `Category #${request.categoryId}`}</strong>{' '}
            and has fewer than 3 active jobs.
          </p>
          <div className="tech-option-list">
            {technicians.map((tech) => {
              const supports = tech.supportedCategoryIds.includes(request.categoryId);
              const hasCapacity = tech.currentWorkload < tech.maxWorkload;
              const eligible = supports && hasCapacity;
              return (
                <label
                  key={tech.technicianId}
                  className={`tech-option ${!eligible ? 'ineligible' : ''} ${
                    String(tech.technicianId) === selectedTechId ? 'selected' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="technicianId"
                    value={tech.technicianId}
                    checked={String(tech.technicianId) === selectedTechId}
                    onChange={(e) => setSelectedTechId(e.target.value)}
                  />
                  <div className="tech-option-body">
                    <strong>{tech.fullName}</strong>
                    <span className="muted small-text">
                      Load: {tech.currentWorkload}/{tech.maxWorkload}
                      {!supports ? ' · Category mismatch' : ''}
                      {supports && !hasCapacity ? ' · At max capacity' : ''}
                    </span>
                  </div>
                </label>
              );
            })}
          </div>
        </form>
      </Modal>

      {/* Resolve Modal */}
      <Modal
        isOpen={activeModal === 'resolve'}
        title="Resolve Service Request"
        onClose={closeModal}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={closeModal}>
              Cancel
            </button>
            <button
              type="submit"
              form="resolve-form"
              className="btn btn-success"
              disabled={actionBusy}
            >
              {actionBusy ? 'Resolving...' : 'Mark Resolved'}
            </button>
          </>
        }
      >
        {modalError && <div className="alert alert-error">{modalError}</div>}
        <form id="resolve-form" onSubmit={handleResolveSubmit} className="stacked-form">
          <div className="form-group">
            <label htmlFor="res-note">Resolution Note</label>
            <textarea
              id="res-note"
              className="form-textarea"
              rows={4}
              placeholder="Summarize the fix performed and verification steps..."
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              required
            />
          </div>
        </form>
      </Modal>

      {/* Reopen Modal */}
      <Modal
        isOpen={activeModal === 'reopen'}
        title="Reopen Request"
        onClose={closeModal}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={closeModal}>
              Cancel
            </button>
            <button
              type="submit"
              form="reopen-form"
              className="btn btn-primary"
              disabled={actionBusy}
            >
              {actionBusy ? 'Reopening...' : 'Reopen Request'}
            </button>
          </>
        }
      >
        {modalError && <div className="alert alert-error">{modalError}</div>}
        <form id="reopen-form" onSubmit={handleReopenSubmit} className="stacked-form">
          <p className="muted">
            Reopening clears the current assignment and sends this ticket back to
            Dispatch as Open while keeping full history.
          </p>
          <div className="form-group">
            <label htmlFor="reopen-reason">Reason for reopening</label>
            <textarea
              id="reopen-reason"
              className="form-textarea"
              rows={4}
              placeholder="Describe what is still broken..."
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              required
            />
          </div>
        </form>
      </Modal>

      {/* Feedback Modal */}
      <Modal
        isOpen={activeModal === 'feedback'}
        title="Rate This Service"
        onClose={closeModal}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={closeModal}>
              Cancel
            </button>
            <button
              type="submit"
              form="feedback-form"
              className="btn btn-primary"
              disabled={actionBusy}
            >
              {actionBusy ? 'Submitting...' : 'Submit Feedback'}
            </button>
          </>
        }
      >
        {modalError && <div className="alert alert-error">{modalError}</div>}
        <form id="feedback-form" onSubmit={handleFeedbackSubmit} className="stacked-form">
          <div className="form-group">
            <label>Overall Rating</label>
            <StarRating value={rating} onChange={setRating} />
          </div>
          <div className="form-group">
            <label htmlFor="fb-comment">Comment (Optional)</label>
            <textarea
              id="fb-comment"
              className="form-textarea"
              rows={3}
              placeholder="Share how the repair went..."
              value={feedbackComment}
              onChange={(e) => setFeedbackComment(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* Cancel Confirm Modal */}
      <Modal
        isOpen={activeModal === 'cancel'}
        title="Cancel Service Request?"
        onClose={closeModal}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={closeModal}>
              Keep Request
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleCancel}
              disabled={actionBusy}
            >
              {actionBusy ? 'Cancelling...' : 'Yes, Cancel Request'}
            </button>
          </>
        }
      >
        {modalError && <div className="alert alert-error">{modalError}</div>}
        <p className="muted">
          This will permanently mark <strong>#{request.id} {request.title}</strong> as
          Cancelled. It will no longer count against your active request limit.
        </p>
      </Modal>
    </div>
  );
}
