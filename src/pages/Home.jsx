import React, { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import L from "leaflet";
import { supabase } from "../supabaseClient";
import NavBar from "../components/layout/NavBar";
import AddStage from "../components/Stage/AddStage";
import {
  initializeMap,
  stopTracking,
  geolocateUser,
  enableMapSelection,
} from "../services/MapApi";
import {
  getDist,
  findConnectingHub,
  fetchMultiLegRoute,
} from "../services/RouteService";

const Home = () => {
  const [showAddStage, setShowAddStage] = useState(false);
  const [selectedLocations, setSelectedLocations] = useState([]);
  const [specificLocationOverride, setSpecificLocationOverride] = useState(null);
  const [storedStages, setStoredStages] = useState([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  
  // State to track if routing is in progress
  const [isRouting, setIsRouting] = useState(false);

  const mapRef = useRef(null);
  const routeLayerRef = useRef(null);
  const userLiveLayerRef = useRef(null);
  const isUserRoaming = useRef(false); 
  const currentTarget = useRef(null);
  const hasManuallyClosed = useRef(false);
  
  const orangeMarkerRef = useRef(null);

  const location = useLocation();

  /**
   * Smart Multi-Leg Routing
   * FIXED: Added map readiness check to prevent "getPane is undefined" error.
   */
  const calculateSmartRoute = async (uLat, uLng, dest, silent = false) => {
    // CRITICAL: Ensure map and layers exist before adding markers
    if (!mapRef.current || !routeLayerRef.current) return;

    if (!silent) setIsRouting(true);

    try {
      const directDist = getDist(uLat, uLng, dest.latitude, dest.longitude);
      let waypoints = [{ lat: uLat, lng: uLng }];
      let leadHub = null;

      if (directDist > 2000) {
        const hub = findConnectingHub(uLat, uLng, dest.latitude, dest.longitude, dest.name, storedStages);
        if (hub && !isNaN(hub.latitude) && !isNaN(hub.longitude)) {
          leadHub = hub;
          waypoints.push({ lat: hub.latitude, lng: hub.longitude });
        }
      }

      waypoints.push({ lat: dest.latitude, lng: dest.longitude });
      const bestRoute = await fetchMultiLegRoute(waypoints);

      if (bestRoute) {
        routeLayerRef.current.clearLayers();

        // Stable Orange Dot Logic
        if (leadHub) {
          if (orangeMarkerRef.current) {
            const oldMarker = orangeMarkerRef.current;
            setTimeout(() => {
              if (mapRef.current && oldMarker) mapRef.current.removeLayer(oldMarker);
            }, 3000);
          }

          const newOrangeMarker = L.marker([leadHub.latitude, leadHub.longitude], {
            icon: L.divIcon({
              className: 'stable-clickable-hub',
              html: `<div style="background-color:#f59e0b; width:16px; height:16px; border-radius:50%; border:2px solid white; box-shadow: 0 0 10px rgba(0,0,0,0.5); cursor: pointer;"></div>`,
              iconSize: [16, 16],
              iconAnchor: [8, 8]
            })
          })
          .addTo(mapRef.current) 
          .bindPopup(`<b>Stage: ${leadHub.name}</b><br/>Lead to: ${dest.name}`);
          
          orangeMarkerRef.current = newOrangeMarker;
        }

        // Destination Marker
        L.marker([dest.latitude, dest.longitude])
          .addTo(routeLayerRef.current)
          .bindPopup(`<b>Final Destination: ${dest.name}</b>`);

        // Blue Route Line
        const routeLine = L.geoJSON(bestRoute.geometry, {
          style: { color: "#2563eb", weight: 6, opacity: 0.8, lineCap: "round" },
        }).addTo(routeLayerRef.current);

        if (!isUserRoaming.current && mapRef.current) {
          mapRef.current.fitBounds(routeLine.getBounds(), { padding: [50, 50] });
        }
      }
    } catch (error) {
      console.error("Operational Error in Routing:", error);
    } finally {
      setIsRouting(false); // Stop animation only when everything is rendered
    }
  };

  useEffect(() => {
    // Initialize map with a specific referrer policy to fix ORB errors
    const map = initializeMap("map", [-1.286389, 36.817223], 13);
    mapRef.current = map;
    routeLayerRef.current = L.featureGroup().addTo(map);
    userLiveLayerRef.current = L.layerGroup().addTo(map);

    map.on("movestart zoomstart dragstart", () => { isUserRoaming.current = true; });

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
    // Only run if map is fully ready
    if (location.state?.routeTo && mapRef.current && storedStages.length > 0) {
      const targetRequest = location.state.routeTo;
      window.history.replaceState({}, document.title);

      navigator.geolocation.getCurrentPosition(async (position) => {
        const uLat = position.coords.latitude;
        const uLng = position.coords.longitude;

        const matches = storedStages.filter(s => 
          s.name?.toLowerCase().trim() === targetRequest.name?.toLowerCase().trim()
        );

        if (matches.length === 0) return;

        const finalDestination = matches.sort((a, b) => 
          getDist(uLat, uLng, a.latitude, a.longitude) - getDist(uLat, uLng, b.latitude, b.longitude)
        )[0];

        currentTarget.current = finalDestination;

        geolocateUser(mapRef.current, (currentPos) => {
          if (!userLiveLayerRef.current) return;
          userLiveLayerRef.current.clearLayers();
          L.circleMarker([currentPos.lat, currentPos.lng], {
            radius: 9, fillColor: "#3b82f6", color: "#fff", weight: 3, fillOpacity: 1,
          }).addTo(userLiveLayerRef.current);

          calculateSmartRoute(currentPos.lat, currentPos.lng, finalDestination, true);
        });
      });
    }
  }, [location.state, storedStages]);

  const handleManualGeolocate = () => {
    if (!mapRef.current) return;
    isUserRoaming.current = false; 
    geolocateUser(mapRef.current, (pos) => {
        mapRef.current.setView([pos.lat, pos.lng], 16);
    }, (errMsg) => alert(errMsg));
  };

  return (
    <section className="relative w-full h-screen overflow-hidden flex flex-col font-sans">
      
      {/* LOADING OVERLAY - Strictly controlled by isRouting state */}
      {isRouting && (
        <div className="absolute inset-0 z-[4000] flex flex-col items-center justify-center bg-white/80 backdrop-blur-md transition-all">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin shadow-lg"></div>
          <p className="mt-4 text-blue-900 font-bold tracking-wider">Loading transit data...</p>
        </div>
      )}

      <div id="map" className="absolute top-0 left-0 w-full h-full z-0" />
      <div className="absolute top-2 left-8 right-8 z-50 mt-[2px] mx-[4px]"><NavBar /></div>

      {showAddStage && (
        <div className="absolute top-[80px] md:top-[100px] left-4 right-4 md:left-auto md:right-4 z-[2000] md:w-[350px] max-h-[70vh] md:max-h-[80vh] overflow-y-auto bg-white rounded-xl shadow-2xl">
          <AddStage
            onAddStage={() => setRefreshTrigger((p) => p + 1)}
            selectedLocation={specificLocationOverride || (selectedLocations.length > 0 ? selectedLocations[selectedLocations.length - 1] : null)}
            onClearLocation={() => {
              if (mapRef.current?.selectionLayer) mapRef.current.selectionLayer.clearLayers();
              setSelectedLocations([]);
              setSpecificLocationOverride(null);
            }}
          />
        </div>
      )}

      <div className="absolute bottom-4 left-4 md:bottom-10 md:left-6 z-[2000] flex flex-col gap-4" style={{ marginBottom: "100px" }}>
        <div onClick={() => { if (showAddStage) hasManuallyClosed.current = true; setShowAddStage(!showAddStage); }} className={`w-12 h-12 rounded-full shadow-lg flex items-center justify-center cursor-pointer border-2 bg-white transition-all active:scale-90 ${showAddStage ? "border-amber-500 text-amber-500" : "border-gray-200"}`}>
          {showAddStage ? "✕" : <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M8 12h8"></path><path d="M12 8v8"></path></svg>}
        </div>
        <div onClick={handleManualGeolocate} className="w-12 h-12 rounded-full shadow-lg flex items-center justify-center cursor-pointer border-2 border-gray-200 bg-white hover:text-amber-500 transition-all active:scale-90">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="2" x2="5" y1="12" y2="12"></line><line x1="19" x2="22" y1="12" y2="12"></line><line x1="12" x2="12" y1="2" y2="5"></line><line x1="12" x2="12" y1="19" y2="22"></line><circle cx="12" cy="12" r="7"></circle><circle cx="12" cy="12" r="3"></circle></svg>
        </div>
      </div>
    </section>
  );
};

export default Home;
//audit test