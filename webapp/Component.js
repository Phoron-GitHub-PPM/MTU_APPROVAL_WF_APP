/**
 * eslint-disable @sap/ui5-jsdocs/no-jsdoc
 */

sap.ui.define([
  "sap/ui/core/UIComponent",
  "sap/ui/Device",
  "yppmapprovalwf/model/models"
],
  function (UIComponent, Device, models) {
    "use strict";

    return UIComponent.extend("yppmapprovalwf.Component", {

      metadata: {
        manifest: "json"
      },

      /**
       * The component is initialized by UI5 automatically during the startup of the app and calls the init method once.
       * @public
       * @override
       */
      init: function () {
        // call the base component's init function
        UIComponent.prototype.init.apply(this, arguments);

        // enable routing
        this.getRouter().initialize();

        // set the device model
        this.setModel(models.createDeviceModel(), "device");
        var oRouter = this.getRouter();
        oRouter.initialize(); // stellt sicher, dass "" -> Route "Main" aufgerufen wird

        var oComponentData = this.getComponentData && this.getComponentData();
        var oParams = oComponentData && oComponentData.startupParameters;

        if (oParams) {
          var sObjectId = oParams.objectId && oParams.objectId[0];
          var sQgateId = oParams.qgateId && oParams.qgateId[0];

          // Nur wenn BEIDE da sind, direkt ins Objekt springen
          if (sObjectId && sQgateId) {
            oRouter.navTo("object", {
              objectId: sObjectId,
              qgateId: sQgateId
            });
          }
        }
      },
      getContentDensityClass: function () {
        if (this._sContentDensityClass === undefined) {
          // check whether FLP has already set the content density class; do nothing in this case
          // eslint-disable-next-line sap-no-proprietary-browser-api
          if (
            document.body.classList.contains('sapUiSizeCozy') ||
            document.body.classList.contains('sapUiSizeCompact')
          ) {
            this._sContentDensityClass = '';
          } else if (!Device.support.touch) {
            // apply "compact" mode if touch is not supported
            this._sContentDensityClass = 'sapUiSizeCompact';
          } else {
            // "cozy" in case of touch support; default for most sap.m controls, but needed for desktop-first controls like sap.ui.table.Table
            this._sContentDensityClass = 'sapUiSizeCozy';
          }
        }
        return this._sContentDensityClass;
      },
    });
  }
);
