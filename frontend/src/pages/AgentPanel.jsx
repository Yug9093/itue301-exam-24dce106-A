import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

const STATUS_OPTIONS = ['booked', 'in-transit', 'out-for-delivery', 'delivered', 'cancelled'];

/**
 * Lazy-loaded agent dashboard for updating parcel delivery statuses.
 */
export default function AgentPanel() {
  const { token } = useAuth();
  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState('');

  const fetchAllParcels = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/parcels`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Failed to load dispatch queue');
      }
      setParcels(Array.isArray(data) ? data : data.parcels || []);
    } catch (err) {
      setError(err.message || 'Unable to fetch parcels');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchAllParcels();
  }, [fetchAllParcels]);

  const handleStatusChange = async (trackingId, nextStatus) => {
    setUpdatingId(trackingId);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/parcels/${trackingId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Failed to update parcel status');
      }
      setParcels((prev) =>
        prev.map((p) => (p.trackingId === trackingId ? { ...p, status: nextStatus } : p))
      );
    } catch (err) {
      setError(err.message || 'Status update failed');
    } finally {
      setUpdatingId('');
    }
  };

  return (
    <section className="page-container">
      <div className="page-header page-header-row">
        <div>
          <h1>Agent Dispatch Panel</h1>
          <p className="muted">Update parcel delivery status across active routes.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={fetchAllParcels}>
          Refresh Queue
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="loading-state">Loading dispatch queue...</div>
      ) : parcels.length === 0 ? (
        <div className="empty-state">No parcels found in dispatch queue.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tracking ID</th>
                <th>Destination</th>
                <th>Weight</th>
                <th>Service</th>
                <th>Charge</th>
                <th>Current Status</th>
                <th>Update Status</th>
              </tr>
            </thead>
            <tbody>
              {parcels.map((parcel) => (
                <tr key={parcel.trackingId || parcel._id}>
                  <td className="mono">{parcel.trackingId}</td>
                  <td>{parcel.destinationCity}</td>
                  <td>{parcel.weightKg} kg</td>
                  <td style={{ textTransform: 'capitalize' }}>{parcel.serviceType}</td>
                  <td>₹{parcel.charge}</td>
                  <td>{parcel.status}</td>
                  <td>
                    <select
                      aria-label={`Update status for ${parcel.trackingId}`}
                      value={parcel.status}
                      disabled={updatingId === parcel.trackingId}
                      onChange={(e) => handleStatusChange(parcel.trackingId, e.target.value)}
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

