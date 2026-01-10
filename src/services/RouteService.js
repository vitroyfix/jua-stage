import L from "leaflet";

/**
 * Calculates Haversine distance in meters.
 */
export const getDist = (lat1, lon1, lat2, lon2) => {
  const R = 6371e3;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

/**
 * Advanced Hub Logic: Finds stages that logically lead toward the destination.
 * It checks geographic proximity and matches destination names in the info field.
 */
export const findConnectingHub = (uLat, uLng, dLat, dLng, dName, allStages) => {
  const totalDist = getDist(uLat, uLng, dLat, dLng);

  // Filter for stages that are "Between" user and target (closer to target than user is)
  const logicalLeads = allStages.filter((s) => {
    const distToDest = getDist(s.latitude, s.longitude, dLat, dLng);
    const distToUser = getDist(s.latitude, s.longitude, uLat, uLng);
    
    // Safety check: Don't pick the destination itself
    const isNotDestination = Math.abs(s.latitude - dLat) > 0.0001;

    // Logic: Stage must be closer to the goal than the user is currently
    return isNotDestination && distToDest < totalDist && distToUser < totalDist;
  });

  if (logicalLeads.length === 0) return null;

  // Sort candidates by likelihood of leading to the destination
  return logicalLeads.sort((a, b) => {
    // Priority 1: Check if the stage info mentions the destination name
    const aLeads = a.info?.toLowerCase().includes(dName?.toLowerCase()) ? 0 : 1;
    const bLeads = b.info?.toLowerCase().includes(dName?.toLowerCase()) ? 0 : 1;
    
    if (aLeads !== bLeads) return aLeads - bLeads;

    // Priority 2: Use the standard mid-point proximity if no specific name match
    const midLat = (uLat + dLat) / 2;
    const midLng = (uLng + dLng) / 2;
    const distA = getDist(midLat, midLng, a.latitude, a.longitude);
    const distB = getDist(midLat, midLng, b.latitude, b.longitude);
    return distA - distB;
  })[0];
};

/**
 * Fetches optimized blue line route from FOSSGIS.
 * Prioritizes Main Roads (Distance / Duration).
 */
export const fetchMultiLegRoute = async (waypoints) => {
  if (waypoints.length < 2) return null;

  const coordsStr = waypoints.map((w) => `${w.lng},${w.lat}`).join(";");
  const url = `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordsStr}?overview=full&geometries=geojson&alternatives=true`;

  try {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error("CORS or Network error on Routing Server");
    const data = await resp.json();

    if (!data.routes || data.routes.length === 0) return null;

    // Sort by "Transit Efficiency" (Higher speed paths first)
    return data.routes.sort(
      (a, b) => {
        const speedA = a.duration > 0 ? a.distance / a.duration : 0;
        const speedB = b.duration > 0 ? b.distance / b.duration : 0;
        return speedB - speedA;
      }
    )[0];
  } catch (error) {
    console.error("Routing Logic Failed:", error);
    return null;
  }
};