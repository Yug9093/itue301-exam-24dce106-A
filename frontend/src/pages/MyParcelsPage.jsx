import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../api';
import ParcelCard from '../components/ParcelCard';
import { useAuth } from '../context/AuthContext';

const STATUS_FILTER_OPTIONS = [
  'All',
  'booked',
  'in-transit',
  'out-for-delivery',
  'delivered',
  'cancelled',
];

/**
 * Displays the signed-in customer's parcels from GET /api/v1/parcels/my,
 * supports client-side status filtering, and updates cancelled parcels in state.
 */
export default function MyParcelsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [actionMessage, setActionMessage] = useState('');

  const fetchParcels = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/parcels/my`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }

      if (!res.ok) {
        throw new Error('Request failed');
      }

      const data = await res.json();
      setParcels(Array.isArray(data) ? data : data.parcels || []);
    } catch {
      setError('Unable to load your parcels. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [token, logout, navigate]);

  useEffect(() => {
    fetchParcels();
  }, [fetchParcels]);

  const handleCancel = async (trackingId) => {
    setActionMessage('');
    setError('');

    // Prefer MongoDB _id when available, falling back to trackingId
    const targetParcel = parcels.find((p) => p.trackingId === trackingId);
    const parcelId = targetParcel?._id || trackingId;

    try {
      const res = await fetch(`${API_BASE_URL}/parcels/${parcelId}/cancel`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Failed to cancel parcel');
      }

      const updatedParcel = data.parcel || data;
      // Update only the affected parcel in state using the server response (no full re-fetch)
      setParcels((prev) =>
        prev.map((p) =>
          p.trackingId === trackingId || (updatedParcel._id && p._id === updatedParcel._id)
            ? { ...p, ...updatedParcel, status: updatedParcel.status || 'cancelled' }
            : p
        )
      );
      setActionMessage(`Parcel ${trackingId} has been cancelled.`);
    } catch (err) {
      setError(err.message || 'Unable to cancel parcel. Please try again.');
    }
  };

  // Client-side filter derived at render time without firing another API call
  const filteredParcels =
    statusFilter === 'All'
      ? parcels
      : parcels.filter((parcel) => parcel.status === statusFilter);

  return (
    <section className="page-container">
      <div className="page-header page-header-row">
        <div>
          <h1>My Parcels</h1>
          <p className="muted">Track your active shipments and cancel bookings before dispatch.</p>
        </div>

        <div className="filter-controls">
          <label htmlFor="statusFilter" className="sr-only">
            Filter by status
          </label>
          <select
            id="statusFilter"
            className="filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter parcels by status"
          >
            {STATUS_FILTER_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>

          <button type="button" className="btn btn-outline btn-sm" onClick={fetchParcels}>
            Refresh
          </button>
        </div>
      </div>

      {actionMessage && <div className="alert alert-success">{actionMessage}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="loading-state" role="status" aria-live="polite">
          Loading your parcels...
        </div>
      ) : filteredParcels.length === 0 ? (
        <div className="empty-state">
          {parcels.length === 0
            ? 'No parcels booked yet.'
            : `No parcels match status "${statusFilter}".`}
        </div>
      ) : (
        <div className="parcels-grid">
          {filteredParcels.map((parcel) => (
            <ParcelCard
              key={parcel._id || parcel.trackingId}
              trackingId={parcel.trackingId}
              destinationCity={parcel.destinationCity}
              weightKg={parcel.weightKg}
              serviceType={parcel.serviceType}
              status={parcel.status}
              charge={parcel.charge}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </section>
  );
}
