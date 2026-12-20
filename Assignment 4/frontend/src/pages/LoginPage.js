import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const DEMO_ACCOUNTS = [
  { label: 'Dispatcher', name: 'Amina Tariq', email: 'dispatcher@fixflow.edu' },
  { label: 'Technician', name: 'Bilal Ahmed', email: 'tech1@fixflow.edu' },
  { label: 'Requester', name: 'Hassan Ali', email: 'requester1@fixflow.edu' },
];

export default function LoginPage() {
  const { login, loading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const from = location.state?.from?.pathname || '/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    try {
      const user = await login(email.trim(), password);
      showToast(`Welcome back, ${user.fullName}!`, 'success');
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed. Please check your credentials.');
    }
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Password123');
    setError('');
  };

  return (
    <div className="auth-layout">
      <div className="auth-hero">
        <div className="auth-hero-brand">
          <div className="brand-logo brand-logo-lg" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
              <path
                d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <span>FixFlow</span>
        </div>
        <h1>Campus maintenance dispatch, without the chaos.</h1>
        <p>
          Submit issues, assign qualified technicians, enforce workload limits,
          and track every status change from report to resolution in one place.
        </p>
        <div className="auth-highlights">
          <div className="highlight-item">
            <span className="highlight-dot" />
            <span>Role-based workflows for Requesters, Technicians &amp; Dispatchers</span>
          </div>
          <div className="highlight-item">
            <span className="highlight-dot" />
            <span>Complete status history audit trail on every service request</span>
          </div>
          <div className="highlight-item">
            <span className="highlight-dot" />
            <span>Live technician workload caps &amp; feedback ratings</span>
          </div>
        </div>
      </div>

      <div className="auth-panel">
        <div className="auth-card">
          <div className="auth-card-header">
            <h2>Sign in to FixFlow</h2>
            <p>Enter your university credentials to continue.</p>
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <div className="form-group">
              <label htmlFor="email">Email Address</label>
              <input
                id="email"
                type="email"
                className="form-input"
                placeholder="you@fixflow.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                className="form-input"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="demo-accounts">
            <div className="demo-label">Quick-fill demo accounts (Password: Password123)</div>
            <div className="demo-chips">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  className="demo-chip"
                  onClick={() => fillDemo(acc.email)}
                >
                  <strong>{acc.label}</strong>
                  <span>{acc.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="auth-footer">
            New requester? <Link to="/register">Create an account</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
