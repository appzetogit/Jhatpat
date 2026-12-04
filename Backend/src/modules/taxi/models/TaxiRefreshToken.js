import mongoose from 'mongoose';

const taxiRefreshTokenSchema = new mongoose.Schema(
  {
    subjectId: {
      type: String,
      required: true,
      index: true,
    },
    role: {
      type: String,
      required: true,
      enum: ['user', 'driver', 'admin'],
      index: true,
    },
    token: {
      type: String,
      required: true,
      unique: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 },
    },
  },
  { timestamps: true },
);

export const TaxiRefreshToken =
  mongoose.models.TaxiRefreshToken || mongoose.model('TaxiRefreshToken', taxiRefreshTokenSchema);
