import React, { useEffect, useRef, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom"; // 1. Import useNavigate
import L from "leaflet";
import { supabase } from "../supabaseClient";
import {
  initializeMap,
  geolocateUser,
  enableMapSelection,
  stopTracking,
} from "../services/MapApi";
import "../styles/Home.css";
import NavBar from "../components/layout/NavBar";
import AddStage from "../components/Stage/AddStage";
import Footer from "../components/layout/Footer";

const Home = () => {
  const [showAddStage, setShowAddStage] = useState(false);
  const [selectedLocations, setSelectedLocations] = useState([]);
  const [specificLocationOverride, setSpecificLocationOverride] =
    useState(null);

  const [storedStages, setStoredStages] = useState([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const mapRef = useRef(null);
  const searchLayerRef = useRef(null);
  const hasManuallyClosed = useRef(false);

  const [searchParams] = useSearchParams();
  const navigate = useNavigate(); // Hook for navigation

  // --- 1. DETECT REFRESH & CLEAR SEARCH ---
  useEffect(() => {
    // Check if the page was loaded via a "Reload" (Refresh button)
    const navEntries = performance.getEntriesByType("navigation");

    if (navEntries.length > 0 && navEntries[0].type === "reload") {
      // If user refreshed, remove the '?location=...' from URL to start fresh
      navigate("/", { replace: true });
    }
  }, [navigate]);

  // --- 2. FETCH STAGES ---
  useEffect(() => {
    const fetchStages = async () => {
      try {
        const { data, error } = await supabase.from("stages").select("*");
        if (error) throw error;
        setStoredStages(data);
      } catch (error) {
        console.error("Failed to fetch stages:", error.message);
      }
    };
    fetchStages();
  }, [refreshTrigger]);

  // --- 3. INITIALIZE MAP ---
  useEffect(() => {
    const map = initializeMap("map", [-1.286389, 36.817223], 13);
    mapRef.current = map;

    searchLayerRef.current = L.layerGroup().addTo(map);

    enableMapSelection(
      map,
      (locations) => {
        setSelectedLocations(locations);
        if (!hasManuallyClosed.current && locations.length > 0)
          setShowAddStage(true);
      },
      (specificLocation) => {
        setSpecificLocationOverride(specificLocation);
        setShowAddStage(true);
        hasManuallyClosed.current = false;
      }
    );

    return () => {
      stopTracking(map);
      if (map) map.remove();
    };
  }, []);

  // --- 4. SEARCH LOGIC ---
  useEffect(() => {
    const query = searchParams.get("location");
    const map = mapRef.current;

    if (map && searchLayerRef.current) {
      // Always start by clearing previous search results
      searchLayerRef.current.clearLayers();

      if (query && storedStages.length > 0) {
        const cleanQuery = query.toLowerCase().trim();

        const match = storedStages.find(
          (s) =>
            s.name.toLowerCase().includes(cleanQuery) ||
            (s.info && s.info.toLowerCase().includes(cleanQuery))
        );

        if (match && match.latitude && match.longitude) {
          L.marker([match.latitude, match.longitude])
            .addTo(searchLayerRef.current)
            .bindPopup(
              `
              <div style="text-align:center">
                <h3 style="margin:0; color:#f59e0b">${match.name}</h3>
                <p style="margin:5px 0">${match.info}</p>
                <small>Category: ${match.category}</small>
              </div>
            `
            )
            .openPopup();

          map.flyTo([match.latitude, match.longitude], 16, { duration: 1.5 });
        }
      } else {
        // If NO query (e.g. after a refresh cleared it), reset view to Nairobi
        // map.setView([-1.286389, 36.817223], 13);
      }
    }
  }, [searchParams, storedStages]);

  const handleStageAdded = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleToggleSidebar = () => {
    if (showAddStage) hasManuallyClosed.current = true;
    setShowAddStage((prev) => !prev);
    if (!showAddStage) setSpecificLocationOverride(null);
  };

  const handleClearSelection = () => {
    if (mapRef.current && mapRef.current.selectionLayer) {
      mapRef.current.selectionLayer.clearLayers();
    }
    setSelectedLocations([]);
    setSpecificLocationOverride(null);
  };

  const activeLocation =
    specificLocationOverride ||
    (selectedLocations.length > 0
      ? selectedLocations[selectedLocations.length - 1]
      : null);

  const handleManualGeolocate = () => {
    if (mapRef.current) {
      geolocateUser(
        mapRef.current,
        (loc) => console.log("Location found:", loc),
        (errMsg) => alert(errMsg)
      );
    }
  };

  return (
    <section className="hero-banner">
      <div id="map"></div>
      <div className="hero-overlay">
        <NavBar />
      </div>

      <div className="add-stage-wrapper">
        {showAddStage && (
          <div className="add-stage-section">
            <AddStage
              onAddStage={handleStageAdded}
              selectedLocation={activeLocation}
              onClearLocation={handleClearSelection}
            />
          </div>
        )}

        <div className="action-buttons-container">
          <div
            className="bottom-left-icon"
            onClick={handleToggleSidebar}
            title={showAddStage ? "Close Form" : "Add New Stage"}
            style={{
              borderColor: showAddStage ? "#f59e0b" : "#e5e7eb",
              color: showAddStage ? "#f59e0b" : "#333",
            }}
          >
            {showAddStage ? (
              <span style={{ fontSize: "1.2rem", fontWeight: "bold" }}>✕</span>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect width="18" height="18" x="3" y="3" rx="2" />
                <path d="M8 12h8" />
                <path d="M12 8v8" />
              </svg>
            )}
          </div>

          <div
            className="bottom-left-locate"
            onClick={handleManualGeolocate}
            title="Locate Me"
            style={{ cursor: "pointer" }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="2" x2="5" y1="12" y2="12" />
              <line x1="19" x2="22" y1="12" y2="12" />
              <line x1="12" x2="12" y1="2" y2="5" />
              <line x1="12" x2="12" y1="19" y2="22" />
              <circle cx="12" cy="12" r="7" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </div>
        </div>
      </div>
      <div className="footer-overlay">
        <Footer />
      </div>
    </section>
  );
};

export default Home;