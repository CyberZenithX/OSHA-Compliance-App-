/**
 * California service-area geometry check. Split out of lib/fortyguard.ts so
 * it can be imported from client components (e.g. MapPicker, to reject a
 * dropped pin before the worksite is ever saved) without pulling in
 * fortyguard.ts's server-only pieces (its apiKey() reads a non-NEXT_PUBLIC_
 * env var, which has no business anywhere near a client bundle).
 *
 * lib/fortyguard.ts re-exports isWithinServiceArea from here so its existing
 * callers (fetchCurrentConditions, lib/fortyguard.test.ts) need no changes.
 */

// @ts-expect-error Node's built-in type-stripping test runner requires the explicit .ts extension.
import { CALIFORNIA_RINGS } from "./california-boundary.ts";

// Cheap pre-check, evaluated before the ring test below. Values are the exact
// min/max lat/lon spanned by CALIFORNIA_RINGS (lib/california-boundary.ts) —
// not hand-typed, so it can never be looser than the polygon it guards. Its
// only job is to reject obviously-distant coordinates without walking all
// ~600 ring vertices.
const CA_BBOX = { minLat: 32.534156, maxLat: 42.009518, minLon: -124.409591, maxLon: -114.134427 };

/**
 * Even-odd ray casting against one closed ring. `ring` points are `[lon, lat]`
 * (GeoJSON order, matching CALIFORNIA_RINGS); `lon`/`lat` args are plain
 * numbers in that same order, which is the reverse of this function's own
 * (lat, lon) caller-facing convention below — do not swap accidentally.
 *
 * A point that lands exactly on a boundary edge may resolve either way; that
 * ambiguity is accepted here because this is a service-area gate, not a
 * survey boundary. No border tolerance/buffer is applied — containment is
 * exact. A buffer's only legitimate purpose would be absorbing coastal GPS
 * drift, and a uniform buffer would also re-admit a strip of Arizona across
 * the Colorado River, undoing the reason this polygon replaced the old
 * rectangular check.
 */
function pointInRing(lon: number, lat: number, ring: readonly (readonly [number, number])[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const crossesLatitude = yi > lat !== yj > lat;
    if (crossesLatitude && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function isWithinServiceArea(lat: number, lon: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return false;
  if (lat < CA_BBOX.minLat || lat > CA_BBOX.maxLat || lon < CA_BBOX.minLon || lon > CA_BBOX.maxLon) {
    return false;
  }
  // Twelve rings (mainland + eleven offshore islands, Channel Islands
  // included), none with interior holes — any containing ring is sufficient.
  return CALIFORNIA_RINGS.some((ring) => pointInRing(lon, lat, ring));
}
