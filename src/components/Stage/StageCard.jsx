import React from "react";
import "../../styles/StageCard.css";

const StageCard = ({ stage }) => {
  return (
    <div className="stage-card">
      <h3 className="stage-name">{stage.stageName}</h3>
      <p className="stage-destination">
        <strong>Destination:</strong> {stage.destination}
      </p>
      <p className="stage-coordinates">
        <strong>Coordinates:</strong> {stage.coordinates.lat}, {stage.coordinates.lng}
      </p>

      <div className="stage-sacco-section">
        <p className="sacco-title"><strong>Saccos available:</strong></p>
        <ul className="sacco-list">
          {stage.saccos.map((sacco, index) => (
            <li key={index} className="sacco-item">{sacco}</li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default StageCard;