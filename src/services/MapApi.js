import L from "leaflet";
import "leaflet/dist/leaflet.css";

import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

export const initializeMap = (mapId, center = [-1.286389, 36.817223], zoom = 13) => {
  const container = document.getElementById(mapId);
  if (!container) return null;
  
  // Clean up if already initialized to prevent errors
  if (container._leaflet_id) {
    container._leaflet_id = null;
  }

  // 1. Initialize map with zoomControl: false
  const map = L.map(mapId, {
    zoomControl: false 
  }).setView(center, zoom);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap contributors",
  }).addTo(map);

  // 2. Add Zoom Control to the Bottom Right
  L.control.zoom({
    position: 'bottomright'
  }).addTo(map);

  map.userLocationLayer = L.layerGroup().addTo(map);
  map.selectionLayer = L.layerGroup().addTo(map);

  return map;
};

export const geolocateUser = (map, onLocationFound, onError) => {
  if (!map || !navigator.geolocation) {
    if (onError) onError("Geolocation is not supported.");
    return;
  }

  if (map.selectionLayer) map.selectionLayer.clearLayers();
  if (map.userLocationLayer) map.userLocationLayer.clearLayers();
  if (map._locationWatchId) navigator.geolocation.clearWatch(map._locationWatchId);

  map._isFollowingUser = true;
  let isFirstFix = true;

  const stopFollowing = () => {
    map._isFollowingUser = false;
  };
  
  map.on("dragstart", stopFollowing);
  map.on("zoomstart", stopFollowing);

  const options = { 
    enableHighAccuracy: true, 
    timeout: 10000, 
    maximumAge: 0 
  };

  const success = (position) => {
    const { latitude, longitude, accuracy } = position.coords;
    
    if (onLocationFound) onLocationFound({ lat: latitude, lng: longitude });

    if (!map.userLocationLayer) map.userLocationLayer = L.layerGroup().addTo(map);
    else map.userLocationLayer.clearLayers();

    const userDot = L.circleMarker([latitude, longitude], {
        radius: 8,
        fillColor: "#4285F4",
        color: "#ffffff",
        weight: 3,
        opacity: 1,
        fillOpacity: 1
    }).bindPopup(`You are here<br>Accuracy: ${Math.round(accuracy)}m`);

    map.userLocationLayer.addLayer(userDot);

    if (isFirstFix) userDot.openPopup();

    if (map._isFollowingUser) {
      const targetZoom = isFirstFix ? 16 : map.getZoom();
      map.flyTo([latitude, longitude], targetZoom, { animate: true, duration: 1.5 });
      isFirstFix = false;
    }
  };
  
  const error = (err) => {
    if (err.code === 1 && onError) onError("Location denied. Please enable permissions.");
  };

  map._locationWatchId = navigator.geolocation.watchPosition(success, error, options);
};

export const stopTracking = (map) => {
  if (!map) return;
  if (map._locationWatchId) {
    navigator.geolocation.clearWatch(map._locationWatchId);
    map._locationWatchId = null;
  }
};

export const enableMapSelection = (map, onUpdate, onSelectPoint) => {
  if (!map) return;

  map.on("click", (e) => {
    const { lat, lng } = e.latlng;

    if (map._locationWatchId) {
      navigator.geolocation.clearWatch(map._locationWatchId);
      map._locationWatchId = null;
    }

    const popupContent = document.createElement("div");
    popupContent.style.textAlign = "center";
    popupContent.innerHTML = `
      <div style="margin-bottom: 8px;"><b>Location</b><br>${lat.toFixed(5)}, ${lng.toFixed(5)}</div>
    `;

    const addBtn = document.createElement("button");
    addBtn.innerText = "Set as Stage";
    addBtn.style.cssText = "background-color: #2563eb; color: white; border: none; padding: 6px 12px; border-radius: 4px; cursor: pointer;";
    addBtn.onclick = () => {
      if (onSelectPoint) onSelectPoint({ lat, lng });
      map.closePopup();
    };

    const removeMsg = document.createElement("div");
    removeMsg.innerText = "Remove Pin";
    removeMsg.style.cssText = "color:red; font-size:0.75rem; cursor:pointer; margin-top:8px;";
    
    const marker = L.marker([lat, lng], { draggable: true })
      .addTo(map.selectionLayer)
      .bindPopup(popupContent)
      .openPopup();

    removeMsg.onclick = () => map.selectionLayer.removeLayer(marker);

    popupContent.appendChild(addBtn);
    popupContent.appendChild(removeMsg);

    if (onSelectPoint) onSelectPoint({ lat, lng });
    marker.on("dragend", (event) => {
      const pos = event.target.getLatLng();
      if (onSelectPoint) onSelectPoint({ lat: pos.lat, lng: pos.lng });
    });
  });
};