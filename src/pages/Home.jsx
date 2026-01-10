import React, { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import L from "leaflet";
import { supabase } from "../supabaseClient";
import NavBar from "../components/layout/NavBar";
import AddStage from "../components/Stage/AddStage";
import { initializeMap, stopTracking, geolocateUser, enableMapSelection } from "../services/MapApi";
import { getDist, findConnectingHub, fetchMultiLegRoute } from "../services/RouteService";

const Home = () => {
  const [showAddStage, setShowAddStage] = useState(false);
  const [selectedLocations, setSelectedLocations] = useState([]);
  const [specificLocationOverride, setSpecificLocationOverride] = useState(null);
  const [storedStages, setStoredStages] = useState([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const mapRef = useRef(null);
  const routeLayerRef = useRef(null);
  const userLiveLayerRef = useRef(null);
  const isUserRoaming = useRef(false);
  const currentTarget = useRef(null);
  const hasManuallyClosed = useRef(false);

  const location = useLocation();

  /**
   * Main Navigation Logic:
   * Checks for hubs first, falls back to direct route, draws blue line.
   */
  const calculateSmartRoute = async (uLat, uLng, dest) => {
    if (!dest || !routeLayerRef.current) return;
    
    const directDist = getDist(uLat, uLng, dest.latitude, dest.longitude);
    let waypoints = [{ lat: uLat, lng: uLng }];

    // 1. HUB LOGIC: Only trigger if distance is significant
    if (directDist > 2000) {
      const hub = findConnectingHub(uLat, uLng, dest.latitude, dest.longitude, dest.name, storedStages);
      // Fallback: If hub returns NaN or null, it's ignored automatically
      if (hub && !isNaN(hub.latitude) && !isNaN(hub.longitude)) {
        waypoints.push({ lat: hub.latitude, lng: hub.longitude });
      }
    }
    
    waypoints.push({ lat: dest.latitude, lng: dest.longitude });

    const bestRoute = await fetchMultiLegRoute(waypoints);
    
    if (bestRoute) {
      routeLayerRef.current.clearLayers();
      const routeLine = L.geoJSON(bestRoute.geometry, {
        style: { color: "#2563eb", weight: 6, opacity: 0.8, lineCap: "round" }
      }).addTo(routeLayerRef.current);

      // Camera logic: Don't snap if user is exploring (roaming)
      if (!isUserRoaming.current && mapRef.current) {
        mapRef.current.fitBounds(routeLine.getBounds(), { padding: [50, 50] });
      }
    }
  };

  useEffect(() => {
    const map = initializeMap("map", [-1.286389, 36.817223], 13);
    mapRef.current = map;
    routeLayerRef.current = L.featureGroup().addTo(map);
    userLiveLayerRef.current = L.layerGroup().addTo(map);

    // Set roaming true when user touches the map
    map.on("dragstart zoomstart", () => { isUserRoaming.current = true; });

    enableMapSelection(map, (locs) => {
      setSelectedLocations(locs);
      if (!hasManuallyClosed.current && locs.length > 0) setShowAddStage(true);
    }, (spec) => {
      setSpecificLocationOverride(spec);
      setShowAddStage(true);
      hasManuallyClosed.current = false;
    });

    const fetchStages = async () => {
      const { data } = await supabase.from("stages").select("*");
      setStoredStages(data || []);
    };
    fetchStages();

    return () => { stopTracking(map); if (map) map.remove(); };
  }, [refreshTrigger]);

  useEffect(() => {
    if (location.state?.routeTo && mapRef.current && storedStages.length > 0) {
      const targetRequest = location.state.routeTo;
      window.history.replaceState({}, document.title);

      navigator.geolocation.getCurrentPosition(async (position) => {
        const uLat = position.coords.latitude;
        const uLng = position.coords.longitude;

        // Verify both Name and Coordinates
        const matches = storedStages.filter(s => 
          s.name?.toLowerCase().trim() === targetRequest.name?.toLowerCase().trim()
        );

        if (matches.length === 0) return;

        const finalDestination = matches.sort((a, b) => 
          getDist(uLat, uLng, a.latitude, a.longitude) - getDist(uLat, uLng, b.latitude, b.longitude)
        )[0];
        
        currentTarget.current = finalDestination;

        // Start LIVE Tracking loop
        geolocateUser(mapRef.current, (currentPos) => {
          userLiveLayerRef.current.clearLayers();
          L.circleMarker([currentPos.lat, currentPos.lng], {
            radius: 9, fillColor: "#3b82f6", color: "#fff", weight: 3, fillOpacity: 1
          }).addTo(userLiveLayerRef.current).bindPopup("Walking...");

          // Auto-Reroute: Updates blue line based on current position
          calculateSmartRoute(currentPos.lat, currentPos.lng, finalDestination);
        });

        L.marker([finalDestination.latitude, finalDestination.longitude])
          .addTo(routeLayerRef.current)
          .bindPopup(`<b>Destination: ${finalDestination.name}</b>`)
          .openPopup();
      });
    }
  }, [location.state, storedStages]);

  const handleManualGeolocate = () => {
    if (!mapRef.current) return;
    isUserRoaming.current = false; // Snap back to user
    geolocateUser(mapRef.current, () => { }, (errMsg) => alert(errMsg));
  };

  return (
    <section className="relative w-full h-screen overflow-hidden flex flex-col font-sans">
      <div id="map" className="absolute top-0 left-0 w-full h-full z-0" />
      <div className="absolute top-2 left-8 right-8 z-50 mt-[2px] mx-[4px]"><NavBar /></div>
      
      {showAddStage && (
        <div className="absolute top-[100px] right-4 z-[2000] w-[350px] max-h-[80vh] overflow-y-auto bg-white rounded-xl shadow-2xl">
          <AddStage 
            onAddStage={() => setRefreshTrigger(p => p + 1)} 
            selectedLocation={specificLocationOverride || (selectedLocations.length > 0 ? selectedLocations[selectedLocations.length - 1] : null)} 
            onClearLocation={() => {
              if (mapRef.current?.selectionLayer) mapRef.current.selectionLayer.clearLayers();
              setSelectedLocations([]);
              setSpecificLocationOverride(null);
            }} 
          />
        </div>
      )}

      <div className="absolute bottom-6 left-6 z-[2000] flex flex-col gap-4">
        {/* Toggle Sidebar Button */}
        <div onClick={() => { if (showAddStage) hasManuallyClosed.current = true; setShowAddStage(!showAddStage); }} className={`w-12 h-12 rounded-full shadow-lg flex items-center justify-center cursor-pointer border-2 bg-white ${showAddStage ? "border-amber-500 text-amber-500" : "border-gray-200"}`}>
          {showAddStage ? "✕" : <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="18" height="18" x="3" y="3" rx="2" /><path d="M8 12h8" /><path d="M12 8v8" /></svg>}
        </div>
        {/* Snap to GPS Button */}
        <div onClick={handleManualGeolocate} className="w-12 h-12 rounded-full shadow-lg flex items-center justify-center cursor-pointer border-2 border-gray-200 bg-white hover:text-amber-500">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="2" x2="5" y1="12" y2="12" /><line x1="19" x2="22" y1="12" y2="12" /><line x1="12" x2="12" y1="2" y2="5" /><line x1="12" x2="12" y1="19" y2="22" /><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="3" /></svg>
        </div>
      </div>
    </section>
  );
};

export default Home;