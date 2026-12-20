import { createContext, useCallback, useContext, useEffect, useReducer } from 'react';
import { authApi, setUnauthorizedHandler } from '../api/client';

const TOKEN_KEY = 'fixflow_token';
const USER_KEY = 'fixflow_user';

function loadInitialState() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const rawUser = localStorage.getItem(USER_KEY);
    const user = rawUser ? JSON.parse(rawUser) : null;
    if (token && user) {
      return { token, user, isAuthenticated: true, loading: false };
    }
  } catch {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
  return { token: null, user: null, isAuthenticated: false, loading: false };
}

function authReducer(state, action) {
  switch (action.type) {
    case 'AUTH_START':
      return { ...state, loading: true };
    case 'AUTH_SUCCESS':
      return {
        token: action.payload.token,
        user: action.payload.user,
        isAuthenticated: true,
        loading: false,
      };
    case 'AUTH_FAILURE':
      return { ...state, loading: false };
    case 'LOGOUT':
      return {
        token: null,
        user: null,
        isAuthenticated: false,
        loading: false,
      };
    default:
      return state;
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(authReducer, undefined, loadInitialState);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    dispatch({ type: 'LOGOUT' });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(async (email, password) => {
    dispatch({ type: 'AUTH_START' });
    try {
      const data = await authApi.login({ email, password });
      localStorage.setItem(TOKEN_KEY, data.accessToken);
      localStorage.setItem(USER_KEY, JSON.stringify(data.user));
      dispatch({
        type: 'AUTH_SUCCESS',
        payload: { token: data.accessToken, user: data.user },
      });
      return data.user;
    } catch (err) {
      dispatch({ type: 'AUTH_FAILURE' });
      throw err;
    }
  }, []);

  const register = useCallback(async (fullName, email, password) => {
    dispatch({ type: 'AUTH_START' });
    try {
      const user = await authApi.register({ fullName, email, password });
      dispatch({ type: 'AUTH_FAILURE' });
      return user;
    } catch (err) {
      dispatch({ type: 'AUTH_FAILURE' });
      throw err;
    }
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}
