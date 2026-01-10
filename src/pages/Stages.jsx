import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import StageCard from "../components/Stage/StageCard";
import "../styles/Stages.css";
import NavBar from "../components/layout/NavBar";
import { initializeMap } from "../services/MapApi";
import "leaflet/dist/leaflet.css";
import { Search, Navigation, ShieldCheck, MapPin } from "lucide-react";
import L from "leaflet"; // Ensure Leaflet is imported

const Stages = () => {
  const [expanded, setExpanded] = useState(false);
  const [stageList, setStageList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const mapRef = useRef(null);
  const navigate = useNavigate();
  
  // FIX: Define the missing routeLayerRef
  const routeLayerRef = useRef(null);

  /* -------------------- 1. HELPER: DISTANCE -------------------- */
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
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

  const processStages = (stages) => {
    const scoredStages = stages.map((currentStage) => {
      const neighbors = stages.filter((otherStage) => {
        if (currentStage.id === otherStage.id) return false;
        const dist = calculateDistance(
          currentStage.latitude,
          currentStage.longitude,
          otherStage.latitude,
          otherStage.longitude
        );
        return dist <= 50; 
      });

      return {
        ...currentStage,
        verificationScore: neighbors.length + 1,
        isIsolated: neighbors.length === 0 
      };
    });

    return scoredStages.sort((a, b) => {
      if (b.verificationScore !== a.verificationScore) {
        return b.verificationScore - a.verificationScore;
      }
      return b.id - a.id; 
    });
  };

  /* -------------------- 2. DATA FETCHING -------------------- */
  useEffect(() => {
    const fetchStages = async () => {
      try {
        setIsLoading(true);
        const { data, error } = await supabase.from("stages").select("*");
        if (error) throw error;
        setStageList(processStages(data || []));
      } catch (error) {
        console.error("Error fetching stages:", error.message);
      } finally {
        setIsLoading(false);
      }
    };
    fetchStages();
  }, []);

  /* -------------------- 3. MAP SETUP -------------------- */
  useEffect(() => {
    const map = initializeMap("map", [-1.286389, 36.817223], 13);
    mapRef.current = map;

    // FIX: Initialize the routeLayerRef and add it to the map
    routeLayerRef.current = L.featureGroup().addTo(map);

    return () => {
      if (map) {
        map.remove();
        mapRef.current = null;
      }
    };
  }, []);

  /* -------------------- 4. NAVIGATION -------------------- */
  const handleRouteToStage = (stage) => {
    navigate("/", { 
      state: { 
        routeTo: {
          lat: stage.latitude,
          lng: stage.longitude,
          name: stage.name
        }
      } 
    });
  };

  const filteredStages = stageList.filter((stage) => {
    const query = searchQuery.toLowerCase();
    return (
      (stage.name && stage.name.toLowerCase().includes(query)) ||
      (stage.info && stage.info.toLowerCase().includes(query))
    );
  });

  return (
    <section className="stages-hero">
      <div id="map"></div>
      <div className="hero-overlay"><NavBar /></div>

      <div className={`stages-sidebar ${expanded ? "expanded" : ""}`}>
        <div className="stages-header">
          <h2 className="stages-title">Available Stages</h2>
          <div className="search-container">
            <input
              type="text"
              placeholder="Search stage..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Search size={20} />
          </div>
          <button
            className="toggle-btn"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "✕" : "⤢"}
          </button>
        </div>

        <div className="stages-scroll-area">
          <div className="stages-grid">
            {isLoading ? (
              <p style={{ textAlign: "center", padding: "20px" }}>Loading...</p>
            ) : filteredStages.length > 0 ? (
              filteredStages.map((stage) => (
                <div
                  key={stage.id}
                  onClick={() => handleRouteToStage(stage)}
                  className="relative cursor-pointer group"
                >
                  <StageCard
                    stage={{
                      stageName: stage.name,
                      destination: stage.info,
                      coordinates: { lat: stage.latitude, lng: stage.longitude },
                      saccos: stage.sacco ? stage.sacco.split(",") : [],
                    }}
                  />
                  
                  <div className="absolute top-3 right-3 flex flex-col items-end gap-2">
                    <div className="bg-blue-600 p-2 rounded-full text-white shadow-md">
                      <Navigation size={14} />
                    </div>
                    {stage.verificationScore > 1 ? (
                      <div className="flex items-center gap-1 bg-green-100 text-green-700 px-2 py-1 rounded-md text-[9px] font-bold uppercase">
                        <ShieldCheck size={10} /> Verified
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 bg-gray-100 text-gray-500 px-2 py-1 rounded-md text-[9px] font-bold uppercase">
                        <MapPin size={10} /> User Added
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <p style={{ textAlign: "center", padding: "20px" }}>No matches found.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Stages;