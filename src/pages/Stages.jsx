import React, { useState, useEffect, useRef } from "react";
// 1. Import L from leaflet to draw lines
import L from "leaflet"; 
import { supabase } from "../supabaseClient"; 
import StageCard from "../components/Stage/StageCard";
import "../styles/Stages.css";
import NavBar from "../components/layout/NavBar";
import Footer from "../components/layout/Footer";
import { initializeMap } from "../services/MapApi";
import "leaflet/dist/leaflet.css";
import { Search, Navigation } from "lucide-react"; // Added Navigation icon

const Stages = () => {
  const [expanded, setExpanded] = useState(false);
  const [stageList, setStageList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  
  // NEW: Refs to store the map instance and the route line
  const mapRef = useRef(null);
  const routeLayerRef = useRef(null);

  // 2. Fetch Data from Supabase
  useEffect(() => {
    const fetchStages = async () => {
      try {
        setIsLoading(true);
        const { data, error } = await supabase
          .from('stages')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) throw error;
        setStageList(data);
      } catch (error) {
        console.error("Error fetching stages:", error.message);
      } finally {
        setIsLoading(false);
      }
    };
    fetchStages();
  }, []);

  // 3. Initialize Map & Store Reference
  useEffect(() => {
    // We assign the map instance to mapRef.current so we can use it later
    const map = initializeMap("map", [-1.286389, 36.817223], 13);
    mapRef.current = map;

    return () => {
      // Cleanup map on unmount
      if (map) {
        map.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // --- NEW: ROUTING FUNCTION ---
  const handleRouteToStage = (stage) => {
    if (!mapRef.current) return;
    const map = mapRef.current;

    // 1. Get User Location
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const userLat = position.coords.latitude;
        const userLng = position.coords.longitude;
        const stageLat = stage.latitude;
        const stageLng = stage.longitude;

        // 2. Clear previous route line (if any)
        if (routeLayerRef.current) {
          map.removeLayer(routeLayerRef.current);
        }

        // 3. Fetch Route from OSRM (Open Source Routing Machine - Free API)
        // Format: /driving/startLng,startLat;endLng,endLat
        const url = `https://router.project-osrm.org/route/v1/driving/${userLng},${userLat};${stageLng},${stageLat}?overview=full&geometries=geojson`;

        try {
          const response = await fetch(url);
          const data = await response.json();

          if (data.routes && data.routes.length > 0) {
            const route = data.routes[0];
            
            // 4. Draw the Blue Line
            const routeLine = L.geoJSON(route.geometry, {
              style: {
                color: "#2563eb", // Bright Blue
                weight: 6,        // Thick line
                opacity: 0.8
              }
            }).addTo(map);

            routeLayerRef.current = routeLine; // Save ref to remove later

            // 5. Add Markers
            // User Marker (Blue Dot)
            L.circleMarker([userLat, userLng], {
              radius: 8,
              fillColor: "#2563eb",
              color: "#fff",
              weight: 2,
              fillOpacity: 1
            }).addTo(map).bindPopup("You are here");

            // Stage Marker (Red Pin - if not already there)
            L.marker([stageLat, stageLng])
              .addTo(map)
              .bindPopup(`<b>${stage.name}</b><br>Destination`)
              .openPopup();

            // 6. Zoom map to fit the whole route
            map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });

            // 7. Collapse sidebar on mobile to show map
            if (window.innerWidth < 768) {
                setExpanded(false);
            }
          } else {
            alert("No route found!");
          }
        } catch (err) {
          console.error("Routing Error:", err);
          alert("Could not fetch route directions.");
        }
      },
      (error) => {
        alert("Please allow location access to see the route.");
      }
    );
  };

  // Filter logic
  const filteredStages = stageList.filter((stage) => {
    const query = searchQuery.toLowerCase();
    return (
      (stage.name && stage.name.toLowerCase().includes(query)) || 
      (stage.info && stage.info.toLowerCase().includes(query)) ||
      (stage.category && stage.category.toLowerCase().includes(query))
    );
  });

  return (
    <section className="stages-hero">
      <div id="map"></div>

      <div className="hero-overlay">
        <NavBar />
      </div>

      <div className={`stages-sidebar ${expanded ? "expanded" : ""}`}>
        <div className="stages-header">
          <h2 className="stages-title">Available Stages</h2>

          <div className="search-container">
            <input 
              type="text" 
              placeholder="Search stage or destination..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Search size={20} />
          </div>

          <button
            className="toggle-btn"
            onClick={() => setExpanded(!expanded)}
            title={expanded ? "Collapse View" : "Expand View"}
          >
            {expanded ? "✕" : "⤢"}
          </button>
        </div>

        <div className="stages-scroll-area">
          <div className="stages-grid">
            {isLoading ? (
              <p style={{ textAlign: "center", padding: "20px" }}>Loading stages...</p>
            ) : filteredStages.length > 0 ? (
              filteredStages.map((stage) => (
                // WRAP CARD IN CLICK HANDLER
                <div 
                  key={stage.id} 
                  onClick={() => handleRouteToStage(stage)}
                  style={{ cursor: "pointer", position: "relative" }}
                  title="Click to see route"
                >
                  <StageCard 
                    stage={{
                      stageName: stage.name,
                      destination: stage.info,
                      coordinates: { lat: stage.latitude, lng: stage.longitude },
                      saccos: stage.sacco ? stage.sacco.split(',') : [stage.category] 
                    }} 
                  />
                  {/* Visual cue that it is clickable */}
                  <div style={{
                      position: "absolute", 
                      top: "10px", 
                      right: "10px", 
                      background: "#eff6ff", 
                      padding: "5px", 
                      borderRadius: "50%",
                      color: "#2563eb"
                  }}>
                    <Navigation size={16} />
                  </div>
                </div>
              ))
            ) : (
              <p style={{ textAlign: "center", padding: "20px", color: "#666" }}>
                No stages found.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="footer-overlay">
        <Footer />
      </div>
    </section>
  );
};

export default Stages;