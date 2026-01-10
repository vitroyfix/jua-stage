import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { supabase } from "../supabaseClient";
import { initializeMap } from "../services/MapApi";
import NavBar from "../components/layout/NavBar";
import "../styles/Mapping.css";

// Fix marker icons
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

// Helper to extract coords AND NAME from a LONG URL
const parseGoogleUrl = (url) => {
  let lat = NaN;
  let lng = NaN;
  let name = "";

  // 1. EXTRACT NAME from URL (e.g., /place/Juja+Stage/)
  const nameRegex = /\/place\/([^/]+)\//;
  const nameMatch = url.match(nameRegex);
  if (nameMatch) {
    name = decodeURIComponent(nameMatch[1].replace(/\+/g, " "));
  }

  // 2. EXTRACT COORDS
  const pinRegex = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/;
  const pinMatch = url.match(pinRegex);
  const viewRegex = /@(-?\d+\.\d+),(-?\d+\.\d+)/;
  const viewMatch = url.match(viewRegex);

  if (pinMatch) {
    lat = parseFloat(pinMatch[1]);
    lng = parseFloat(pinMatch[2]);
  } else if (viewMatch) {
    lat = parseFloat(viewMatch[1]);
    lng = parseFloat(viewMatch[2]);
  }

  return { lat, lng, name };
};

