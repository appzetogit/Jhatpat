import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import ms from 'ms';
import { env } from '../../../config/env.js';
import { TaxiRefreshToken } from '../models/TaxiRefreshToken.js';
import { ApiError } from '../common/utils/ApiError.js';

export const signAccessToken = ({ sub, role }) =>
  jwt.sign({ role }, env.jwtSecret, {
    subject: sub,
    expiresIn: env.jwtExpiresIn,
  });

export const verifyAccessToken = (token) => jwt.verify(token, env.jwtSecret);

export const signRefreshToken = ({ sub, role }) =>
  jwt.sign(
    { role, jti: crypto.randomBytes(16).toString('hex') },
    env.jwtRefreshSecret,
    {
      subject: sub,
      expiresIn: env.jwtRefreshExpiresIn || '30d',
    },
  );

export const verifyRefreshToken = (token) => jwt.verify(token, env.jwtRefreshSecret);

const getRefreshExpiryDate = () => {
  const ttlMs = ms(env.jwtRefreshExpiresIn || '30d');
  return new Date(Date.now() + (Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : 30 * 24 * 60 * 60 * 1000));
};

/**
 * Issue a paired short-lived access token and persistent 30-day refresh token
 * for Taxi users, drivers, and admins.
 */
export const issueTaxiTokens = async ({ sub, role }) => {
  const subjectId = String(sub);
  const normalizedRole = String(role || '').toLowerCase();
  const token = signAccessToken({ sub: subjectId, role: normalizedRole });
  const refreshToken = signRefreshToken({ sub: subjectId, role: normalizedRole });

  await TaxiRefreshToken.create({
    subjectId,
    role: normalizedRole,
    token: refreshToken,
    expiresAt: getRefreshExpiryDate(),
  });

  return { token, refreshToken };
};

/**
 * Validate and rotate a Taxi refresh token, returning a fresh access + refresh pair.
 */
export const rotateTaxiRefreshToken = async (refreshToken) => {
  const rawToken = String(refreshToken || '').trim();
  if (!rawToken) {
    throw new ApiError(400, 'Refresh token is required');
  }

  let payload;
  try {
    payload = verifyRefreshToken(rawToken);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const stored = await TaxiRefreshToken.findOne({ token: rawToken }).lean();
  if (!stored) {
    throw new ApiError(401, 'Refresh token revoked or not found');
  }

  const sub = String(payload?.sub || stored.subjectId);
  const role = String(payload?.role || stored.role).toLowerCase();

  // Verify account is still active before minting new tokens
  if (role === 'driver') {
    const { Driver } = await import('../driver/models/Driver.js');
    const driver = await Driver.findById(sub).select('status approve').lean();
    if (!driver || String(driver.status || '').toLowerCase() === 'blocked') {
      await TaxiRefreshToken.deleteOne({ _id: stored._id });
      throw new ApiError(401, 'Driver account is not active');
    }
  } else if (role === 'user') {
    const { User } = await import('../user/models/User.js');
    const user = await User.findById(sub).select('status active').lean();
    if (!user || user.active === false || String(user.status || '').toLowerCase() === 'blocked') {
      await TaxiRefreshToken.deleteOne({ _id: stored._id });
      throw new ApiError(401, 'User account is not active');
    }
  } else if (role === 'admin') {
    const { Admin } = await import('../admin/models/Admin.js');
    const admin = await Admin.findById(sub).select('active status').lean();
    if (!admin || admin.active === false || String(admin.status || '').toLowerCase() === 'inactive') {
      await TaxiRefreshToken.deleteOne({ _id: stored._id });
      throw new ApiError(401, 'Admin account is not active');
    }
  }

  const nextToken = signAccessToken({ sub, role });
  const nextRefreshToken = signRefreshToken({ sub, role });

  await TaxiRefreshToken.updateOne(
    { _id: stored._id },
    {
      $set: {
        token: nextRefreshToken,
        expiresAt: getRefreshExpiryDate(),
      },
    },
  );

  return { token: nextToken, refreshToken: nextRefreshToken, role, sub };
};
