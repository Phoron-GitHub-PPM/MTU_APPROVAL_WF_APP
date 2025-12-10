  sap.ui.define(
    ['./BaseController', 'sap/ui/model/json/JSONModel'],
    function (BaseController, JSONModel) {
      'use strict';
 
      return BaseController.extend('yppmapprovalwf.controller.App', {
        onInit: function () {
          var oViewModel,
            fnSetAppNotBusy,
            iOriginalBusyDelay = this.getView().getBusyIndicatorDelay();
 
          oViewModel = new JSONModel({
            busy: false,
            delay: 0,
            masterSplitSize: '19%',
            detailSplitSize: '81%',
            actionButtonsInfo: {
              midColumn: {
                fullScreen: false,
              },
            },
            itemToSelect: '',
            editMode: false,
            createMode: false,
            addEnabled: true,
            oModelContextCreate: {},
          });
          this.setModel(oViewModel, 'appView');
 
          fnSetAppNotBusy = function () {
            oViewModel.setProperty('/busy', false);
            oViewModel.setProperty('/delay', iOriginalBusyDelay);
          };
 
          // since then() has no "reject"-path attach to the MetadataFailed-Event to disable the busy indicator in case of an error
          this.getOwnerComponent().getModel().metadataLoaded().then(fnSetAppNotBusy);
          this.getOwnerComponent().getModel().attachMetadataFailed(fnSetAppNotBusy);
 
          // apply content density mode to root view
          this.getView().addStyleClass(this.getOwnerComponent().getContentDensityClass());
        },
      });
    },
  );