const Mapping = () => {
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  const [smartInput, setSmartInput] = useState(""); 
  const [placeInput, setPlaceInput] = useState("");
  const [feedback, setFeedback] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  
  const [showGoogleRedirect, setShowGoogleRedirect] = useState(false);
  
  // NEW: "Add Stage" Mode State
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [customStageName, setCustomStageName] = useState("");
  const [parsedCoords, setParsedCoords] = useState({ lat: null, lng: null });

  useEffect(() => {
    const map = initializeMap("map");
    mapRef.current = map;
    return () => {
      if (map) map.remove();
    };
  }, []);

  // --- 1. SEARCH LOGIC ---
  const handleSearchPlace = async () => {
    if (!placeInput.trim()) return;
    
    setIsLoading(true);
    setSearchResults([]);
    setShowGoogleRedirect(false);
    setShowSaveForm(false);
    setFeedback("Searching...");

    try {
      // Check Supabase
      const { data: dbData } = await supabase
        .from('discovered_locations')
        .select('*')
        .ilike('search_term', `%${placeInput}%`)
        .limit(5);

      if (dbData && dbData.length > 0) {
        const formattedDbResults = dbData.map(item => ({
          display_name: item.display_name,
          lat: item.latitude,
          lon: item.longitude,
          source: 'Database'
        }));
        setSearchResults(formattedDbResults);
        setFeedback(`Found ${formattedDbResults.length} saved location(s).`);
        setIsLoading(false);
        return;
      }

      // Check OpenStreetMap
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          placeInput
        )}&limit=5&dedupe=0&addressdetails=1`
      );
      const apiData = await response.json();

      if (apiData && apiData.length > 0) {
        setSearchResults(apiData);
        setFeedback(`Found ${apiData.length} locations online.`);
      } else {
        setFeedback("Not found. Redirecting to Google Maps...");
        setShowGoogleRedirect(true);
      }

    } catch (error) {
      console.error("Search Error:", error);
      setFeedback("Network error occurred.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectResult = (result) => {
    const lat = parseFloat(result.lat);
    const lng = parseFloat(result.lon);
    updateMap(lat, lng, result.display_name.split(",")[0]);
    setFeedback(result.source === 'Database' ? "Loaded from Database." : "Location selected.");
  };

  const updateMap = (lat, lng, name) => {
    if (mapRef.current) {
      mapRef.current.flyTo([lat, lng], 16, { duration: 1.5 });
      if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
      else markerRef.current = L.marker([lat, lng]).addTo(mapRef.current);
      
      markerRef.current.bindPopup(`<b>${name}</b>`).openPopup();
    }
  };

  const handleRedirectToGoogle = () => {
    const googleUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(placeInput)}`;
    window.open(googleUrl, '_blank');
    setFeedback("Copy the URL from Google Maps and paste it below.");
  };

  // --- 2. SMART PARSER ---
  const handleSmartLocate = async () => {
    if (!smartInput) return;
    setFeedback("Analyzing link...");
    setShowSaveForm(false); // Reset form

    let urlToParse = smartInput;

    // A. Detect Short/Share Links
    if (
      smartInput.includes("goo.gl") || 
      smartInput.includes("maps.app.goo.gl") || 
      smartInput.includes("maps.google.com") 
    ) {
      setFeedback("Expanding short link... please wait.");
      try {
        const { data, error } = await supabase.functions.invoke('expand-url', {
          body: { url: smartInput }
        });
        if (error || !data?.longUrl) throw new Error("Expansion failed");
        urlToParse = data.longUrl;
      } catch (err) {
        console.error("Expand Error:", err);
        setFeedback("❌ Failed to expand short link. Use the long URL.");
        return; 
      }
    }

    // B. Parse Coords
    const { lat, lng, name } = parseGoogleUrl(urlToParse);

    // C. Fallback for manual text input (-1.2, 36.8)
    let finalLat = lat;
    let finalLng = lng;

    if (isNaN(finalLat) && smartInput.includes(",")) {
      const parts = smartInput.split(",");
      if (parts.length === 2) {
         finalLat = parseFloat(parts[0]);
         finalLng = parseFloat(parts[1]);
      }
    }

    // D. Update Map & Show Form
    if (!isNaN(finalLat) && !isNaN(finalLng)) {
      updateMap(finalLat, finalLng, name || "New Stage Location");
      setParsedCoords({ lat: finalLat, lng: finalLng });
      
      // Auto-fill the name field with what we found (or the search term)
      setCustomStageName(name || placeInput || "My Custom Stage");
      setShowSaveForm(true); // Open the custom name form
      setFeedback("Coordinates found! Name this stage below.");
      
    } else {
      setFeedback("❌ No coordinates found.");
    }
  };

  // --- 3. SAVE CUSTOM STAGE TO SUPABASE ---
  const handleSaveCustomStage = async () => {
    if (!customStageName || !parsedCoords.lat) return;

    try {
      const { error } = await supabase
        .from('discovered_locations')
        .insert([
          {
            // We save the USER'S custom name as both search term and display name
            search_term: customStageName.toLowerCase(), 
            display_name: customStageName, 
            latitude: parsedCoords.lat,
            longitude: parsedCoords.lng
          }
        ]);

      if (error) throw error;
      setFeedback(`✅ Successfully saved as "${customStageName}"!`);
      setShowSaveForm(false);
      setShowGoogleRedirect(false);
      setSmartInput(""); 
      setCustomStageName("");

    } catch (err) {
      console.error("Save Error:", err.message);
      setFeedback("Failed to save location.");
    }
  };

  return (
    <section className="relative w-full h-screen overflow-hidden flex flex-col font-sans">
      <div id="map" className="absolute top-0 left-0 w-full h-full z-0" />
      <div className="absolute top-2 left-8 right-8 z-50 mt-[2px] mx-[4px]">
        <NavBar />
      </div>

      <div className="absolute top-[120px] bottom-[20px] left-9 w-[500px] z-[2000] pointer-events-none flex flex-col justify-start max-[600px]:left-4 max-[600px]:right-4 max-[600px]:w-auto max-[600px]:top-[80px]">
        <section className="map-controls">
          <div className="controls-header">
            <h3>Find a Location</h3>
            <p className="subtitle">Crowdsourced Search</p>
          </div>

          <div className="control-group">
            <label htmlFor="place">Search Place</label>
            <div className="input-with-btn">
              <input
                type="text"
                id="place"
                value={placeInput}
                onChange={(e) => setPlaceInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearchPlace()}
                placeholder="e.g. Juja Stage"
              />
              <button onClick={handleSearchPlace} disabled={isLoading}>
                {isLoading ? "..." : "Search"}
              </button>
            </div>

            {/* RESULTS LIST */}
            {searchResults.length > 0 && (
              <ul className="search-results-list">
                {searchResults.map((result, index) => (
                  <li key={index} onClick={() => handleSelectResult(result)}>
                    <strong>{result.display_name.split(",")[0]}</strong>
                    {result.source === 'Database' && (
                      <small style={{ color: '#059669', display: 'block' }}>★ Verified Stage</small>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* GOOGLE REDIRECT SECTION */}
          {showGoogleRedirect && (
            <div style={{ marginBottom: '1.5rem', padding: '12px', background: '#eff6ff', borderRadius: '8px', border: '1px solid #dbeafe' }}>
              <p style={{ fontSize: '0.85rem', color: '#1e3a8a', marginBottom: '8px', lineHeight: '1.4' }}>
                <strong>Step 1:</strong> Not found. Search Google Maps for the stage.
              </p>
              <button 
                onClick={handleRedirectToGoogle}
                className="full-width-btn"
                style={{ background: '#4285F4', fontSize: '0.9rem', marginBottom: '10px' }}
              >
                Open Google Maps
              </button>
              <p style={{ fontSize: '0.85rem', color: '#1e3a8a', lineHeight: '1.4' }}>
                <strong>Step 2:</strong> Copy the Link/URL and paste it below.
              </p>
            </div>
          )}

          <div className="divider"><span>OR</span></div>

          {/* SMART LINK PASTE SECTION */}
          <div className="control-group">
            <label>Paste Google Maps Link / Coords</label>
            <div className="input-with-btn">
              <input
                type="text"
                placeholder="Paste URL here..."
                value={smartInput}
                onChange={(e) => setSmartInput(e.target.value)}
              />
              <button onClick={handleSmartLocate} style={{background: '#059669', color:'white'}}>
                Locate
              </button>
            </div>

            {/* NEW: CUSTOM STAGE NAME FORM */}
            {showSaveForm && (
              <div style={{ marginTop: '15px', padding: '15px', background: '#fff7ed', borderRadius: '8px', border: '1px solid #fed7aa' }}>
                <label style={{ fontSize: '0.85rem', color: '#9a3412', marginBottom: '5px', display: 'block', fontWeight: 'bold' }}>
                  Name this Stage:
                </label>
                <input
                  type="text"
                  value={customStageName}
                  onChange={(e) => setCustomStageName(e.target.value)}
                  style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #fdba74', marginBottom: '10px' }}
                  placeholder="e.g. My Custom Stage"
                />
                <button
                  onClick={handleSaveCustomStage}
                  className="full-width-btn"
                  style={{ background: '#f59e0b', color: 'black', fontWeight: 'bold' }} 
                >
                  Save to Database
                </button>
              </div>
            )}
          </div>

          <div className="location-feedback" style={{ color: feedback.includes("Failed") || feedback.includes("not found") ? "red" : "#059669" }}>
            {feedback}
          </div>
        </section>
      </div>
    </section>
  );
};

export default Mapping;