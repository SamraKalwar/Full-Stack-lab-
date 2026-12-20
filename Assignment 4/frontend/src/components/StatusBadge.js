const STATUS_META = {
  OPEN: { label: 'Open', className: 'badge-open' },
  ASSIGNED: { label: 'Assigned', className: 'badge-assigned' },
  IN_PROGRESS: { label: 'In Progress', className: 'badge-progress' },
  RESOLVED: { label: 'Resolved', className: 'badge-resolved' },
  CLOSED: { label: 'Closed', className: 'badge-closed' },
  CANCELLED: { label: 'Cancelled', className: 'badge-cancelled' },
};

const PRIORITY_META = {
  LOW: { label: 'Low', className: 'priority-low' },
  MEDIUM: { label: 'Medium', className: 'priority-medium' },
  HIGH: { label: 'High', className: 'priority-high' },
  URGENT: { label: 'Urgent', className: 'priority-urgent' },
};

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || { label: status, className: 'badge-closed' };
  return (
    <span className={`badge ${meta.className}`}>
      <span className="badge-dot" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const meta = PRIORITY_META[priority] || { label: priority, className: 'priority-medium' };
  return <span className={`priority-tag ${meta.className}`}>{meta.label}</span>;
}

export const ALL_STATUSES = Object.keys(STATUS_META);
export const ALL_PRIORITIES = Object.keys(PRIORITY_META);
export const STATUS_LABELS = Object.fromEntries(
  Object.entries(STATUS_META).map(([k, v]) => [k, v.label]),
);
