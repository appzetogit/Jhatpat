/*
 * Google's legacy Maps services (AutocompleteService, PlacesService,
 * DirectionsService) are not enabled for our Google project: every call answers
 * REQUEST_DENIED, so place search found nothing and routes fell back to a
 * straight line. The current services (Places API New, Routes API) are enabled
 * and answer.
 *
 * These three classes keep the call shape the booking screens already use
 * (callback(result, status)), but run on the current services, so the screens
 * change by one constructor each.
 */

import { remainingRoute } from './routeReuse';

// Predictions by place id: fetching details from the prediction keeps the
// autocomplete session, so Google bills the search as one session.
const predictionById = new Map();
// Last route per destination, and calls in progress (two screens often ask at once).
const routeCache = new Map();
const routeInFlight = new Map();

const toLiteral = (point) => {
  if (!point || typeof point === 'string') return null;
  const lat = Number(typeof point.lat === 'function' ? point.lat() : point.lat);
  const lng = Number(typeof point.lng === 'function' ? point.lng() : point.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
};

const hasMaps = () => typeof window !== 'undefined' && Boolean(window.google?.maps?.importLibrary);

export const newMapsAvailable = hasMaps;

const toStatus = (err) => {
  const message = String(err?.message || err || '').toUpperCase();
  if (message.includes('ZERO_RESULTS') || message.includes('NOT_FOUND')) return 'ZERO_RESULTS';
  if (message.includes('PERMISSION') || message.includes('DENIED') || message.includes('NOT AUTHORIZED')) return 'REQUEST_DENIED';
  return 'UNKNOWN_ERROR';
};

/** Drop-in for google.maps.places.AutocompleteService#getPlacePredictions. */
export class AutocompleteAdapter {
  getPlacePredictions(request = {}, callback) {
    (async () => {
      const { AutocompleteSuggestion } = await window.google.maps.importLibrary('places');
      const params = { input: String(request.input || '') };
      if (request.sessionToken) params.sessionToken = request.sessionToken;
      const country = request.componentRestrictions?.country;
      if (country) params.includedRegionCodes = [].concat(country).map((c) => String(c).toLowerCase());
      const bias = request.locationBias || request.bounds;
      if (bias) params.locationBias = bias;
      if (request.origin) params.origin = request.origin;
      const { suggestions = [] } = await AutocompleteSuggestion.fetchAutocompleteSuggestions(params);
      return suggestions
        .map((s) => s.placePrediction)
        .filter(Boolean)
        .map((p) => {
          if (predictionById.size > 200) predictionById.clear();
          predictionById.set(p.placeId, p);
          return p;
        })
        .map((p) => ({
          place_id: p.placeId,
          description: p.text?.text || '',
          structured_formatting: {
            main_text: p.mainText?.text || p.text?.text || '',
            secondary_text: p.secondaryText?.text || '',
          },
          distance_meters: p.distanceMeters ?? null,
          types: p.types || [],
        }));
    })()
      .then((predictions) => callback?.(predictions, predictions.length ? 'OK' : 'ZERO_RESULTS'))
      .catch((err) => {
        console.error('[Places autocomplete]', err?.message || err);
        callback?.([], toStatus(err));
      });
  }
}

/** Drop-in for google.maps.places.PlacesService#getDetails (name, address, location). */
export class PlacesAdapter {
  getDetails(request = {}, callback) {
    (async () => {
      const { Place } = await window.google.maps.importLibrary('places');
      const prediction = predictionById.get(request.placeId);
      const place = prediction ? prediction.toPlace() : new Place({ id: request.placeId });
      // Address and location only: asking for the name moves the call to a dearer price tier.
      await place.fetchFields({ fields: ['formattedAddress', 'location'] });
      predictionById.delete(request.placeId);
      const location = place.location;
      return {
        name: prediction?.mainText?.text || '',
        formatted_address: place.formattedAddress || '',
        geometry: location ? { location: { lat: () => location.lat(), lng: () => location.lng() } } : null,
      };
    })()
      .then((place) => callback?.(place, place.geometry ? 'OK' : 'ZERO_RESULTS'))
      .catch((err) => {
        console.error('[Places details]', err?.message || err);
        callback?.(null, toStatus(err));
      });
  }
}

/*
 * Drop-in for google.maps.DirectionsService#route, answered by the Routes API.
 * Returns one leg that covers the whole trip (pickup, stops, drop) -- the old
 * code read only the first leg, which dropped everything after a stop.
 */
const asLegacyRoute = ({ path, distanceMeters, durationMillis }) => ({
  routes: [{
    // The callers read points as LatLng objects, with lat() and lng() methods.
    overview_path: path.map((point) => ({ lat: () => point.lat, lng: () => point.lng })),
    legs: [{
      distance: { value: distanceMeters },
      duration: { value: Math.round(durationMillis / 1000) },
    }],
  }],
});

const fetchRoute = async (params) => {
  const { Route } = await window.google.maps.importLibrary('routes');
  const result = await Route.computeRoutes(params);
  const route = result?.routes?.[0];
  if (!route) throw new Error('ZERO_RESULTS');
  return {
    at: Date.now(),
    path: (route.path || []).map(toLiteral).filter(Boolean),
    distanceMeters: Number(route.distanceMeters || 0),
    durationMillis: Number(route.durationMillis || 0),
  };
};

export class DirectionsAdapter {
  route(request = {}, callback) {
    (async () => {
      const stops = (request.waypoints || [])
        .map((w) => (typeof w === 'string' ? w : w?.location))
        .filter(Boolean);
      const mode = String(request.travelMode || 'DRIVING').toUpperCase();
      const origin = toLiteral(request.origin);
      const tripKey = JSON.stringify([toLiteral(request.destination) || request.destination, stops, mode]);

      // Stops can lie behind the driver, so only direct routes are trimmed and reused.
      const cached = routeCache.get(tripKey);
      if (cached && origin) {
        if (!stops.length) {
          const rest = remainingRoute(cached, origin);
          if (rest) return rest;
        }
      }

      const callKey = JSON.stringify([origin || request.origin, tripKey]);
      let pending = routeInFlight.get(callKey);
      if (!pending) {
        pending = fetchRoute({
          origin: request.origin,
          destination: request.destination,
          intermediates: stops.length ? stops : undefined,
          travelMode: mode,
          fields: ['path', 'distanceMeters', 'durationMillis'],
        }).finally(() => routeInFlight.delete(callKey));
        routeInFlight.set(callKey, pending);
      }
      const fresh = await pending;
      if (routeCache.size > 50) routeCache.clear();
      routeCache.set(tripKey, fresh);
      return fresh;
    })()
      .then((route) => callback?.(asLegacyRoute(route), 'OK'))
      .catch((err) => {
        console.error('[Routes]', err?.message || err);
        callback?.(null, toStatus(err));
      });
  }
}
