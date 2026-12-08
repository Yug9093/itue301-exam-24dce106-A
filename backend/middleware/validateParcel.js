const ALLOWED_SERVICES = ['standard', 'express'];

/**
 * Validates POST /api/v1/parcels body before any database query is executed.
 * Checks originHubId, destinationCity (non-empty string), weightKg (0.1 to 30), and serviceType.
 */
function validateParcel(req, res, next) {
  const { originHubId, destinationCity, weightKg, serviceType } = req.body || {};

  if (!originHubId || typeof originHubId !== 'string' || !originHubId.trim()) {
    return res.status(400).json({
      success: false,
      message: 'originHubId is required',
    });
  }

  if (typeof destinationCity !== 'string' || destinationCity.trim().length < 2) {
    return res.status(400).json({
      success: false,
      message: 'destinationCity must be a non-empty string (at least 2 characters)',
    });
  }

  if (typeof weightKg !== 'number' || !Number.isFinite(weightKg) || weightKg < 0.1 || weightKg > 30) {
    return res.status(400).json({
      success: false,
      message: 'weightKg must be a valid number between 0.1 and 30',
    });
  }

  if (serviceType !== undefined && !ALLOWED_SERVICES.includes(serviceType)) {
    return res.status(400).json({
      success: false,
      message: 'serviceType must be either "standard" or "express"',
    });
  }

  return next();
}

module.exports = validateParcel;
