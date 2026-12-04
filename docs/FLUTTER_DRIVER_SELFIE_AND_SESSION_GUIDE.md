# Flutter Integration Guide: Persistent Sessions, Driver Online Heartbeat & Selfie Verification

This guide documents the backend APIs, Socket.IO events, and client-side flows for:
1. **Persistent Login Sessions (Auto-Logout Fix)**
2. **Reliable Driver Online Status & Request Delivery (No Offline/Online Toggle Needed)**
3. **Driver Live Selfie Verification After Every N Completed Rides/Parcels**

---

## 1. Persistent Sessions & Token Refresh (Fixes Auto-Logout)

Access tokens expire after **15 minutes** (`JWT_ACCESS_EXPIRES=15m`). All Taxi login, OTP verification, and onboarding completion endpoints now return a **30-day rotating `refreshToken`** alongside `token`.

### Login / OTP Response Fields
Endpoints:
- `POST /api/v1/taxi/drivers/login`
- `POST /api/v1/taxi/drivers/register`
- `POST /api/v1/taxi/drivers/auth/verify-otp`
- `POST /api/v1/taxi/drivers/onboarding/complete`
- `POST /api/v1/taxi/users/auth/verify-otp` / `POST /api/v1/taxi/users/register`

Response `data`:
```json
{
  "token": "<15m JWT access token>",
  "refreshToken": "<30d JWT refresh token>",
  "driver": { ... }
}
```

### Refresh Token Endpoint
- **URL:** `POST /api/v1/taxi/auth/refresh-token`
- **Auth:** Public (no Bearer token required)
- **Body:**
  ```json
  {
    "refreshToken": "<stored_refresh_token>"
  }
  ```
- **Success Response (`200`):**
  ```json
  {
    "success": true,
    "data": {
      "token": "<new_access_token>",
      "refreshToken": "<new_rotated_refresh_token>",
      "role": "driver",
      "sub": "<driver_id>"
    }
  }
  ```

### Flutter Dio / HTTP Interceptor Rules
1. Store both `token` and `refreshToken` in secure storage (`flutter_secure_storage`).
2. **Never** clear the session or navigate to Login just because the local access token is expired.
3. On any `401` response with `"expired"` in `message`:
   - Lock concurrent requests (single in-flight refresh).
   - Call `POST /api/v1/taxi/auth/refresh-token` with the stored `refreshToken`.
   - Save the **new** `token` and **new** `refreshToken` (token rotation).
   - Retry the original request with the new `Authorization: Bearer <token>`.
   - Retry transient network/`502` errors (e.g., 2s, 4s, 8s) during server restarts. **Only log the user out if the refresh endpoint explicitly returns `400`, `401`, or `403`.**
4. Before reconnecting Socket.IO, if the access token is expired, refresh it first and pass the fresh token in `auth: { token }`.

---

## 2. Reliable Driver Online Heartbeat (Fixes Missing Ride/Parcel Requests)

The backend filters out drivers whose `locationUpdatedAt` is older than **8 minutes** (and the stale sweeper marks drivers offline after **10 minutes** without a ping).

### What Changed on Backend
- `PATCH /api/v1/taxi/drivers/online` now stamps `locationUpdatedAt` immediately.
- Active trip location updates (`ride:driver-location:update`) and trip completion also refresh `Driver.locationUpdatedAt` so drivers are never stale after long trips.
- New lightweight keepalive socket event: `driver:heartbeat`.
- When the stale sweeper takes an inactive driver offline, it emits `driver:status:changed` with `{ "isOnline": false, "reason": "stale_location" }`.

### Flutter Driver Requirements
1. **Emit `locationUpdate` every 10–15 seconds** while `isOnline == true` on the home/map screen:
   ```dart
   socket.emit('locationUpdate', {
     'coordinates': [longitude, latitude], // [lng, lat]
   });
   ```
