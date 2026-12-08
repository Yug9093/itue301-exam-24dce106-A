import { useCallback, useEffect, useState } from 'react';
import ParcelCard from '../components/ParcelCard';
import { useAuth } from '../context/AuthContext';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

/**
 * Displays the signed-in customer's parcels using ParcelCard and handles booking cancellation.
 */
export default function MyParcelsPage() {
  const { token } = useAuth();
  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const fetchParcels = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/parcels/mine`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Failed to fetch parcels');
      }
      setParcels(Array.isArray(data) ? data : data.parcels || []);
    } catch (err) {
      setError(err.message || 'Could not load your parcels');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchParcels();
  }, [fetchParcels]);

  const handleCancel = async (trackingId) => {
    setActionMessage('');
    setError('');
    try {
      const res = await fetch(`${API_BASE}/parcels/${trackingId}/cancel`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Failed to cancel parcel');
      }
      setParcels((prev) =>
        prev.map((p) => (p.trackingId === trackingId ? { ...p, status: 'cancelled' } : p))
      );
      setActionMessage(`Parcel ${trackingId} has been cancelled.`);
    } catch (err) {
      setError(err.message || 'Cancellation failed');
    }
  };

  return (
    <section className="page-container">
      <div className="page-header page-header-row">
        <div>
          <h1>My Parcels</h1>
          <p className="muted">Track your active shipments and cancel bookings before dispatch.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={fetchParcels}>
          Refresh
        </button>
      </div>

      {actionMessage && <div className="alert alert-success">{actionMessage}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="loading-state">Loading your parcels...</div>
      ) : parcels.length === 0 ? (
        <div className="empty-state">No parcels booked yet.</div>
      ) : (
        <div className="parcels-grid">
          {parcels.map((parcel) => (
            <ParcelCard
              key={parcel.trackingId || parcel._id}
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

