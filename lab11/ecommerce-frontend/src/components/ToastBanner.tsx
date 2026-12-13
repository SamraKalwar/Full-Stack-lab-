import React from 'react';
import { useStore } from '../state/StoreContext';

export const ToastBanner: React.FC = () => {
  const { state, dispatch } = useStore();
  if (!state.toast) return null;

  return (
    <div className={`toast toast-${state.toast.type}`} role="alert">
      <span>{state.toast.message}</span>
      <button
        type="button"
        className="toast-close"
        onClick={() => dispatch({ type: 'DISMISS_TOAST' })}
        aria-label="Dismiss notification"
      >
        ×
      </button>
    </div>
  );
};