2. **Emit `driver:heartbeat` every 30 seconds globally** (even when the driver is on Wallet, Profile, Incentives, or backgrounded, OR when GPS times out indoors):
   ```dart
   socket.emit('driver:heartbeat', {
     if (lastKnownCoords != null) 'coordinates': [lastKnownLng, lastKnownLat],
   });
   ```
3. **On Socket `connect` / `reconnect`**: immediately emit `locationUpdate` (with last known coords) or `driver:heartbeat`.
4. **Sync `isOnline` from server**:
   - Listen to `driver:status:changed` socket event (`{ isOnline: bool, reason: string }`).
   - Whenever `GET /api/v1/taxi/drivers/me` is polled, update local `isOnline = driver.isOnline` so the UI never shows "Online" when the server has marked the driver offline.

---

## 3. Driver Live Selfie Verification Flow (Every N Completed Orders)

After completing **N** Taxi rides or parcel deliveries (default `3`, configurable from Admin Panel), the driver **must upload a live selfie** before receiving any new ride or parcel requests. Uploaded photos are stored on the server for **7 days** and automatically deleted from both disk and MongoDB.

### A. Fields Returned in `GET /api/v1/taxi/drivers/me`
```json
{
  "selfieVerificationRequired": true,
  "completedOrdersSinceLastSelfie": 3,
  "selfieOrderLimit": 3,
  "lastSelfieAt": "2026-12-04T10:30:00.000Z",
  "lastSelfieUrl": "/uploads/taxi-selfies/1733308200-abc123.webp",
  "selfieStatus": {
    "enabled": true,
    "orderLimit": 3,
    "retentionDays": 7,
    "completedOrdersSinceLastSelfie": 3,
    "ordersRemainingBeforeSelfie": 0,
    "selfieVerificationRequired": true,
    "lastSelfieAt": "2026-12-04T10:30:00.000Z",
    "lastSelfieUrl": "/uploads/taxi-selfies/1733308200-abc123.webp"
  }
}
```

### B. Dedicated Status Endpoint
- **URL:** `GET /api/v1/taxi/drivers/selfie-verification/status`
- **Auth:** `Authorization: Bearer <driver_token>`
- **Response:** Same `selfieStatus` object above.

### C. Upload Live Selfie Endpoint
- **URL:** `POST /api/v1/taxi/drivers/selfie-verification`
- **Auth:** `Authorization: Bearer <driver_token>`
- **Content-Type:** `multipart/form-data`
- **Field name:** `selfie` (JPEG / PNG / WebP image file captured from front camera)
- **Success Response (`200`):**
  ```json
  {
    "success": true,
    "message": "Selfie verified successfully. You can now receive new ride and parcel requests.",
    "data": {
      "id": "...",
      "imageUrl": "/uploads/taxi-selfies/...",
      "capturedAt": "2026-12-04T11:25:00.000Z",
      "expiresAt": "2026-12-11T11:25:00.000Z",
      "selfieVerificationRequired": false,
      "completedOrdersSinceLastSelfie": 0,
      "orderLimit": 3
    }
  }
  ```

### D. Socket Events for Selfie Verification
1. **`driver:selfie:required`** (emitted right after the Nth ride/parcel completes):
   ```json
   {
     "selfieVerificationRequired": true,
     "completedOrdersSinceLastSelfie": 3,
     "orderLimit": 3
   }
   ```
   - **Flutter action:** Show a prominent Selfie Verification modal/screen prompting the driver to take a front-camera selfie (`ImagePicker(source: ImageSource.camera, preferredCameraDevice: CameraDevice.front)`).
   - While `selfieVerificationRequired == true`, the backend dispatch (`matchingService`) automatically excludes the driver from all ride and parcel requests.
2. **`driver:selfie:verified`** (emitted after successful selfie upload):
   ```json
   {
     "selfieVerificationRequired": false,
     "completedOrdersSinceLastSelfie": 0,
     "orderLimit": 3,
     "lastSelfieAt": "...",
     "lastSelfieUrl": "..."
   }
   ```
   - **Flutter action:** Dismiss the selfie modal and show a confirmation toast/banner that new ride & parcel requests have resumed.
