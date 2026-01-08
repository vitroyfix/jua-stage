import React, { useState, useEffect } from "react";
// 1. Import the initialized Supabase client
// path points to where you saved supabaseClient.js
import { supabase } from "../../supabaseClient"; 
import "../../styles/AddStage.css";

const AddStage = ({ onAddStage, selectedLocation, onClearLocation }) => {
  const [formData, setFormData] = useState({
    name: "",
    sacco: "",
    info: "",
    category: "Bus",
  });

  const [coords, setCoords] = useState({ lat: "", lng: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (selectedLocation) {
      setCoords({
        lat: selectedLocation.lat.toFixed(6),
        lng: selectedLocation.lng.toFixed(6)
      });
      setMessage(""); 
    }
  }, [selectedLocation]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleCoordChange = (e) => {
    setCoords({ ...coords, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const lat = parseFloat(coords.lat);
    const lng = parseFloat(coords.lng);

    if (isNaN(lat) || isNaN(lng)) {
      setMessage("Please enter valid coordinates or select a location on the map.");
      return;
    }

    setIsSubmitting(true);
    setMessage("");

    // 2. Prepare the object for Supabase
    // Note: I flattened 'location' into 'latitude' and 'longitude' 
    // as this is standard for SQL databases.
    const newStagePayload = {
      name: formData.name,
      sacco: formData.sacco,
      info: formData.info,
      category: formData.category,
      latitude: lat,
      longitude: lng,
    };

    try {
      // 3. Insert data into Supabase 'stages' table
      const { data, error } = await supabase
        .from('stages')
        .insert([newStagePayload])
        .select(); // .select() returns the inserted data so we can use it

      if (error) {
        throw error;
      }

      setMessage("Stage saved successfully!");
      
      // Reset form
      setFormData({ name: "", sacco: "", info: "", category: "Bus" });
      setCoords({ lat: "", lng: "" }); 
      
      // Pass the returned data (data[0]) back to the parent component
      if (onAddStage && data) onAddStage(data[0]);
      if (onClearLocation) onClearLocation();

    } catch (error) {
      console.error("Error adding stage:", error.message);
      setMessage(`Error: ${error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="add-stage-container">
      <h3>Add New Stage</h3>
      
      <div className="location-preview">
        {coords.lat && coords.lng ? (
          <p className="loc-success">
            📍 Coordinates Set
          </p>
        ) : (
          <p className="loc-warning">Click map OR enter coordinates below</p>
        )}
      </div>

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Coordinates (Auto-filled or Manual)</label>
          <div style={{ display: "flex", gap: "10px" }}>
            <input
              type="number"
              step="any"
              name="lat"
              placeholder="Latitude"
              value={coords.lat}
              onChange={handleCoordChange}
              required
            />
            <input
              type="number"
              step="any"
              name="lng"
              placeholder="Longitude"
              value={coords.lng}
              onChange={handleCoordChange}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label>Stage Name</label>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="e.g. Khoja Stage"
            required
          />
        </div>

        <div className="form-group">
          <label>Sacco(s) Operating Here</label>
          <input
            type="text"
            name="sacco"
            value={formData.sacco}
            onChange={handleChange}
            placeholder="e.g. Super Metro, 2NK"
          />
        </div>

        <div className="form-group">
          <label>Category</label>
          <select name="category" value={formData.category} onChange={handleChange}>
            <option value="Bus">Bus Stage</option>
            <option value="Matatu">Matatu Stage</option>
            <option value="Boda">Boda Boda Shed</option>
          </select>
        </div>

        <div className="form-group">
          <label>Info / Destination</label>
          <textarea
            name="info"
            value={formData.info}
            onChange={handleChange}
            placeholder="e.g. Matatus heading to Limuru"
            required
          ></textarea>
        </div>

        {message && <p className={`status-msg ${message.includes("Error") ? "error" : "success"}`}>{message}</p>}

        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : "Save Stage"}
        </button>
      </form>
    </div>
  );
};

export default AddStage;