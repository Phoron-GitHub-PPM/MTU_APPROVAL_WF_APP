sap.ui.define(
    ['sap/ui/core/mvc/Controller', 'sap/ui/core/routing/History', "sap/m/MessageBox"],
    function (Controller, History, MessageBox) {
      'use strict';
 
      return Controller.extend('yppmapprovalwf.controller.BaseController', {
        /**
         * Convenience method for accessing the router in every controller of the application.
         * @public
         * @returns {sap.ui.core.routing.Router} the router for this component
         */
        getRouter: function () {
          return this.getOwnerComponent().getRouter();
        },
 
        /**
         * Convenience method for getting the view model by name in every controller of the application.
         * @public
         * @param {string} sName the model name
         * @returns {sap.ui.model.Model} the model instance
         */
        getModel: function (sName) {
          return this.getView().getModel(sName);
        },
 
        /**
         * Convenience method for setting the view model in every controller of the application.
         * @public
         * @param {sap.ui.model.Model} oModel the model instance
         * @param {string} sName the model name
         * @returns {sap.ui.mvc.View} the view instance
         */
        setModel: function (oModel, sName) {
          return this.getView().setModel(oModel, sName);
        },
 
        /**
         * Convenience method for getting the resource bundle.
         * @public
         * @returns {sap.ui.model.resource.ResourceModel} the resourceModel of the component
         */
        getResourceBundle: function () {
          return this.getOwnerComponent().getModel('i18n').getResourceBundle();
        },
 
        /**
         * Event handler for navigating back.
         * It there is a history entry we go one step back in the browser history
         * If not, it will replace the current entry of the browser history with the master route.
         * @public
         */
        onNavBack: function () {
         /* var sPreviousHash = History.getInstance().getPreviousHash();
 
          if (sPreviousHash !== undefined) {
            // eslint-disable-next-line sap-no-history-manipulation
            history.go(-1);
          } else {*/
            //this.getOwnerComponent().oListSelector.clearMasterListSelection();
            this.getRouter().navTo('Main', {}, true);
          //  this.refreshItemList();
         // }
        },
       /**
        * Reset Changes made in Edit Mode
        */
       refreshItemList: function(){
        const that = this;
        const oModel = this.getView().getModel();
        const oViewModel = that.getView().getModel('masterView');
        var oItemListModel = that.getView().getModel('ItemListModel');
        // oViewModel.setProperty('/busy', true);
        // Read data from backend oData
        oModel.read('/ItemListSet', {
            success: function (oData, _response) { // const oViewModel = that.getView().getModel('masterView');
                
                oItemListModel.setProperty('/ItemList', oData.results);
            },
            error: function (_oError) {
            }

        });
       },
       resetChanges: function(){
        const attributesModel = this.getView().getModel('attributesModel');
        const oldAttributesModel = this.getView().getModel('oldAttributesModel').getJSON();
        attributesModel.setJSON(oldAttributesModel);
      },
      showErrorMessage: function (oError, fnCallback) {
        if (oError.responseText) {
          try {
            var oParsedError = JSON.parse(oError.responseText);
   
            var sErrorText = oParsedError.error.message.value;
            var sDetailText = "";
            if (oParsedError.error.innererror && oParsedError.error.innererror.errordetails) {
              sDetailText = oParsedError.error.innererror.errordetails[0].code;
            }
            this.showErrorMessageText({
              text: sErrorText,
              details: sDetailText,
              fnCallback: fnCallback
            });
          } catch (err) {
            this.showErrorMessageText({
              text: oError.message,
              details: '',
              fnCallback: fnCallback
            });
          }
        } else {
          this.showErrorMessageText({
            text: oError.message,
            details: '',
            fnCallback: fnCallback
          });
        }
      },
   
      showErrorMessageText: function (oParams) {
        var sText = oParams.text || "Unknown error";
        var sDetail = oParams.details || "";
   
        MessageBox.error(
          sText, {
            title: "Error",
            details: sDetail,
            onClose: function (oAction) {
              if (typeof oParams.fnCallback === "function") {
                oParams.fnCallback();
              }
   
            }
          }
        );
      },
   
      showBusyDialog: function () {
        if (!this.myBusyDialog) {
          this.myBusyDialog = new sap.m.BusyDialog();
        }
        this.myBusyDialog.open();
      },
   
      hideBusyDialog: function () {
        if (!this.myBusyDialog) {
          this.myBusyDialog = new sap.m.BusyDialog();
        }
        this.myBusyDialog.close();
      },

      });
    },
  );