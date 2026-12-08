import { createContext, useContext, useState } from 'react';

const STORAGE_KEY = 'swiftparcel_auth';

// Hydrate auth state once on mount so page refreshes preserve the active session
function loadInitialAuth() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { customer: null, token: null, role: null };
    const parsed = JSON.parse(raw);
    return {
      customer: parsed.customer || null,
      token: parsed.token || null,
      role: parsed.role || parsed.customer?.role || null,
    };
  } catch {
    return { customer: null, token: null, role: null };
  }
}

const AuthContext = createContext(null);

/**
 * Provides { customer, token, role } plus login() and logout() across the component tree.
 */
export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(loadInitialAuth);

  const login = (customerData, authToken) => {
    const resolvedCustomer = authToken !== undefined ? customerData : customerData?.customer ?? null;
    const resolvedToken = authToken !== undefined ? authToken : customerData?.token ?? null;
    const resolvedRole = resolvedCustomer?.role ?? customerData?.role ?? null;

    const nextAuth = {
      customer: resolvedCustomer,
      token: resolvedToken,
      role: resolvedRole,
    };

    setAuth(nextAuth);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextAuth));
    } catch {
      // Ignore storage errors
    }
  };

  const logout = () => {
    const emptyAuth = { customer: null, token: null, role: null };
    setAuth(emptyAuth);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <AuthContext.Provider
      value={{
        customer: auth.customer,
        token: auth.token,
        role: auth.role,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
