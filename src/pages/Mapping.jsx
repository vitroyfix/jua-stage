import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { supabase } from "../supabaseClient";
import { initializeMap } from "../services/MapApi";
import NavBar from "../components/layout/NavBar";
import "../styles/Mapping.css";
import { ChevronsLeft, ChevronsRight, Search } from "lucide-react";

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

/**
 * HIGH-PRECISION PARSER: Handles Laptop URLs, Mobile Share Links, 
 * and googleusercontent proxy formats using multiple regex patterns.
 */
const parseGoogleUrl = (url) => {
  let lat = NaN;
  let lng = NaN;
  let name = "";

  const nameRegex = /\/place\/([^/]+)\//;
  const nameMatch = url.match(nameRegex);
  if (nameMatch) {
    name = decodeURIComponent(nameMatch[1].replace(/\+/g, " "));
  }

  const pinRegex = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/; 
  const viewRegex = /@(-?\d+\.\d+),(-?\d+\.\d+)/;   
  const queryRegex = /[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/; 

  const pinMatch = url.match(pinRegex);
  const viewMatch = url.match(viewRegex);
  const queryMatch = url.match(queryRegex);

  if (pinMatch) {
    lat = parseFloat(pinMatch[1]);
    lng = parseFloat(pinMatch[2]);
  } else if (viewMatch) {
    lat = parseFloat(viewMatch[1]);
    lng = parseFloat(viewMatch[2]);
  } else if (queryMatch) {
    lat = parseFloat(queryMatch[1]);
    lng = parseFloat(queryMatch[2]);
  }

  if (isNaN(lat)) {
    const bruteRegex = /(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/;
    const bruteMatch = url.match(bruteRegex);
    if (bruteMatch) {
      lat = parseFloat(bruteMatch[1]);
      lng = parseFloat(bruteMatch[2]);
    }
  }

  return { lat, lng, name };
};

const Mapping = () => {
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  // --- NEW UI STATE ---
  const [isCompressed, setIsCompressed] = useState(false);

  const [smartInput, setSmartInput] = useState(""); 
  const [placeInput, setPlaceInput] = useState("");
  const [feedback, setFeedback] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  
  const [showGoogleRedirect, setShowGoogleRedirect] = useState(false);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [customStageName, setCustomStageName] = useState("");
  const [parsedCoords, setParsedCoords] = useState({ lat: null, lng: null });

  useEffect(() => {
    const map = initializeMap("map");
    mapRef.current = map;
    return () => { if (map) map.remove(); };
  }, []);

  const handleSearchPlace = async () => {
    if (!placeInput.trim()) return;
    setIsLoading(true);
    setSearchResults([]);
    setShowGoogleRedirect(false);
    setShowSaveForm(false);
    setFeedback("Searching...");

    try {
      const { data: dbData } = await supabase
        .from('discovered_locations')
        .select('*')
        .ilike('search_term', `%${placeInput}%`)
        .limit(5);

      if (dbData && dbData.length > 0) {
        setSearchResults(dbData.map(item => ({
          display_name: item.display_name,
          lat: item.latitude,
          lon: item.longitude,
          source: 'Database'
        })));
        setFeedback(`Found ${dbData.length} verified stage(s).`);
        return;
      }

      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(placeInput)}&limit=5`);
      const apiData = await response.json();

      if (apiData && apiData.length > 0) {
        setSearchResults(apiData);
        setFeedback(`Found ${apiData.length} locations.`);
      } else {
        setFeedback("Not found. Search Google Maps then paste link below.");
        setShowGoogleRedirect(true);
      }
    } catch (error) {
      setFeedback("Network error occurred.");
    } finally {
      setIsLoading(false);
    }
  };

  const updateMap = (lat, lng, name) => {
    if (mapRef.current) {
      mapRef.current.flyTo([lat, lng], 16, { duration: 1.5 });
      if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
      else markerRef.current = L.marker([lat, lng]).addTo(mapRef.current);
      markerRef.current.bindPopup(`<b>${name}</b>`).openPopup();
    }
  };

  const handleSmartLocate = async () => {
    if (!smartInput) return;
    setFeedback("Analyzing link...");
    setShowSaveForm(false);

    let urlToParse = smartInput.trim();
    const needsExpansion = urlToParse.includes("googleusercontent.com") || urlToParse.includes("goo.gl");

    if (needsExpansion) {
      setFeedback("Resolving mobile proxy link... please wait.");
      try {
        const { data, error } = await supabase.functions.invoke('expand-url', {
          body: { url: urlToParse }
        });
        if (!error && data?.longUrl) {
           urlToParse = data.longUrl;
        }
      } catch (err) {
        console.warn("Expansion failed, attempting direct digit extraction.");
      }
    }

    const { lat, lng, name } = parseGoogleUrl(urlToParse);

    if (!isNaN(lat) && !isNaN(lng)) {
      updateMap(lat, lng, name || "New Discovered Location");
      setParsedCoords({ lat, lng });
      setCustomStageName(name || placeInput || "New Discovered Stage");
      setShowSaveForm(true);
      setFeedback("Successful");
    } else {
      setFeedback("Coordinate extraction failed. Ensure the link is valid.");
    }
  };

  const handleSaveCustomStage = async () => {
    if (!customStageName || !parsedCoords.lat) return;
    try {
      const { error } = await supabase.from('discovered_locations').insert([{
        search_term: customStageName.toLowerCase(), 
        display_name: customStageName, 
        latitude: parsedCoords.lat,
        longitude: parsedCoords.lng
      }]);
      if (error) throw error;
      setFeedback(`✅ Saved as "${customStageName}"!`);
      setShowSaveForm(false);
      setSmartInput("");
    } catch (err) {
      setFeedback("Database save error.");
    }
  };

  return (
    <section className="relative w-full h-screen overflow-hidden flex flex-col font-sans">
      <div id="map" className="absolute top-0 left-0 w-full h-full z-0" />
      <div className="absolute top-2 left-8 right-8 z-[3000] mt-[2px] mx-[4px]"><NavBar /></div>

      {/* MODIFIED SIDEBAR: Left aligned and compressible */}
      <div 
        className="absolute top-[120px] bottom-[20px] left-9 z-[2000] pointer-events-none flex flex-col justify-start max-[600px]:left-4 max-[600px]:right-4 transition-all duration-300"
        style={{ width: isCompressed ? '60px' : '500px' }}
      >
        <section className="map-controls pointer-events-auto relative overflow-hidden">
          {/* COMPRESSION TOGGLE BUTTON */}
          <button 
            onClick={() => setIsCompressed(!isCompressed)}
            className="absolute top-4 right-4 text-gray-400 hover:text-amber-500 transition-colors z-[10]"
          >
            {isCompressed ? <ChevronsRight size={24} /> : <ChevronsLeft size={24} />}
          </button>

          {!isCompressed ? (
            <>
              <div className="controls-header">
                <h3>Find a Location</h3>
                <p className="subtitle">Synchronize Stage Data</p>
              </div>

              <div className="control-group">
                <label>Search Any place you know</label>
                <div className="input-with-btn">
                  <input type="text" value={placeInput} onChange={(e) => setPlaceInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearchPlace()} placeholder="Try any place you know" />
                  <button onClick={handleSearchPlace} disabled={isLoading}>{isLoading ? "..." : "Search"}</button>
                </div>
                {searchResults.length > 0 && (
                  <ul className="search-results-list">
                    {searchResults.map((r, i) => (
                      <li key={i} onClick={() => { updateMap(r.lat, r.lon, r.display_name.split(",")[0]); setFeedback("Stage loaded."); }}>
                        <strong>{r.display_name.split(",")[0]}</strong>
                        {r.source === 'Database' && <small style={{ color: '#059669', display: 'block' }}>★ Verified Stage</small>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {showGoogleRedirect && (
                <div className="redirect-box" style={{ padding: '12px', background: '#eff6ff', borderRadius: '8px', border: '1px solid #dbeafe', marginBottom: '1rem' }}>
                  <p style={{ fontSize: '0.85rem', marginBottom: '8px' }}>Stage not found. Locate it on Google Maps then paste link below.</p>
                  <button onClick={() => window.open(`https://www.google.com/maps/place/Empire+State+Building/@40.7484405,-73.9856644,17z/\\n...\\nHow{encodeURIComponent(placeInput)}`, '_blank')} className="full-width-btn" style={{ background: '#4285F4', color: 'white' }}>Open Google Maps</button>
                </div>
              )}

              <div className="divider"><span>OR</span></div>

              <div className="control-group">
                <label>Paste Link (Laptop or Phone)</label>
                <div className="input-with-btn">
                  <input type="text" placeholder="Paste URL from any device..." value={smartInput} onChange={(e) => setSmartInput(e.target.value)} />
                  <button onClick={handleSmartLocate} style={{background: '#059669', color:'white'}}>Locate</button>
                </div>

                {showSaveForm && (
                  <div className="save-form" style={{ marginTop: '15px', padding: '15px', background: '#fff7ed', borderRadius: '8px', border: '1px solid #fed7aa' }}>
                    <label style={{ fontSize: '0.85rem', fontWeight: 'bold' }}>Stage Name:</label>
                    <input type="text" value={customStageName} onChange={(e) => setCustomStageName(e.target.value)} style={{ width: '100%', padding: '8px', margin: '10px 0', borderRadius: '4px', border: '1px solid #fdba74' }} />
                    <button onClick={handleSaveCustomStage} className="full-width-btn" style={{ background: '#f59e0b', color: 'black' }}>Add to Database</button>
                  </div>
                )}
              </div>

              <div className="location-feedback" style={{ color: feedback.includes("❌") ? "red" : "#059669", marginTop: '10px' }}>{feedback}</div>
            </>
          ) : (
            // COMPRESSED VIEW: Show only a search icon to decompress
            <div 
              className="flex items-center justify-center py-4 cursor-pointer"
              onClick={() => setIsCompressed(false)}
            >
              <Search size={24} className="text-amber-500" />
            </div>
          )}
        </section>
      </div>
    </section>
  );
};

export default Mapping;