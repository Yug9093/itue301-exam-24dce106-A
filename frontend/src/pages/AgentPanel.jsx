import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../api';
import { useAuth } from '../context/AuthContext';

const FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

function getNextStatus(currentStatus) {
  const idx = FLOW.indexOf(currentStatus);
  if (idx === -1 || idx >= FLOW.length - 1) return null;
  return FLOW[idx + 1];
}

/**
 * Lazy-loaded agent dashboard for advancing parcel delivery statuses along FLOW.
 */
export default function AgentPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState('');

  const fetchAllParcels = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/parcels`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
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
  }, [token, logout, navigate]);

  useEffect(() => {
    fetchAllParcels();
  }, [fetchAllParcels]);

  const handleAdvanceStatus = async (parcel, nextStatus) => {
    const parcelId = parcel._id || parcel.trackingId;
    setUpdatingId(parcelId);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/parcels/${parcelId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Failed to update parcel status');
      }
      const updated = data.parcel || data;
      setParcels((prev) =>
        prev.map((p) =>
          p._id === parcel._id || p.trackingId === parcel.trackingId
            ? { ...p, ...updated, status: updated.status || nextStatus }
            : p
        )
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
          <p className="muted">Advance parcels forward through each delivery milestone.</p>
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
                <th>Next Milestone</th>
              </tr>
            </thead>
            <tbody>
              {parcels.map((parcel) => {
                const parcelId = parcel._id || parcel.trackingId;
                const nextStatus = getNextStatus(parcel.status);
                return (
                  <tr key={parcelId}>
                    <td className="mono">{parcel.trackingId}</td>
                    <td>{parcel.destinationCity}</td>
                    <td>{parcel.weightKg} kg</td>
                    <td style={{ textTransform: 'capitalize' }}>{parcel.serviceType}</td>
                    <td>₹{parcel.charge}</td>
                    <td style={{ textTransform: 'capitalize' }}>{parcel.status}</td>
                    <td>
                      {nextStatus ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={updatingId === parcelId}
                          onClick={() => handleAdvanceStatus(parcel, nextStatus)}
                        >
                          {updatingId === parcelId ? 'Updating...' : `Mark ${nextStatus}`}
                        </button>
                      ) : (
                        <span className="muted">No further moves</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
