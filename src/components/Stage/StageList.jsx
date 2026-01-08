import React from "react";
import StageCard from "./StageCard";

const StageList = ({ stages }) => {
  return (
    <section>
      {stages.map((stage, index) => (
        <StageCard key={index} stage={stage} />
      ))}
    </section>
  );
};

export default StageList;