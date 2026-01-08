import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

// Page Imports
import Home from "./pages/Home";
import Mapping from "./pages/Mapping";
import Stages from "./pages/Stages";
import AdminDashboard from "./pages/AdminDashboard";
import Login from "./pages/Login";
import Terms from "./pages/Terms";

// --- FIX: Import the Contact PAGE, not the icon ---
import Contact from "./pages/Contact"; 



function App() {
  return (
    <Router>
      <Routes>
        {/* Home page with Hero Banner */}
        <Route path="/" element={<Home />} />

        {/* Map page showing bus stops */}
        <Route path="/map" element={<Mapping />} />
        <Route path="/stages" element={<Stages/>}/>
        
        {/* Admin & Auth */}
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/login" element={<Login />} />
        
        {/* Contact Page */}
        <Route path="/contact" element={<Contact />} />

        {/* Terms Page */}
        <Route path="/terms" element={<Terms />} />
      </Routes>
    </Router>
  );
}

export default App;