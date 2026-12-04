import mongoose from 'mongoose';

const adminAppSettingSchema = new mongoose.Schema(
  {
    scope: {
      type: String,
      required: true,
      unique: true,
      default: 'default',
    },
    wallet_setting: { type: mongoose.Schema.Types.Mixed, default: {} },
    tip_setting: { type: mongoose.Schema.Types.Mixed, default: {} },
    country: { type: mongoose.Schema.Types.Mixed, default: {} },
    onboarding_screens: { type: [mongoose.Schema.Types.Mixed], default: [] },
    driver_selfie_setting: {
      type: mongoose.Schema.Types.Mixed,
      default: { enabled: true, orderLimit: 3, retentionDays: 7 },
    },
  },
  {
    timestamps: true,
    minimize: false,
  },
);

export const AdminAppSetting =
  mongoose.models.TaxiAdminAppSetting || mongoose.model('TaxiAdminAppSetting', adminAppSettingSchema);
