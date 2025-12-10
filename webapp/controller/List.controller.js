sap.ui.define(
	[
		'./BaseController',
		'sap/ui/model/json/JSONModel',
		'sap/ui/model/Filter',
		'sap/ui/model/Sorter',
		'sap/ui/model/FilterOperator',
		'sap/m/GroupHeaderListItem',
		'sap/ui/Device',
		'sap/ui/core/Fragment',
		'sap/m/MessageBox',
	],
	function (
		BaseController,
		JSONModel,
		Filter,
		Sorter,
		FilterOperator,
		GroupHeaderListItem,
		Device,
		Fragment,
		MessageBox
	) {
		'use strict';

		return BaseController.extend('yppmapprovalwf.controller.List', {

			/* =========================================================== */
			/* lifecycle methods                                           */
			/* =========================================================== */

			/**
			 * Called when the master list controller is instantiated. It sets up the event handling for the master/detail communication and other lifecycle tasks.
			 * @public
			 */
			onInit: function () {
				const that = this;
				this.getRouter().getRoute('object').attachPatternMatched(this._onObjectMatched, this);
				// Control state model
				var oList = this.byId('list'),
					oViewModel = this._createViewModel(),
					// Put down master list's original value for busy indicator delay,
					// so it can be restored later on. Busy handling on the master list is
					// taken care of by the master list itself.
					iOriginalBusyDelay = oList.getBusyIndicatorDelay();

				this._oList = oList;
				// keeps the filter and search state
				this._oListFilterState = {
					aFilter: [],
					aSearch: [],
					aSorters: []
				};

				this.setModel(oViewModel, 'Listview');
				oList.attachEvent('updateFinished', function () {
					const urlParams = {
						Check: true,
					};
					const oModel = that.getView().getModel();


					const appViewModel = that.getView().getModel('appView');
					const addEnabled = appViewModel.getProperty('/addEnabled');
					that.getView().getModel('localModel').setProperty('/addEnabled', addEnabled);

					const oViewModel = that.getView().getModel('Listview');
					const initListSelection = oViewModel.getProperty('/initListSelection');
					/*	if (initListSelection) {
							oList.setSelectedItem(oList.getItems()[0]);
							that._showDetail(oList.getItems()[0]);
							oViewModel.setProperty('/initListSelection', false);
							return;
						}*/
				});

				/*	this.getView().addEventDelegate({
						onBeforeFirstShow: function () {
							this.getOwnerComponent().oListSelector.setBoundMasterList(oList);
						}.bind(this),
					});*/

				//	this.getRouter().getRoute('master').attachPatternMatched(this._onMasterMatched, this);
				this.getRouter().attachBypassed(this.onBypassed,
					this);


				this._oListBindingInfo = {
					...oList.getBindingInfo('items')
				};

				/*this.getOwnerComponent()
					.getService('ShellUIService')
					.then(function (oShellService) {
						oShellService.setBackNavigation(function () {
							that.onNavBack();
							that.refreshItemList();
						});
					});*/
			},
			_onObjectMatched: function (oEvent) {
				let sObjectId = oEvent.getParameter('arguments').objectId;
				sObjectId = sObjectId.replaceAll("-", "/");
				let aFilters = [];
				aFilters.push(new sap.ui.model.Filter('ExternalId', 'EQ', sObjectId));
				let decId = parseInt(oEvent.getParameter('arguments').qgateId) - 1;
				this._retrieveData(aFilters, decId);
			},
			/* =========================================================== */
			/* event handlers                                              */
			/* =========================================================== */
			//test
			onAfterRendering: function () {
				const oList = this.byId('list');
				//	this._retrieveData();
			},
			_retrieveData: function (aFilters, decId) {
				const that = this;
				const oModel = this.getView().getModel();
				const appViewModel = this.getView().getModel('appView');
				"Test"
				appViewModel.setProperty('/ApprovalManager', true);
				var oDPListModel = that.getView().getModel('DPListModel');
				// oViewModel.setProperty('/busy', true);
				that.getView().getModel('localModel').setProperty('/busy', true);
				// Read data from backend oData
				oModel.read('/DPListSet', {
					filters: aFilters,
					success: function (oData, _response) { // const oViewModel = that.getView().getModel('masterView');
						oData.results.sort(function (a, b) {
							const numA = parseInt(a.DecisionId.replace('QG', ''), 10);
							const numB = parseInt(b.DecisionId.replace('QG', ''), 10);
							return numA - numB;
						});
						oDPListModel.setProperty('/DPList', oData.results);
						const oList = that.byId('list');
						oData.results.forEach(function (oDataObject, i) {
							appViewModel.setProperty('/DossierTitle', 'Dossier: ' + oDataObject.ExternalId + " " + oDataObject.ProjectName);
							let timervisible = false;
							if (i === decId) {
								that._oList.setSelectedItem(that._oList.getItems()[i], true);
								appViewModel.setProperty('/QGTitle', oDataObject.DpName);
								appViewModel.setProperty('/QGStatus', oDataObject.Status);
								appViewModel.setProperty('/Region', oDataObject.Region);
								appViewModel.setProperty('/Application', oDataObject.Application);
								appViewModel.setProperty('/ProjectManager', oDataObject.ProjectManager);
								appViewModel.setProperty('/ApprovalStartDate', oDataObject.ApprovalDate);
								appViewModel.setProperty('/ApprovalEndDate', oDataObject.DecisionDate);
								if(oDataObject.DpStatusName != 'Approved'){
									timervisible = true;
								}
								appViewModel.setProperty('/TimerVisible', timervisible);
								var date2 = new Date();
								if (oDataObject.DueDate > date2) {
									var date1 = oDataObject.DueDate;
									var diffMs = Math.abs(date1 - date2);
									// Umrechnungen
									var diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
									diffMs %= 1000 * 60 * 60 * 24;

									var diffHours = Math.floor(diffMs / (1000 * 60 * 60));
									diffMs %= 1000 * 60 * 60;

									var diffMinutes = Math.floor(diffMs / (1000 * 60));
									diffMs %= 1000 * 60;

									var diffSeconds = Math.floor(diffMs / 1000);

									// String erstellen
									var result = diffDays + " days, " +
										diffHours + " h, " +
										diffMinutes + " min, " +
										diffSeconds + " s";
										appViewModel.setProperty('/Timer', result);
								}
							}
						});

						/*const item = that._isItemOnTheList();
						if (item === false) {
							that.getRouter().navTo('object', {
								objectId: 'noData'
							});
						} */
						//oViewModel.setProperty('/busy', false);
						that.getView().getModel('localModel').setProperty('/busy', false);
					},
					error: function (_oError) {
						that.getView().getModel('localModel').setProperty('/busy', false);
					}

				});
			},

			_isItemOnTheList: function () {

				var sItemPath = this.getRouter()._oRouter._prevMatchedRequest;

				if (sItemPath === '') {
					return false;
				}

				var aItemsListPaths = this.getView().byId('list').getBindingInfo('items').binding.aKeys;
				if (aItemsListPaths === undefined) {
					let guid = sItemPath.replace("ItemListSet/", "");
					aItemsListPaths = this.getView().byId('list').getBindingInfo('items').binding.oList;
					for (var i = 0; i < aItemsListPaths.length; i++) {
						if (aItemsListPaths[i].ItemGuid === guid) {
							this._oList.setSelectedItem(this._oList.getItems()[i], true);
							return i;
						}
					}
				}
				for (var i = 0; i < aItemsListPaths.length; i++) {
					var a = aItemsListPaths[i].replace("(ItemGuid=guid'", '/');
					a = a.replace("(guid'", '/');
					a = a.replace("')", '');
					if (a === sItemPath) {
						return i;
					}
				}

				return false;
			},


			onChangeSucceeded: function (_sEvent) {
				this.getView().getModel('localModel').setProperty('/addEnabled', false);
				this._loadList();
			},


			onChangeFailed: function (_sEvent) {
				this.getView().getModel('localModel').setProperty('/addEnabled', false);
				this._loadList();
			},



			onExit: function () {
				const oEventBus = sap.ui.getCore().getEventBus();
				oEventBus.unsubscribe('createCanceled', this.onCreateCanceled, this);
			},


			_loadList: function () {
				this._oList.bindItems(this._oListBindingInfo);
				this._oList.getBinding('items').refresh();
				var aSorters = this._oListFilterState.aSorters;
				this._oList.getBinding('items').sort(aSorters);
				this.onSearch();
			},


			/**
			 * After list data is available, this handler method updates the
			 * master list counter
			 * @param {sap.ui.base.Event} oEvent the update finished event
			 * @public
			 */



			onSelectionChange: function (oEvent) {
				const that = this;

				var oList = oEvent.getSource(),
					bSelected = oEvent.getParameter('selected');

				const oItem = oEvent.getParameter('listItem') || oEvent.getSource();

				const whenLeavingItem = () => {
					/*	that.resetChanges(true);
						const appViewModel = that.getView().getModel('appView');
						appViewModel.setProperty('/addEnabled', true);
						const createMode = appViewModel.getProperty('/createMode');
						if (createMode) {
							const oModelContextCreate = appViewModel.getProperty('/oModelContextCreate');
							that.getView().getModel().deleteCreatedEntry(oModelContextCreate);
						}*/
					that._showDetail(oItem);
				};

				const appViewModel = this.getView().getModel('appView');
				const editMode = appViewModel.getProperty('/editMode');
				const createMode = appViewModel.getProperty('/createMode');

				// skip navigation when deselecting an item in multi selection mode
				if (!(oList.getMode() === 'MultiSelect' && !bSelected)) {
					if ((createMode || editMode) && this.hasPendingChanges(createMode)) {
						this._leaveEditPage(whenLeavingItem);
					} else {
						// get the list item, either from the listItem parameter or from the event's source itself (will depend on the device-dependent mode).
						const appViewModel = this.getView().getModel('appView');
						appViewModel.setProperty('/addEnabled', true);
						this._showDetail(oItem);
					}
				}
			},



			onBypassed: function () {
				this._oList.removeSelections(true);
			},

			createGroupHeader: function (oGroup) {
				return new GroupHeaderListItem({
					title: oGroup.text,
					upperCase: false,
				});
			},

			_createViewModel: function () {
				return new JSONModel({
					isFilterBarVisible: false,
					filterBarLabel: '',
					delay: 0,
					title: this.getResourceBundle().getText('QualityGates', [0]),
					noDataText: this.getResourceBundle().getText('masterListNoDataText'),
					sortBy: 'ItemId',
					groupBy: 'None',
					initListSelection: false,
				});
			},

			_onMasterMatched: function () {
				//Set the layout property of the FCL control to 'OneColumn'
				this.getModel('appView').setProperty('/layout', 'OneColumn');
			},
			_showDetail: function (oItem) {
				var bReplace = !Device.system.phone;
				var oModel = this.getView().getModel('appView');
				if (oItem) { // var oObject = oItem.getBindingContext().getObject();
					var oObject = oItem._getPropertiesToPropagate().oBindingContexts.DPListModel.getObject();
					let navId = oObject.ExternalId.replaceAll("/", "-");
					let qGateId = oObject.DecisionId.replaceAll("QG0", "");
					this.getRouter().navTo('object', {
						objectId: navId,
						qgateId: qGateId,
					}, bReplace,);
				} else {
					this.getRouter().navTo('object', { objectId: 'noData' });
				}
			},

		});
	}
);
