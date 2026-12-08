// Colour-map for parcel status pill badges
const STATUS_COLOR_MAP = {
  booked: { backgroundColor: '#dbeafe', color: '#1d4ed8', borderColor: '#93c5fd' },
  'in-transit': { backgroundColor: '#ffedd5', color: '#c2410c', borderColor: '#fdba74' },
  'out-for-delivery': { backgroundColor: '#f3e8ff', color: '#7e22ce', borderColor: '#d8b4fe' },
  delivered: { backgroundColor: '#dcfce7', color: '#15803d', borderColor: '#86efac' },
  cancelled: { backgroundColor: '#f1f5f9', color: '#475569', borderColor: '#cbd5e1' },
};

/**
 * Presentational parcel card; receives display props and an onCancel callback without calling APIs directly.
 */
export default function ParcelCard({
  trackingId,
  destinationCity,
  weightKg,
  serviceType,
  status,
  charge,
  onCancel,
}) {
  const pillStyle = STATUS_COLOR_MAP[status] || STATUS_COLOR_MAP.cancelled;

  return (
    <article className="parcel-card">
      <div className="parcel-card-header">
        <div>
          <span className="parcel-label">Tracking ID</span>
          <h3 className="parcel-tracking">{trackingId}</h3>
        </div>
        <div className="parcel-badges">
          {serviceType === 'express' && <span className="express-tag">EXPRESS</span>}
          <span className="status-pill" style={pillStyle}>
            {status}
          </span>
        </div>
      </div>

      <dl className="parcel-details">
        <div className="parcel-detail-item">
          <dt>Destination City</dt>
          <dd>{destinationCity}</dd>
        </div>
        <div className="parcel-detail-item">
          <dt>Weight</dt>
          <dd>{weightKg} kg</dd>
        </div>
        <div className="parcel-detail-item">
          <dt>Service Type</dt>
          <dd style={{ textTransform: 'capitalize' }}>{serviceType}</dd>
        </div>
        <div className="parcel-detail-item">
          <dt>Charge</dt>
          <dd className="parcel-charge">₹{charge}</dd>
        </div>
      </dl>

      {status === 'booked' && typeof onCancel === 'function' && (
        <div className="parcel-card-actions">
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => onCancel(trackingId)}
          >
            Cancel
          </button>
        </div>
      )}
    </article>
  );
}

