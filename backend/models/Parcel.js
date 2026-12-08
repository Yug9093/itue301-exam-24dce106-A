const mongoose = require('mongoose');

/**
 * Parcel schema stored in exact MongoDB collection "Parcel".
 * Enforces weight bounds, allowed service types, and status enum constraints.
 */
const parcelSchema = new mongoose.Schema(
  {
    trackingId: {
      type: String,
      required: [true, 'Tracking ID is required'],
      unique: true,
      trim: true,
      match: [/^SP-[A-Z0-9-]+$/, 'Tracking ID must match SP-* format'],
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer reference is required'],
    },
    originHubId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hub',
      required: [true, 'Origin hub reference is required'],
    },
    destinationCity: {
      type: String,
      required: [true, 'Destination city is required'],
      trim: true,
      minlength: [2, 'Destination city must be at least 2 characters'],
    },
    weightKg: {
      type: Number,
      required: [true, 'Weight is required'],
      min: [0.1, 'Weight must be at least 0.1 kg'],
      max: [30, 'Weight cannot exceed 30 kg'],
    },
    serviceType: {
      type: String,
      enum: {
        values: ['standard', 'express'],
        message: 'Service type must be standard or express',
      },
      default: 'standard',
    },
    charge: {
      type: Number,
      required: [true, 'Charge is required'],
      min: [0, 'Charge must be non-negative'],
    },
    status: {
      type: String,
      enum: {
        values: ['booked', 'in-transit', 'out-for-delivery', 'delivered', 'cancelled'],
        message: 'Invalid parcel status',
      },
      default: 'booked',
    },
  },
  {
    timestamps: true,
    collection: 'Parcel',
  }
);

// Compound index to speed up per-customer newest-first parcel queries
parcelSchema.index({ customerId: 1, createdAt: -1 });

module.exports = mongoose.model('Parcel', parcelSchema);
