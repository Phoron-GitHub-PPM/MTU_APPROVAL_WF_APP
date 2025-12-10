sap.ui.define([], function () {
    "use strict";
    return {
      decisionToState: function (sDecision) {
        if (!sDecision) {
          return "None";
        }
  
        sDecision = sDecision.toLowerCase();
  
        if (sDecision.includes("approved")) {
          return "Success";
        } else if (sDecision.includes("rejected")) {
          return "Error";
        } else {
          return "None";
        }
      }
    };
  });
  