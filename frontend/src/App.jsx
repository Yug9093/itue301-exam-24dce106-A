import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import NavBar from './components/NavBar';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import BookParcelPage from './pages/BookParcelPage';
import LoginPage from './pages/LoginPage';
import MyParcelsPage from './pages/MyParcelsPage';

// Code-split AgentPanel so customer bundles do not download agent-only code up front
const AgentPanel = lazy(() => import('./pages/AgentPanel'));

/**
 * Root application shell defining public, customer-protected, and agent-only routes.
 */
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="app-shell">
          <NavBar />
          <main className="main-content">
            <Suspense fallback={<div className="loading-state">Loading agent tools…</div>}>
              <Routes>
                <Route path="/" element={<LoginPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route
                  path="/book"
                  element={
                    <ProtectedRoute>
                      <BookParcelPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/my-parcels"
                  element={
                    <ProtectedRoute>
                      <MyParcelsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/agent"
                  element={
                    <ProtectedRoute requiredRole="agent">
                      <AgentPanel />
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </Suspense>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
