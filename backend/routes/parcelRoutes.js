const crypto = require('crypto');
const express = require('express');
const mongoose = require('mongoose');
const Hub = require('../models/Hub');
const Customer = require('../models/Customer');
const Parcel = require('../models/Parcel');
const parcelEvents = require('../events/parcelEvents');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateParcel = require('../middleware/validateParcel');

const router = express.Router();

// Strict forward-only delivery lifecycle order
const FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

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
 * Generates a unique SwiftParcel tracking code (SP-<TIMESTAMP>-<DIGITS>).
 */
function generateTrackingId() {
  const timePart = Date.now().toString(36).toUpperCase();
  const randDigits = crypto.randomInt(1000, 9999);
  return `SP-${timePart}-${randDigits}`;
}

/**
 * Computes parcel charge on the server: ₹50 + ₹20/kg, multiplied by 1.5 for express, rounded.
 */
function calculateCharge(weightKg, serviceType) {
  const base = 50 + 20 * weightKg;
  return Math.round(serviceType === 'express' ? base * 1.5 : base);
}

// POST /api/v1/parcels - Customer books a new parcel
router.post('/', authGuard, authorize('customer'), validateParcel, async (req, res, next) => {
  try {
    const { originHubId, destinationCity, weightKg } = req.body;
    const serviceType = req.body.serviceType || 'standard';

    if (!mongoose.Types.ObjectId.isValid(originHubId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid originHubId format',
      });
    }

    const hub = await Hub.findById(originHubId);
    if (!hub || !hub.isOperational) {
      return res.status(400).json({
        success: false,
        message: !hub
          ? 'Origin hub does not exist'
          : 'Selected origin hub is currently not operational',
      });
    }

    // Server always computes charge and ignores any client-provided charge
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

    const customer = await Customer.findById(req.user.id).select('email').lean();

    // Emit parcel-booked asynchronously without blocking the 201 HTTP response
    parcelEvents.emit('parcel-booked', {
      trackingId: parcel.trackingId,
      destinationCity: parcel.destinationCity,
      email: customer?.email || '',
    });

    return res.status(201).json({
      success: true,
      parcel,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/parcels/my - Customer fetches their own parcels (newest first, hub populated)
router.get('/my', authGuard, authorize('customer'), async (req, res, next) => {
  try {
    const parcels = await Parcel.find({ customerId: req.user.id })
      .populate('originHubId', 'name city')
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
      .populate('originHubId', 'name city')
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

// PATCH /api/v1/parcels/:id/cancel - Owner-only cancellation allowed only while status is "booked"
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

// PATCH /api/v1/parcels/:id/status - Agent advances parcel strictly forward along FLOW
router.patch('/:id/status', authGuard, authorize('agent'), async (req, res, next) => {
  try {
    const parcel = await findParcelByIdOrTracking(req.params.id);
    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found',
      });
    }

    const currentIdx = FLOW.indexOf(parcel.status);
    if (currentIdx === -1 || currentIdx >= FLOW.length - 1) {
      return res.status(400).json({
        success: false,
        message: `Parcel in "${parcel.status}" status cannot advance further`,
      });
    }

    const expectedNext = FLOW[currentIdx + 1];
    const requestedStatus = req.body?.status;

    if (requestedStatus !== undefined) {
      const nextIdx = FLOW.indexOf(requestedStatus);
      if (nextIdx !== currentIdx + 1) {
        return res.status(400).json({
          success: false,
          message: `Invalid status transition from "${parcel.status}" to "${requestedStatus}". Next allowed status is "${expectedNext}".`,
        });
      }
    }

    parcel.status = expectedNext;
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
