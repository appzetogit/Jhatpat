import { ApiError } from '../../../../utils/ApiError.js';
import { deleteStoredFile, saveImageFile } from '../../../../services/storage.service.js';
import { AdminAppSetting } from '../../admin/models/AdminAppSetting.js';
import { Driver } from '../models/Driver.js';
import { DriverSelfieLog } from '../models/DriverSelfieLog.js';
import { emitToDriver, notifyLateAvailableDriver } from '../../services/dispatchService.js';
import { logger } from '../../../../utils/logger.js';

const DEFAULT_SELFIE_SETTING = {
  enabled: true,
  orderLimit: 3,
  retentionDays: 7,
};

export const normalizeDriverSelfieSetting = (raw = {}) => {
  const enabled = raw?.enabled !== false;
  const parsedLimit = Number(raw?.orderLimit ?? DEFAULT_SELFIE_SETTING.orderLimit);
  const orderLimit = Number.isFinite(parsedLimit) ? Math.max(1, Math.min(100, Math.round(parsedLimit))) : DEFAULT_SELFIE_SETTING.orderLimit;
  const parsedRetention = Number(raw?.retentionDays ?? DEFAULT_SELFIE_SETTING.retentionDays);
  const retentionDays = Number.isFinite(parsedRetention) ? Math.max(1, Math.min(30, Math.round(parsedRetention))) : DEFAULT_SELFIE_SETTING.retentionDays;

  return {
    enabled,
    orderLimit,
    retentionDays,
  };
};

export const getDriverSelfieSettings = async () => {
  const doc = await AdminAppSetting.findOne({ scope: 'default' })
    .select('driver_selfie_setting')
    .lean();

  return normalizeDriverSelfieSetting(doc?.driver_selfie_setting || {});
};

export const updateDriverSelfieSettings = async (input = {}) => {
  const current = await getDriverSelfieSettings();
  const next = normalizeDriverSelfieSetting({
    ...current,
    ...(input || {}),
  });

  await AdminAppSetting.findOneAndUpdate(
    { scope: 'default' },
    { $set: { driver_selfie_setting: next } },
    { upsert: true, new: true },
  );

  // If disabled by admin, unblock any drivers waiting for selfie
  if (!next.enabled) {
    await Driver.updateMany(
      { selfieVerificationRequired: true },
      { $set: { selfieVerificationRequired: false } },
    );
  }

  return next;
};

export const getDriverSelfieStatus = async (driverId) => {
  const [driver, settings] = await Promise.all([
    Driver.findById(driverId)
      .select('completedOrdersSinceLastSelfie selfieVerificationRequired lastSelfieAt lastSelfieUrl')
      .lean(),
    getDriverSelfieSettings(),
  ]);

  if (!driver) {
    throw new ApiError(404, 'Driver not found');
  }

  const completedCount = Number(driver.completedOrdersSinceLastSelfie || 0);
  const required = Boolean(settings.enabled && (driver.selfieVerificationRequired || completedCount >= settings.orderLimit));

  return {
    enabled: settings.enabled,
    orderLimit: settings.orderLimit,
    retentionDays: settings.retentionDays,
    completedOrdersSinceLastSelfie: completedCount,
    ordersRemainingBeforeSelfie: settings.enabled ? Math.max(0, settings.orderLimit - completedCount) : null,
    selfieVerificationRequired: required,
    lastSelfieAt: driver.lastSelfieAt || null,
    lastSelfieUrl: driver.lastSelfieUrl || '',
  };
};

/**
 * Increment driver's completed order counter (rides + parcels) and flag selfie
 * verification if the admin-configured limit has been reached.
 */
export const recordCompletedOrderForSelfie = async (driverId) => {
  const settings = await getDriverSelfieSettings();
  if (!settings.enabled) {
    return { selfieVerificationRequired: false, completedOrdersSinceLastSelfie: 0, orderLimit: settings.orderLimit };
  }

  const updated = await Driver.findByIdAndUpdate(
    driverId,
    { $inc: { completedOrdersSinceLastSelfie: 1 } },
    { returnDocument: 'after', select: 'completedOrdersSinceLastSelfie selfieVerificationRequired' },
  );

  if (!updated) {
    return { selfieVerificationRequired: false, completedOrdersSinceLastSelfie: 0, orderLimit: settings.orderLimit };
  }

  const completed = Number(updated.completedOrdersSinceLastSelfie || 0);
  const needsSelfie = completed >= settings.orderLimit;

  if (needsSelfie && !updated.selfieVerificationRequired) {
    await Driver.updateOne(
      { _id: updated._id },
      { $set: { selfieVerificationRequired: true } },
    );
  }

  if (needsSelfie) {
    emitToDriver(updated._id, 'driver:selfie:required', {
      selfieVerificationRequired: true,
      completedOrdersSinceLastSelfie: completed,
      orderLimit: settings.orderLimit,
    });
  }

  return {
    selfieVerificationRequired: needsSelfie,
    completedOrdersSinceLastSelfie: completed,
    orderLimit: settings.orderLimit,
  };
};

