const crypto = require('crypto');
const express = require('express');
const mongoose = require('mongoose');
const Hub = require('../models/Hub');
const Parcel = require('../models/Parcel');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateParcel = require('../middleware/validateParcel');

const router = express.Router();

const STATUS_PROGRESSION = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];
const ALLOWED_STATUSES = [...STATUS_PROGRESSION, 'cancelled'];

/**
 * Finds a parcel by MongoDB ObjectId or trackingId string.
 */
async function findParcelByIdOrTracking(identifier) {
  if (mongoose.Types.ObjectId.isValid(identifier)) {
    const byId = await Parcel.findById(identifier);
    if (byId) return byId;
  }
  return Parcel.findOne({ trackingId: identifier });
}

/**
 * Generates a unique SwiftParcel tracking code (SP-<TIMESTAMP>-<RAND>).
 */
function generateTrackingId() {
  const timePart = Date.now().toString(36).toUpperCase();
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `SP-${timePart}-${randPart}`;
}

/**
 * Computes parcel charge: ₹50 + ₹20/kg, multiplied by 1.5 for express, rounded to nearest rupee.
 */
function calculateCharge(weightKg, serviceType) {
  const base = 50 + 20 * weightKg;
  return Math.round(serviceType === 'express' ? base * 1.5 : base);
}

// POST /api/v1/parcels - Customer books a new parcel
router.post('/', authGuard, authorize('customer'), validateParcel, async (req, res, next) => {
  try {
    const { originHubId, destinationCity, weightKg, serviceType } = req.body;

    if (!mongoose.Types.ObjectId.isValid(originHubId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid originHubId format',
      });
    }

    const hub = await Hub.findById(originHubId);
    if (!hub) {
      return res.status(404).json({
        success: false,
        message: 'Origin hub not found',
      });
    }

    if (!hub.isOperational) {
      return res.status(400).json({
        success: false,
        message: 'Selected origin hub is currently not operational',
      });
    }

    const charge = calculateCharge(weightKg, serviceType);
    const parcel = await Parcel.create({
      trackingId: generateTrackingId(),
      customerId: req.user.id,
      originHubId: hub._id,
      destinationCity: destinationCity.trim(),
      weightKg,
      serviceType,
      charge,
      status: 'booked',
    });

    return res.status(201).json({
      success: true,
      parcel,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/parcels/my - Customer fetches their own booked parcels
router.get('/my', authGuard, authorize('customer'), async (req, res, next) => {
  try {
    const parcels = await Parcel.find({ customerId: req.user.id })
      .populate('originHubId', 'name city pincode')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      parcels,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/parcels - Agent fetches all parcels for dispatch management
router.get('/', authGuard, authorize('agent'), async (req, res, next) => {
  try {
    const parcels = await Parcel.find()
      .populate('originHubId', 'name city pincode')
      .populate('customerId', 'name email phone')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      parcels,
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/v1/parcels/:id/cancel - Owner-only cancellation (403 if requester is not the owner)
router.patch('/:id/cancel', authGuard, async (req, res, next) => {
  try {
    const parcel = await findParcelByIdOrTracking(req.params.id);
    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found',
      });
    }

    if (parcel.customerId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own parcels',
      });
    }

    if (parcel.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel parcel in "${parcel.status}" status`,
      });
    }

    parcel.status = 'cancelled';
    await parcel.save();

    return res.status(200).json({
      success: true,
      parcel,
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/v1/parcels/:id/status - Agent moves parcel to the next status (or requested valid status)
router.patch('/:id/status', authGuard, authorize('agent'), async (req, res, next) => {
  try {
    const parcel = await findParcelByIdOrTracking(req.params.id);
    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found',
      });
    }

    let nextStatus = req.body?.status;

    if (nextStatus !== undefined) {
      if (!ALLOWED_STATUSES.includes(nextStatus)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status. Allowed values: ${ALLOWED_STATUSES.join(', ')}`,
        });
      }
    } else {
      const currentIdx = STATUS_PROGRESSION.indexOf(parcel.status);
      if (currentIdx === -1 || currentIdx === STATUS_PROGRESSION.length - 1) {
        return res.status(400).json({
          success: false,
          message: `Parcel in "${parcel.status}" status cannot advance further`,
        });
      }
      nextStatus = STATUS_PROGRESSION[currentIdx + 1];
    }

    parcel.status = nextStatus;
    await parcel.save();

    return res.status(200).json({
      success: true,
      parcel,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
