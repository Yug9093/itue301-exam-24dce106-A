import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../api';
import { useAuth } from '../context/AuthContext';

/**
 * Controlled booking form with live derived charge estimation:
 * charge = round((50 + 20 * weightKg) * (express ? 1.5 : 1)).
 */
export default function BookParcelPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [originHubId, setOriginHubId] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [serviceType, setServiceType] = useState('standard');

  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [hubsError, setHubsError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [bookingResult, setBookingResult] = useState(null);

  // Derived during render from controlled inputs — never stored in separate state
  const numericWeight = parseFloat(weightKg);
  const estimatedCharge =
    !Number.isNaN(numericWeight) && numericWeight > 0
      ? Math.round((50 + 20 * numericWeight) * (serviceType === 'express' ? 1.5 : 1))
      : 0;

  useEffect(() => {
    let ignore = false;

    async function fetchHubs() {
      setHubsLoading(true);
      setHubsError('');
      try {
        const res = await fetch(`${API_BASE_URL}/hubs`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (res.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || 'Failed to load operational hubs');
        }
        const hubList = Array.isArray(data) ? data : data.hubs || [];
        if (!ignore) {
          setHubs(hubList);
          if (hubList.length > 0) {
            setOriginHubId((prev) => prev || hubList[0]._id);
          }
        }
      } catch (err) {
        if (!ignore) {
          setHubsError(err.message || 'Could not load hubs');
        }
      } finally {
        if (!ignore) {
          setHubsLoading(false);
        }
      }
    }

    fetchHubs();
    return () => {
      ignore = true;
    };
  }, [token, logout, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setBookingResult(null);
    setSubmitting(true);

    try {
      const res = await fetch(`${API_BASE_URL}/parcels`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          originHubId,
          destinationCity: destinationCity.trim(),
          weightKg: Number(weightKg),
          serviceType,
        }),
      });

      if (res.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to book parcel');
      }

      setBookingResult(data.parcel || data);
      setDestinationCity('');
      setWeightKg('');
    } catch (err) {
      setSubmitError(err.message || 'Could not book parcel');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page-container">
      <div className="page-header">
        <h1>Book a Parcel</h1>
        <p className="muted">Enter shipment details for instant pricing and dispatch booking.</p>
      </div>

      <div className="card-panel">
        {hubsLoading ? (
          <p className="loading-text">Loading origin hubs...</p>
        ) : hubsError ? (
          <div className="alert alert-error">{hubsError}</div>
        ) : null}

        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="originHub">Origin Hub</label>
            <select
              id="originHub"
              value={originHubId}
              onChange={(e) => setOriginHubId(e.target.value)}
              required
              disabled={hubsLoading || hubs.length === 0}
            >
              {hubs.length === 0 ? (
                <option value="">No operational hubs available</option>
              ) : (
                hubs.map((hub) => (
                  <option key={hub._id} value={hub._id}>
                    {hub.name} — {hub.city} ({hub.pincode})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="destinationCity">Destination City</label>
            <input
              id="destinationCity"
              type="text"
              value={destinationCity}
              onChange={(e) => setDestinationCity(e.target.value)}
              placeholder="e.g., Ahmedabad"
              required
            />
          </div>

          <div className="form-row">
            <div className="form-field">
              <label htmlFor="weightKg">Weight (kg)</label>
              <input
                id="weightKg"
                type="number"
                step="0.1"
                min="0.1"
                max="100"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                placeholder="e.g., 2"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="serviceType">Service Type</label>
              <select
                id="serviceType"
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
              >
                <option value="standard">Standard</option>
                <option value="express">Express (1.5x)</option>
              </select>
            </div>
          </div>

          <div className="estimate-box" aria-live="polite">
            <span className="estimate-label">Estimated charge: ₹{estimatedCharge}</span>
            <span className="estimate-formula">
              Base ₹50 + ₹20/kg{serviceType === 'express' ? ' × 1.5 (Express)' : ''}
            </span>
          </div>

          {submitError && <div className="alert alert-error">{submitError}</div>}

          {bookingResult && (
            <div className="alert alert-success">
              Parcel booked! Tracking ID: <strong>{bookingResult.trackingId}</strong> — Charge: ₹
              {bookingResult.charge}{' '}
              <button
                type="button"
                className="link-inline"
                onClick={() => navigate('/my-parcels')}
              >
                View My Parcels
              </button>
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting || !originHubId}>
            {submitting ? 'Booking...' : 'Book Parcel'}
          </button>
        </form>
      </div>
    </section>
  );
}
