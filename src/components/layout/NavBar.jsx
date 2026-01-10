import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import "../../styles/NavBar.css";
import { Search } from "lucide-react";

const NavBar = () => {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const navigate = useNavigate();
  const searchContainerRef = useRef(null);
  const mobileSearchRef = useRef(null);

  // --- LIVE SEARCH EFFECT ---
  useEffect(() => {
    const fetchSuggestions = async () => {
      if (query.length < 2) {
        setSuggestions([]);
        return;
      }
      try {
        const { data, error } = await supabase
          .from("stages")
          .select("name")
          .ilike("name", `%${query}%`)
          .limit(5);
        if (error) throw error;
        setSuggestions(data || []);
        setShowSuggestions(true);
      } catch (err) {
        console.error("Autocomplete Error:", err.message);
      }
    };
    const timer = setTimeout(fetchSuggestions, 300);
    return () => clearTimeout(timer);
  }, [query]);

  // --- CLICK OUTSIDE TO CLOSE ---
  useEffect(() => {
    const handleClickOutside = (event) => {
      const isOutsideDesktop =
        searchContainerRef.current && !searchContainerRef.current.contains(event.target);
      const isOutsideMobile =
        mobileSearchRef.current && !mobileSearchRef.current.contains(event.target);
      if (isOutsideDesktop && isOutsideMobile) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearch = (searchTerm = query) => {
    if (searchTerm.trim()) {
      setShowSuggestions(false);
      setIsOpen(false);
      navigate(`/?location=${encodeURIComponent(searchTerm)}`);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSearch();
  };

  const handleSelectSuggestion = (name) => {
    setQuery(name);
    handleSearch(name);
  };

  // UPDATED: SearchInput now accepts 'wrapperStyle' to handle custom margins (like marginTop: 20px)
  const SearchInput = ({ reference, wrapperStyle }) => (
    <div 
      className="search-wrapper relative w-full" 
      ref={reference}
      style={wrapperStyle} // Applied here
    >
      <div 
        className="search-container flex items-center gap-2 bg-gray-100 rounded-full px-4 py-2 transition-all hover:bg-gray-200/70 focus-within:ring-2 focus-within:ring-amber-500/20"
        style={{ marginRight: '30px' }}
      >
        <input
          type="text"
          placeholder="Search location..."
          className="bg-transparent border-none outline-none text-sm w-full text-gray-700 placeholder-gray-400"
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
          className="p-1 text-gray-400 hover:text-amber-500 transition-colors"
        >
          <Search size={20} />
        </button>
      </div>
      {showSuggestions && suggestions.length > 0 && (
        <ul className="absolute top-full left-0 right-0 mt-2 bg-white rounded-lg shadow-xl border border-gray-100 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
          {suggestions.map((item, index) => (
            <li
              key={index}
              onClick={() => handleSelectSuggestion(item.name)}
              className="px-4 py-3 hover:bg-amber-50 cursor-pointer flex items-center gap-3 text-sm text-gray-700 border-b border-gray-50 last:border-none transition-colors"
            >
              <Search size={14} className="text-gray-400" />
              {item.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <nav className="sticky top-[2px] z-[6000] bg-white/95 backdrop-blur-sm border border-gray-200/80 shadow-lg font-sans mt-[2px] mx-[4px] rounded-xl transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 md:h-20 py-3 md:py-4 px-4 md:px-6">
          
          {/* 1. LOGO */}
          <div
            className="flex items-center gap-2 cursor-pointer group"
            onClick={() => navigate("/")}
          >
           <span 
              className="text-lg ml-9 md:text-xl font-bold text-gray-900 tracking-tight" 
              style={{ marginLeft: '20px' }}
            >
              Jua Stage
            </span>
          </div>

          {/* 2. DESKTOP MENU */}
          <div className="hidden md:flex items-center gap-8 flex-1 justify-end">
            <ul className="flex gap-8 text-sm font-semibold text-gray-600">
              <li>
                <Link
                  to="/"
                  className="hover:text-amber-600 transition-colors relative after:content-[''] after:absolute after:bottom-[-4px] after:left-0 after:w-0 after:h-0.5 after:bg-amber-500 after:transition-all hover:after:w-full"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  to="/stages"
                  className="hover:text-amber-600 transition-colors relative after:content-[''] after:absolute after:bottom-[-4px] after:left-0 after:w-0 after:h-0.5 after:bg-amber-500 after:transition-all hover:after:w-full"
                >
                  Stages
                </Link>
              </li>
              <li>
                <Link
                  to="/map"
                  className="hover:text-amber-600 transition-colors relative after:content-[''] after:absolute after:bottom-[-4px] after:left-0 after:w-0 after:h-0.5 after:bg-amber-500 after:transition-all hover:after:w-full"
                >
                  Live Map
                </Link>
              </li>
            </ul>
            <div className="w-64 md:w-72">
              <SearchInput reference={searchContainerRef} />
            </div>
          </div>

          {/* 3. MOBILE BURGER BUTTON */}
          <div className="md:hidden flex items-center">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="text-gray-700 hover:text-amber-600 hover:bg-gray-100 focus:outline-none p-2 rounded-lg transition-colors"
            >
              {isOpen ? (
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
                  className="lucide lucide-x"
                  style={{ marginRight: "20px" }}
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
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
                  className="lucide lucide-menu"
                  style={{ marginRight: "20px" }}
                >
                  <path d="M4 5h16" />
                  <path d="M4 12h16" />
                  <path d="M4 19h16" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 4. MODERN MOBILE DROPDOWN MENU */}
      {isOpen && (
        <div className="md:hidden bg-white/95 backdrop-blur-md border-t border-gray-100 px-6 pt-6 pb-8 space-y-6 rounded-b-xl shadow-inner animate-in slide-in-from-top-4 duration-300 ease-out">
          {/* Mobile Search Bar */}
          <div className="px-1">
             {/* UPDATED: Passing marginTop: 20px via prop */}
             <SearchInput 
               reference={mobileSearchRef} 
               wrapperStyle={{ marginTop: '20px' }} 
             />
          </div>

          <div className="border-t border-gray-100 my-2"></div>

          {/* Navigation Links with Icons */}
          <ul className="flex flex-col gap-3" style={{ marginTop: '20px', marginBottom: '30px' }}>
            <li>
              <Link
                to="/"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-4 px-4 py-3 rounded-xl text-gray-700 hover:bg-amber-50 hover:text-amber-600 transition-all font-medium group"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="lucide lucide-house text-gray-400 group-hover:text-amber-500 transition-colors"
                  aria-hidden="true"
                  style={{ marginLeft: "20px" }}
                >
                  <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
                  <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                </svg>
                <span>Home</span>
              </Link>
            </li>
            <li>
              <Link
                to="/stages"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-4 px-4 py-3 rounded-xl text-gray-700 hover:bg-amber-50 hover:text-amber-600 transition-all font-medium group"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="lucide lucide-list text-gray-400 group-hover:text-amber-500 transition-colors"
                  aria-hidden="true"
                  style={{ marginLeft: "20px" }}
                >
                  <path d="M3 5h.01" />
                  <path d="M3 12h.01" />
                  <path d="M3 19h.01" />
                  <path d="M8 5h13" />
                  <path d="M8 12h13" />
                  <path d="M8 19h13" />
                </svg>
                <span>Stages</span>
              </Link>
            </li>
            <li>
              <Link
                to="/map"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-4 px-4 py-3 rounded-xl text-gray-700 hover:bg-amber-50 hover:text-amber-600 transition-all font-medium group"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="lucide lucide-map-pinned text-gray-400 group-hover:text-amber-500 transition-colors"
                  aria-hidden="true"
                  style={{ marginLeft: "20px" }}
                >
                  <path d="M18 8c0 3.613-3.869 7.429-5.393 8.795a1 1 0 0 1-1.214 0C9.87 15.429 6 11.613 6 8a6 6 0 0 1 12 0" />
                  <circle cx="12" cy="8" r="2" />
                  <path d="M8.714 14h-3.71a1 1 0 0 0-.948.683l-2.004 6A1 1 0 0 0 3 22h18a1 1 0 0 0 .948-1.316l-2-6a1 1 0 0 0-.949-.684h-3.712" />
                </svg>
                <span>Live Map</span>
              </Link>
            </li>
          </ul>
        </div>
      )}
    </nav>
  );
};

export default NavBar;