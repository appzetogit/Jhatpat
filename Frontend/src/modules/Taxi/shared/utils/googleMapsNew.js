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
      const place = new Place({ id: request.placeId });
      await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] });
      const location = place.location;
      return {
        name: place.displayName || '',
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
export class DirectionsAdapter {
  route(request = {}, callback) {
    (async () => {
      const { Route } = await window.google.maps.importLibrary('routes');
      const stops = (request.waypoints || [])
        .map((w) => (typeof w === 'string' ? w : w?.location))
        .filter(Boolean);
      const mode = String(request.travelMode || 'DRIVING').toUpperCase();
      const result = await Route.computeRoutes({
        origin: request.origin,
        destination: request.destination,
        intermediates: stops.length ? stops : undefined,
        travelMode: mode,
        fields: ['path', 'distanceMeters', 'durationMillis'],
      });
      const route = result?.routes?.[0];
      if (!route) throw new Error('ZERO_RESULTS');
      return {
        routes: [{
          // The callers read points as LatLng objects, with lat() and lng() methods.
          overview_path: (route.path || []).map((point) => (
            typeof point.lat === 'function' ? point : { lat: () => Number(point.lat), lng: () => Number(point.lng) }
          )),
          legs: [{
            distance: { value: Number(route.distanceMeters || 0) },
            duration: { value: Math.round(Number(route.durationMillis || 0) / 1000) },
          }],
        }],
      };
    })()
      .then((result) => callback?.(result, 'OK'))
      .catch((err) => {
        console.error('[Routes]', err?.message || err);
        callback?.(null, toStatus(err));
      });
  }
}
