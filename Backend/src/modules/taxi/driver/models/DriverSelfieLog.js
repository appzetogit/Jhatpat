import mongoose from 'mongoose';

const driverSelfieLogSchema = new mongoose.Schema(
  {
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TaxiDriver',
      required: true,
      index: true,
    },
    imageUrl: {
      type: String,
      required: true,
      trim: true,
    },
    storageKey: {
      type: String,
      required: true,
      trim: true,
    },
    completedOrdersCount: {
      type: Number,
      default: 0,
    },
    capturedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
  },
  {
    collection: 'taxidriverselfielogs',
    timestamps: true,
  },
);

driverSelfieLogSchema.index({ driverId: 1, capturedAt: -1 });

export const DriverSelfieLog =
  mongoose.models.TaxiDriverSelfieLog || mongoose.model('TaxiDriverSelfieLog', driverSelfieLogSchema);