/**
 * Save a live selfie uploaded by a driver, log it for admin review (7-day TTL),
 * reset the order counter, and resume order dispatch immediately.
 */
export const submitDriverSelfie = async ({ driverId, file }) => {
  if (!file?.buffer?.length) {
    throw new ApiError(400, 'Selfie image is required');
  }

  const driver = await Driver.findById(driverId).select('completedOrdersSinceLastSelfie isOnline');
  if (!driver) {
    throw new ApiError(404, 'Driver not found');
  }

  const settings = await getDriverSelfieSettings();
  const saved = await saveImageFile(file, 'taxi-selfies');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + settings.retentionDays * 24 * 60 * 60 * 1000);

  const log = await DriverSelfieLog.create({
    driverId: driver._id,
    imageUrl: saved.url,
    storageKey: saved.path,
    completedOrdersCount: Number(driver.completedOrdersSinceLastSelfie || 0),
    capturedAt: now,
    expiresAt,
  });

  await Driver.updateOne(
    { _id: driver._id },
    {
      $set: {
        completedOrdersSinceLastSelfie: 0,
        selfieVerificationRequired: false,
        lastSelfieAt: now,
        lastSelfieUrl: saved.url,
      },
    },
  );

  emitToDriver(driver._id, 'driver:selfie:verified', {
    selfieVerificationRequired: false,
    completedOrdersSinceLastSelfie: 0,
    orderLimit: settings.orderLimit,
    lastSelfieAt: now,
    lastSelfieUrl: saved.url,
  });

  if (driver.isOnline) {
    notifyLateAvailableDriver(driver._id).catch((err) => {
      logger.warn(`[selfie] notifyLateAvailableDriver failed for ${driver._id}: ${err.message}`);
    });
  }

  return {
    id: log._id,
    imageUrl: log.imageUrl,
    capturedAt: log.capturedAt,
    expiresAt: log.expiresAt,
    selfieVerificationRequired: false,
    completedOrdersSinceLastSelfie: 0,
    orderLimit: settings.orderLimit,
  };
};

export const listDriverSelfiesForAdmin = async ({ page = 1, limit = 20, search = '', driverId = '' } = {}) => {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
  const skip = (safePage - 1) * safeLimit;

  const query = {};
  if (driverId) {
    query.driverId = driverId;
  }

  if (search && !driverId) {
    const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const matchingDrivers = await Driver.find({
      $or: [{ name: regex }, { phone: regex }, { vehicleNumber: regex }],
    })
      .select('_id')
      .lean();
    query.driverId = { $in: matchingDrivers.map((d) => d._id) };
  }

  const [items, total, settings] = await Promise.all([
    DriverSelfieLog.find(query)
      .sort({ capturedAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('driverId', 'name phone vehicleType vehicleNumber profile_picture profileImage completedOrdersSinceLastSelfie selfieVerificationRequired')
      .lean(),
    DriverSelfieLog.countDocuments(query),
    getDriverSelfieSettings(),
  ]);

  return {
    items: items.map((item) => ({
      id: String(item._id),
      driverId: item.driverId?._id ? String(item.driverId._id) : String(item.driverId || ''),
      driverName: item.driverId?.name || 'Driver',
      driverPhone: item.driverId?.phone || '',
      vehicleType: item.driverId?.vehicleType || '',
      vehicleNumber: item.driverId?.vehicleNumber || '',
      driverAvatar: item.driverId?.profileImage || item.driverId?.profile_picture || '',
      imageUrl: item.imageUrl,
      completedOrdersCount: Number(item.completedOrdersCount || 0),
      capturedAt: item.capturedAt,
      expiresAt: item.expiresAt,
    })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
    settings,
  };
};

/**
 * Delete expired selfie files from disk and their records from MongoDB (default 7 days).
 */
export const cleanupExpiredDriverSelfies = async () => {
  const now = new Date();
  const expired = await DriverSelfieLog.find({ expiresAt: { $lte: now } })
    .select('_id storageKey')
    .lean();

  if (!expired.length) {
    return { deletedCount: 0, filesDeleted: 0 };
  }

  let filesDeleted = 0;
  for (const entry of expired) {
    try {
      if (entry.storageKey) {
        const removed = await deleteStoredFile(entry.storageKey);
        if (removed) filesDeleted += 1;
      }
    } catch (err) {
      logger.warn(`[selfieCleanup] Failed to remove file ${entry.storageKey}: ${err.message}`);
    }
  }

  const res = await DriverSelfieLog.deleteMany({ _id: { $in: expired.map((e) => e._id) } });
  return {
    deletedCount: res.deletedCount || 0,
    filesDeleted,
  };
};
