import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { initializeMap } from "../services/MapApi";
import NavBar from "../components/layout/NavBar";
import Footer from "../components/layout/Footer";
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

// --- SMART DICTIONARY ---
// Helps broaden specific abbreviations, but search is now GLOBAL.
const searchAliases = {
  "uon": "University of Nairobi",
  "ku": "Kenyatta University",
  "jkuat": "Jomo Kenyatta University",
  "knh": "Kenyatta National Hospital",
  "cbd": "Central Business District", 
  "kicc": "Kenyatta International Convention Centre",
  "strath": "Strathmore University",
  "tum": "Technical University of Mombasa",
  "mku": "Mount Kenya University",
  "usiu": "United States International University",
  "tuskys": "Tuskys",
  "naivas": "Naivas",
  "quickmart": "Quickmart",
  "carrefour": "Carrefour"
};

const Mapping = () => {
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  const [latInput, setLatInput] = useState("");
  const [lngInput, setLngInput] = useState("");
  const [placeInput, setPlaceInput] = useState("");
  const [feedback, setFeedback] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [searchResults, setSearchResults] = useState([]);

  useEffect(() => {
    const map = initializeMap("map");
    mapRef.current = map;
    return () => { if (map) map.remove(); };
  }, []);

  // --- 1. SMART TRANSLATOR ---
  const processSearchQuery = (query) => {
    let processed = query.toLowerCase().trim();
    const words = processed.split(" ");
    
    const translatedWords = words.map(word => {
      return searchAliases[word] || word;
    });

    return translatedWords.join(" ");
  };

  // --- 2. GLOBAL SEARCH FUNCTION ---
  const handleSearchPlace = async () => {
     if (!placeInput.trim()) return;
     
     setIsLoading(true);
     setSearchResults([]); 

     // Step A: Expand Abbreviation
     const expandedQuery = processSearchQuery(placeInput);
     
     if (expandedQuery !== placeInput.toLowerCase()) {
         setFeedback(`Searching for "${expandedQuery}"...`);
     } else {
         setFeedback("Searching...");
     }

     try {
       // Step B: Search API (GLOBAL)
       // - REMOVED: countrycodes=ke (Now searches the whole world)
       // - limit=50: Show many results
       // - dedupe=0: Show all variations
       
       const response = await fetch(
         `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(expandedQuery)}&limit=50&dedupe=0&addressdetails=1`
       );
       const data = await response.json();

       if (data && data.length > 0) {
         setSearchResults(data);
         setFeedback(`Found ${data.length} locations.`);
       } else {
         // Retry fallback with raw input
         if (expandedQuery !== placeInput) {
             const retryResponse = await fetch(
                 `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(placeInput)}&limit=50&dedupe=0&addressdetails=1`
             );
             const retryData = await retryResponse.json();
             if (retryData && retryData.length > 0) {
                 setSearchResults(retryData);
                 setFeedback(`Found ${retryData.length} locations.`);
             } else {
                 setFeedback(`No results found.`);
             }
         } else {
             setFeedback(`No results found for "${placeInput}".`);
         }
       }
     } catch (error) {
       console.error(error);
       setFeedback("Network error.");
     } finally {
       setIsLoading(false);
     }
  };

  const handleSelectResult = (result) => {
    const lat = parseFloat(result.lat);
    const lng = parseFloat(result.lon);
    
    const displayName = result.display_name.split(",")[0]; 
    
    // Improve Context: Show City and Country in the popup since it's global
    const address = result.address || {};
    const city = address.city || address.town || address.village || address.county || "";
    const country = address.country || "";
    const extraInfo = [city, country].filter(Boolean).join(", ");

    if (mapRef.current) {
      mapRef.current.flyTo([lat, lng], 14, { duration: 1.5 }); // Zoom 14 is better for global jumps
      if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
      else markerRef.current = L.marker([lat, lng]).addTo(mapRef.current);
      markerRef.current.bindPopup(`<b>${displayName}</b><br>${extraInfo}`).openPopup();
    }

    setLatInput(lat);
    setLngInput(lng);
    setPlaceInput(displayName);
    setSearchResults([]);
    setFeedback("Location selected.");
  };

  const parseCoordinate = (input) => {
    if (!input) return NaN;
    if (!isNaN(input)) return parseFloat(input);
    const dmsRegex = /([\d\.]+)[°\s]+([\d\.]+)[′'\s]+([\d\.]+)[″"\s]*([NSEW]?)/i;
    const match = input.match(dmsRegex);
    if (!match) return NaN;
    let decimal = parseFloat(match[1]) + (parseFloat(match[2]) / 60) + (parseFloat(match[3]) / 3600);
    if (match[4].toUpperCase() === "S" || match[4].toUpperCase() === "W") decimal *= -1;
    return decimal;
  };

  const handleLocateByCoords = () => {
    const lat = parseCoordinate(latInput);
    const lng = parseCoordinate(lngInput);
    if (isNaN(lat) || isNaN(lng)) return setFeedback("Invalid coordinates.");
    
    if (mapRef.current) {
      mapRef.current.flyTo([lat, lng], 16);
      if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
      else markerRef.current = L.marker([lat, lng]).addTo(mapRef.current);
    }
    setFeedback(`Moved to ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
  };

  return (
    <section className="mapping-page">
      <div id="map"></div>
      <div className="mapping-navbar-overlay"><NavBar /></div>

      <div className="mapping-content-wrapper">
        <section className="map-controls">
          <div className="controls-header">
            <h3>Find a Location</h3>
            <p className="subtitle">Global Search (Name or Coords)</p>
          </div>

          <div className="control-group">
            <label htmlFor="place">Search Place</label>
            <div className="input-with-btn">
              <input
                type="text"
                id="place"
                value={placeInput}
                onChange={(e) => setPlaceInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearchPlace()}
                placeholder="e.g. London, CBD, Dubai"
              />
              <button onClick={handleSearchPlace} disabled={isLoading}>
                {isLoading ? "..." : "Search"}
              </button>
            </div>
            
            {/* --- RESULTS LIST --- */}
            {searchResults.length > 0 && (
              <ul className="search-results-list">
                {searchResults.map((result, index) => (
                  <li key={index} onClick={() => handleSelectResult(result)}>
                    <strong>{result.display_name.split(",")[0]}</strong>
                    <br/>
                    {/* Show country/region to help distinguish global results */}
                    <small>{result.display_name.split(",").slice(1, 4).join(",")}</small>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="divider"><span>OR</span></div>

          <div className="control-group">
            <label>Coordinates</label>
            <div className="coords-row">
              <input 
                type="text" 
                placeholder="Latitude" 
                value={latInput}
                onChange={(e) => setLatInput(e.target.value)}
              />
              <input 
                type="text" 
                placeholder="Longitude" 
                value={lngInput}
                onChange={(e) => setLngInput(e.target.value)}
              />
            </div>
            <button id="locateBtn" className="full-width-btn" onClick={handleLocateByCoords}>
              Locate Coordinates
            </button>
          </div>

          <div className="location-feedback" style={{ color: feedback.includes("No") ? "red" : "#059669" }}>
            {feedback}
          </div>
        </section>
      </div>

      <div className="mapping-footer-overlay"><Footer /></div>
    </section>
  );
};

export default Mapping;