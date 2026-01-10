import L from "leaflet";

/**
 * Calculates Haversine distance in meters.
 * Formal Formula: $d = 2R \cdot \arcsin(\sqrt{\sin^2(\frac{\Delta\phi}{2}) + \cos\phi_1 \cdot \cos\phi_2 \cdot \sin^2(\frac{\Delta\lambda}{2})})$
 */
export const getDist = (lat1, lon1, lat2, lon2) => {
  const R = 6371e3; // Earth radius in meters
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
 * Analyzes the database to find connecting nodes for long-distance routes.
 */
export const findConnectingHub = (uLat, uLng, dLat, dLng, dName, allStages) => {
  const totalDist = getDist(uLat, uLng, dLat, dLng);

  // 1. FILTER: Find stages physically located between User and Destination
  const logicalLeads = allStages.filter((s) => {
    const distToDest = getDist(s.latitude, s.longitude, dLat, dLng);
    const distToUser = getDist(s.latitude, s.longitude, uLat, uLng);
    
    // Safety check: Don't pick the destination itself or stages further than the target
    const isNotDestination = Math.abs(s.latitude - dLat) > 0.0001;

    // Logic: The connecting stage must move the user closer to the final target
    return isNotDestination && distToDest < totalDist && distToUser < totalDist;
  });

  if (logicalLeads.length === 0) return null;

  // 2. SEARCH ALGORITHM: Match destination keywords in database stages
  return logicalLeads.sort((a, b) => {
    // Priority 1: Semantic matching (Does the stage metadata mention the destination?)
    const aMatch = (a.info?.toLowerCase().includes(dName?.toLowerCase()) || 
                    a.name?.toLowerCase().includes(dName?.toLowerCase())) ? 0 : 1;
    const bMatch = (b.info?.toLowerCase().includes(dName?.toLowerCase()) || 
                    b.name?.toLowerCase().includes(dName?.toLowerCase())) ? 0 : 1;
    
    if (aMatch !== bMatch) return aMatch - bMatch;

    // Priority 2: Geographic Mid-point optimization
    const midLat = (uLat + dLat) / 2;
    const midLng = (uLng + dLng) / 2;
    const distA = getDist(midLat, midLng, a.latitude, a.longitude);
    const distB = getDist(midLat, midLng, b.latitude, b.longitude);
    return distA - distB;
  })[0];
};

/**
 * Fetches optimized blue line route from FOSSGIS.
 * Prioritizes high-capacity/high-speed infrastructure (Distance / Duration).
 */
export const fetchMultiLegRoute = async (waypoints) => {
  if (waypoints.length < 2) return null;

  const coordsStr = waypoints.map((w) => `${w.lng},${w.lat}`).join(";");
  
  // Use FOSSGIS OSRM server to bypass standard API rate limits and CORS issues
  const url = `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordsStr}?overview=full&geometries=geojson&alternatives=true`;

  try {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error("Network latency or CORS block on Routing Server");
    const data = await resp.json();

    if (!data.routes || data.routes.length === 0) return null;

    // Sort by "Efficiency Ratio": Prioritizes routes with the highest average speed
    // $Speed = \frac{Distance}{Time}$
    return data.routes.sort(
      (a, b) => {
        const speedA = a.duration > 0 ? a.distance / a.duration : 0;
        const speedB = b.duration > 0 ? b.distance / b.duration : 0;
        return speedB - speedA; 
      }
    )[0];
  } catch (error) {
    console.error("Advanced Routing Failure:", error);
    return null;
  }
};