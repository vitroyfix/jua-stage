import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom"; 
// 1. Import Supabase
import { supabase } from "../../supabaseClient"; 
import "../../styles/NavBar.css";
import { Search } from "lucide-react";

const NavBar = () => {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]); // Store DB results
  const [showSuggestions, setShowSuggestions] = useState(false);
  const navigate = useNavigate();
  const searchContainerRef = useRef(null);

  // --- 2. LIVE SEARCH EFFECT ---
  useEffect(() => {
    const fetchSuggestions = async () => {
      // Only search if user types at least 2 characters
      if (query.length < 2) {
        setSuggestions([]);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('stages')
          .select('name')
          .ilike('name', `%${query}%`) // 'ilike' is case-insensitive match
          .limit(5); // Limit to 5 results to keep list small

        if (error) throw error;
        
        setSuggestions(data || []);
        setShowSuggestions(true);
      } catch (err) {
        console.error("Autocomplete Error:", err.message);
      }
    };

    // Debounce: Wait 300ms after typing stops before hitting DB
    const timer = setTimeout(() => {
      fetchSuggestions();
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  // --- CLICK OUTSIDE TO CLOSE ---
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearch = (searchTerm = query) => {
    if (searchTerm.trim()) {
      setShowSuggestions(false);
      navigate(`/?location=${encodeURIComponent(searchTerm)}`);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const handleSelectSuggestion = (name) => {
    setQuery(name);
    handleSearch(name); // Trigger search immediately upon clicking
  };

  return (
    <nav className="navbar">
      <div className="navbar-logo" onClick={() => navigate("/")} style={{cursor: 'pointer'}}>
        <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-map-pinned-icon">
          <path d="M18 8c0 3.613-3.869 7.429-5.393 8.795a1 1 0 0 1-1.214 0C9.87 15.429 6 11.613 6 8a6 6 0 0 1 12 0" />
          <circle cx="12" cy="8" r="2" />
          <path d="M8.714 14h-3.71a1 1 0 0 0-.948.683l-2.004 6A1 1 0 0 0 3 22h18a1 1 0 0 0 .948-1.316l-2-6a1 1 0 0 0-.949-.684h-3.712" />
        </svg>
        <p>Jua Stage</p>
      </div>

      <div className="navbar-links-search">
        <ul className="navbar-links">
          <li><Link to="/">Home</Link></li>
          <li><Link to="/stages">Stages</Link></li>
          <li><Link to="/map">Live Map</Link></li>
        </ul>
        
        {/* 3. WRAPPER WITH REF FOR CLICK OUTSIDE */}
        <div 
          className="search-wrapper" 
          ref={searchContainerRef}
          style={{ position: "relative" }} // Important for dropdown positioning
        >
          <div className="search-container" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <input
              type="text"
              placeholder="Search location..."
              className="navbar-search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowSuggestions(true);
              }}
              onKeyDown={handleKeyDown}
              onFocus={() => {
                if (suggestions.length > 0) setShowSuggestions(true);
              }}
            />
            <button 
              onClick={() => handleSearch()} 
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}
            >
              <Search size={24} color="#333" />
            </button>
          </div>

          {/* 4. AUTOCOMPLETE DROPDOWN */}
          {showSuggestions && suggestions.length > 0 && (
            <ul className="suggestions-list">
              {suggestions.map((item, index) => (
                <li 
                  key={index} 
                  onClick={() => handleSelectSuggestion(item.name)}
                >
                  <Search size={14} style={{ marginRight: "10px", color: "#9ca3af" }} />
                  {item.name}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </nav>
  );
};

export default NavBar;