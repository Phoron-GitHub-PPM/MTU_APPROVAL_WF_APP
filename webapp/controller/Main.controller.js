
sap.ui.define([
    './BaseController',
    'sap/ui/model/json/JSONModel',
    'sap/ui/model/Filter',
    'sap/ui/model/Sorter',
    'sap/ui/model/FilterOperator',
    'sap/m/GroupHeaderListItem',
    'sap/ui/Device',
    'sap/ui/core/Fragment',
    'sap/m/MessageBox',
    "sap/m/Dialog",
    "sap/m/Text",
    "sap/m/Button",
    'sap/m/Token',
    'sap/ui/comp/smartvariants/PersonalizableInfo',
    "sap/suite/ui/commons/MicroProcessFlow",
    "sap/suite/ui/commons/MicroProcessFlowItem",
    'sap/m/MessageToast',
], function (BaseController, JSONModel, Filter, Sorter, FilterOperator, GroupHeaderListItem, Device, Fragment, MessageBox, Dialog, Text, Button, Token, PersonalizableInfo, MicroProcessFlow, MicroProcessFlowItem, MessageToast) {
    'use strict';

    return BaseController.extend('yppmapprovalwf.controller.Main', {

        /* =========================================================== */
        /* lifecycle methods                                           */
        /* =========================================================== */

        /**
             * Called when the master list controller is instantiated. It sets up the event handling for the master/detail communication and other lifecycle tasks.
             * @public
             */

        onInit: function () {

            const that = this;

            // Control state model
            var oList = this.byId('table'),
                oViewModel = this._createViewModel();

            this._oList = oList;
            // keeps the filter and search state
            this._oListFilterState = {
                aFilter: [],
                aSearch: []
            };

            this.setModel(oViewModel, 'masterView');
            oList.attachEvent('updateFinished', function () {
                const oViewModel = that.getView().getModel('masterView');
                const initListSelection = oViewModel.getProperty('/initListSelection');
            });


            this.getRouter().attachBypassed(this.onBypassed, this);
            this._oListBindingInfo = {
                ...oList.getBindingInfo('items')
            };

            /* this.getOwnerComponent().getService('ShellUIService').then(function (oShellService) {
                 oShellService.setBackNavigation(function () {
                     that.onNavBack();
                 });
             });*/
            // this._setDefaultMultiInputs();
            this.applyData = this.applyData.bind(this);
            this.fetchData = this.fetchData.bind(this);
            this.getFiltersWithValues = this.getFiltersWithValues.bind(this);
            this.oSmartVariantManagement = this.getView().byId("svm");
            this.oExpandedLabel = this.getView().byId("expandedLabel");
            this.oSnappedLabel = this.getView().byId("snappedLabel");
            this.oFilterBar = this.getView().byId("filterbar");
            this.oFilterBar.registerFetchData(this.fetchData);
            this.oFilterBar.registerApplyData(this.applyData);
            this.oFilterBar.registerGetFiltersWithValues(this.getFiltersWithValues);
            var oPersInfo = new PersonalizableInfo({
                type: "filterBar",
                keyName: "persistencyKey",
                dataSource: "",
                control: this.oFilterBar
            });
            this.oSmartVariantManagement.addPersonalizableControl(oPersInfo);
            this.oSmartVariantManagement.initialise(function () { }, this.oFilterBar);
            this.oSmartVariantManagement.setShowShare(true);
            this._mViewSettingsDialogs = {};
            this.oProcessValues = Object.freeze({
                "g": "Success",
                "w": "None",
                "y": "None",
                "r": "Error",
                "a": "None",
                "n": "None",
                "d": "Error",
                "s": "None",
                "p": "None",
            });
            this.oProcessIcons = Object.freeze({
                "g": "sap-icon://accept",
                "w": "sap-icon://forward",
                "y": "None",
                "r": "sap-icon://message-error",
                "a": "sap-icon://action",
                "n": "None",
                "d": "sap-icon://forward",
                "s": "sap-icon://forward",
                "p": "sap-icon://feeder-arrow",
            });
            this.oProcessTexts = Object.freeze({
                "g": this.getResourceBundle().getText('done'),
                "w": this.getResourceBundle().getText('approved'),
                "y": this.getResourceBundle().getText('active'),
                "r": this.getResourceBundle().getText('rejected'),
                "a": this.getResourceBundle().getText('tobeapproved'),
                "n": this.getResourceBundle().getText('notactive'),
                "d": this.getResourceBundle().getText('board'),
                "s": this.getResourceBundle().getText('boardstarted'),
                "p": this.getResourceBundle().getText('pmostarted'),
            });
            this.getRouter().getRoute('Main').attachPatternMatched(this._onObjectMatched, this);
        },

        _onObjectMatched: function (oEvent) {
            this.onAfterRendering()
        },

        onAfterRendering: function () {
            var e = this.byId('list');
            const oViewModel = this.getView().getModel('masterView');
            oViewModel.setProperty("/ManualWF",[]);
            var that = this;
            var t = this._createViewModel();
            oViewModel.updateBindings();
            this._retrieveData();

        },
        onTemplateDownload:function(oEvent){
            let ItemListSet = this.getView().getModel("ItemListModel").getProperty("/ItemList");
            let currentItem = oEvent.getSource().getParent().getBindingContextPath().split("/")[2];
            let url = ItemListSet[currentItem].TemplateUrl;
            window.open(url);
        },
        fetchData: function () {
            var aData = this.oFilterBar.getAllFilterItems().reduce(function (aResult, oFilterItem) {
                const aTokens = oFilterItem.getControl().getTokens();
                var text = "";
                var key = "";
                for (let token of aTokens) {
                    text = token.getText();
                    key = token.getKey();
                }
                aResult.push({
                    groupName: oFilterItem.getGroupName(),
                    fieldName: oFilterItem.getName(),
                    fieldText: text,
                    fieldKey: key,
                });

                return aResult;
            }, []);
            this._retrieveData();
            // this.onTokenChange();
            return aData;
        },

        applyData: function (aData) {
            aData.forEach(function (oDataObject) {
                var oControl = this.oFilterBar.determineControlByName(oDataObject.fieldName, oDataObject.groupName);
                if (oDataObject.fieldText != undefined && oDataObject.fieldText != "") {
                    var sTextWithoutKey = oDataObject.fieldText.replace('(' + oDataObject.fieldKey + ')', '');
                    oControl.setTokens([new Token(
                        { text: sTextWithoutKey, key: oDataObject.fieldKey }
                    )]);
                } else {
                    oControl.removeAllTokens();
                }
            }, this);
            this._retrieveData();
            this.onTokenChange();
        },

        getFiltersWithValues: function () {
            var aFiltersWithValue = this.oFilterBar.getFilterGroupItems().reduce(function (aResult, oFilterGroupItem) {
                var oControl = oFilterGroupItem.getControl();

                if (oControl && oControl.getTokens && oControl.getTokens().length > 0) {
                    aResult.push(oFilterGroupItem);
                }

                return aResult;
            }, []);

            return aFiltersWithValue;
        },
        onSelectionChange: function (oEvent) {
            this.oSmartVariantManagement.currentVariantSetModified(true);
            this.oFilterBar.fireFilterChange(oEvent);
        },

        _setDefaultMultiInputs: function () {
            // const oStatusMultiComboBox = this.getView().byId('statusMultiComboBox');
            // const oItemTypeMultiComboBox = this.getView().byId('itemTypeMultiComboBox');
            const oView = this.getView();
            const oIdMultiInput = oView.byId('idMultiInput');
            const oNameMultiInput = oView.byId('NameMultiInput');

            // Add MultiInput validator
            const fnMultiInputValidator = (args) => {
                const text = args.text;

                return new Token({ key: text, text: text });
            };

            oIdMultiInput.addValidator(fnMultiInputValidator);
            oNameMultiInput.addValidator(fnMultiInputValidator);
        },

        onStart: function () {
            this._retrieveData();
        },
        _retrieveData: function () {
            const that = this;
            const oModel = this.getView().getModel();
            const oViewModel = that.getView().getModel('masterView');
            var oItemListModel = that.getView().getModel('ItemListModel');
            // oViewModel.setProperty('/busy', true);
            // Read data from backend oData
            oModel.read('/ItemListSet', {
                filters: [this._getFilters()],
                success: function (oData, _response) { // const oViewModel = that.getView().getModel('masterView');

                    oItemListModel.setProperty('/ItemList', oData.results);
                    oViewModel.setProperty('/busy', false);
                },
                error: function (_oError) {
                    oViewModel.setProperty('/busy', false);
                }

            });
        },

        _getFilters: function () {
            const oView = this.getView();
            const idMultiInput = oView.byId('idMultiInput');
            const NameMultiInput = oView.byId('NameMultiInput');
            const StatusMultiInput = oView.byId('StatusMultiInput');
            const DPMultiInput = oView.byId('DPMultiInput');
            const RegionMultiInput = oView.byId('RegionMultiInput');
            const ProjectLeaderMultiInput = oView.byId('ProjectLeaderMultiInput');

            let aFilters = [];
            // DecisionName
            /*   aFilters = [
                   ... aFilters,
                   ...this._getMultiInputFilters(DPMultiInput, 'DecisionStatus')
               ];*/
            // Status Filter
            /*  aFilters = [
                  ... aFilters,
                  ...this._getMultiInputFilters(StatusMultiInput, 'Status')
              ];*/
            // Region Filter
            aFilters = [
                ...aFilters,
                ...this._getMultiComboBoxFilters(RegionMultiInput, 'Region')
            ];
            // Project Leader
            aFilters = [
                ...aFilters,
                ...this._getMultiInputFilters(ProjectLeaderMultiInput, 'ProjectLeader')
            ];
            // ID Filter
            aFilters = [
                ...aFilters,
                ...this._getMultiInputFilters(idMultiInput, 'ExternalId')
            ];
            // Name Filter
            aFilters = [
                ...aFilters,
                ...this._getMultiInputFilters(NameMultiInput, 'ItemName')
            ];
            return new Filter(aFilters, false);

        },

        _getMultiInputFilters: function (oMultiInput, sProperty) {
            const aTokens = oMultiInput.getTokens();
            const aFilters = [];

            for (let token of aTokens) {
                // if ((sProperty === 'Status') || (sProperty === 'DecisionStatus') || (sProperty === 'ProjectLeader')) {
                //  aFilters.push(new Filter(sProperty, 'EQ', token.getKey()));
                aFilters.push(new Filter(sProperty, 'EQ', token.getText()));
                // } 
                /*else {
                    aFilters.push(new Filter(sProperty, 'EQ', token.getText()));
                }*/
            }

            return aFilters;

        },
        _getMultiComboBoxFilters: function (oMultiInput, sProperty) {
            const aTokens = oMultiInput.getSelectedItems();
            const aFilters = [];
            for (let token of aTokens) {
                // if ((sProperty === 'Status') || (sProperty === 'DecisionStatus') || (sProperty === 'ProjectLeader')) {
                //  aFilters.push(new Filter(sProperty, 'EQ', token.getKey()));
                aFilters.push(new Filter(sProperty, 'EQ', token.getText()));
                // } 
                /*else {
                    aFilters.push(new Filter(sProperty, 'EQ', token.getText()));
                }*/
            }
            return aFilters;

        },

        /* =========================================================== */
        /* event handlers                                              */
        /* =========================================================== */

        onExit: function () {
            const oEventBus = sap.ui.getCore().getEventBus();
            oEventBus.unsubscribe('createCanceled', this.onCreateCanceled, this);
        },

        /**
             * After list data is available, this handler method updates the
             * master list counter
             * @param {sap.ui.base.Event} oEvent the update finished event
             * @public
             */
        onUpdateFinished: function (oEvent) { // update the master list object counter after new data is loaded
            this._updateListItemCount(oEvent.getParameter('total'));
            var oTable = this.getView().byId("table");
            var that = this;
            oTable.getItems().forEach(function (oItem, index) {
                var oChart = oItem.getCells()[3],
                    sStatus = oChart.data("DecisionStatus"),
                    aStatusItems = sStatus.split("-");
                if (oChart.getContent().length != 0) {
                    oChart.destroyContent();
                }
                if (oChart.getContent().length === 0) {
                    aStatusItems.forEach(function (sStatus) {
                        oChart.addContent(new MicroProcessFlowItem({
                            state: that.oProcessValues[sStatus],
                            press: [that.itemPressed, that],
                            icon: that.oProcessIcons[sStatus],
                            title: that.oProcessTexts[sStatus],
                            //  stepWidth:"500%"
                        }));
                    });
                }
            });
        },

        onSearch: function (oEvent) {
            if (oEvent.getParameters().refreshButtonPressed) {
                // Search field's 'refresh' button has been pressed.
                // This is visible if you select any master list item.
                // In this case no new search is triggered, we only
                // refresh the list binding.
                this.onRefresh();
                return;
            }

            var sQuery = oEvent.getParameter('query');

            if (sQuery) {
                this._oListFilterState.aSearch = [
                    new Filter('ItemName', FilterOperator.Contains, sQuery),
                ];
            } else {
                this._oListFilterState.aSearch = [];
            }
            this._applyFilterSearch();
        },

        /**
             * Event handler for refresh event. Keeps filter, sort
             * and group settings and refreshes the list binding.
             * @public
             */
        onRefresh: function () {
            this._oList.getBinding('items').refresh();
        },

        /**
             * Event handler for the filter, sort and group buttons to open the ViewSettingsDialog.
             * @param {sap.ui.base.Event} oEvent the button press event
             * @public
             */
        onOpenViewSettings: function (oEvent) {
            var sDialogTab = 'filter';
            if (oEvent.getSource() instanceof sap.m.Button) {
                var sButtonId = oEvent.getSource().getId();
                if (sButtonId.match('sort')) {
                    sDialogTab = 'sort';
                } else if (sButtonId.match('group')) {
                    sDialogTab = 'group';
                }
            }
            // load asynchronous XML fragment
            if (!this.byId('viewSettingsDialog')) {
                Fragment.load({ id: this.getView().getId(), name: 'yppmapprovalwf.view.SortDialog', controller: this }).then(function (oDialog) { // connect dialog to the root view of this component (models, lifecycle)
                    this.getView().addDependent(oDialog);
                    oDialog.addStyleClass(this.getOwnerComponent().getContentDensityClass());
                    oDialog.open(sDialogTab);
                }.bind(this),);
            } else {
                this.byId('viewSettingsDialog').open(sDialogTab);
            }
        },


        /**
             * Event handler called when ViewSettingsDialog has been confirmed, i.e.
             * has been closed with 'OK'. In the case, the currently chosen filters, sorters or groupers
             * are applied to the master list, which can also mean that they
             * are removed from the master list, in case they are
             * removed in the ViewSettingsDialog.
             * @param {sap.ui.base.Event} oEvent the confirm event
             * @public
             */
        onConfirmViewSettingsDialog: function (oEvent) {
            this._applySortGroup(oEvent);
        },

        /**
             * Apply the chosen sorter and grouper to the master list
             * @param {sap.ui.base.Event} oEvent the confirm event
             * @private
             */
        _applySortGroup: function (oEvent) {
            var mParams = oEvent.getParameters(),
                sPath,
                bDescending,
                aSorters = [];
            sPath = mParams.sortItem.getKey();
            bDescending = mParams.sortDescending;
            aSorters.push(new Sorter(sPath, bDescending));
            this._oList.getBinding('items').sort(aSorters);
        },

        /**
             * Event handler for the list selection event
             * @param {sap.ui.base.Event} oEvent the list selectionChange event
             * @public
             */
        onSelectionChange: function (oEvent) {
            var oList = oEvent.getSource(),
                bSelected = oEvent.getParameter('selected');

            const oItem = oEvent.getParameter('listItem') || oEvent.getSource();

            // skip navigation when deselecting an item in multi selection mode
            if (!(oList.getMode() === 'MultiSelect' && !bSelected)) {
                this._showDossier(oItem);
            }
        },

        _leaveEditPage: function (whenLeavingItem) {
            const warningConfirmMsg = this.getResourceBundle().getText('warningConfirm');
            const warningTitle = this.getResourceBundle().getText('warning');
            MessageBox.show(warningConfirmMsg, {
                icon: MessageBox.Icon.WARNING,
                title: warningTitle,
                actions: [
                    MessageBox.Action.OK, MessageBox.Action.CANCEL
                ],
                onClose: function (action) {
                    if (action === MessageBox.Action.OK) {
                        whenLeavingItem();
                    }
                }
            });
        },

        /**
             * Event handler for the bypassed event, which is fired when no routing pattern matched.
             * If there was an object selected in the master list, that selection is removed.
             * @public
             */
        onBypassed: function () {
            this._oList.removeSelections(true);
        },

        /**
             * Used to create GroupHeaders with non-capitalized caption.
             * These headers are inserted into the master list to
             * group the master list's items.
             * @param {Object} oGroup group whose text is to be displayed
             * @public
             * @returns {sap.m.GroupHeaderListItem} group header with non-capitalized caption.
             */
        createGroupHeader: function (oGroup) {
            return new GroupHeaderListItem({ title: oGroup.text, upperCase: false });
        },

        /**
             * Event handler for navigating back.
             * We navigate back in the browser historz
             * @public
             */
        onNavBack: function () {
            const oCrossAppNavigator = sap.ushell.Container.getService('CrossApplicationNavigation');

            oCrossAppNavigator.toExternal({
                target: {
                    shellHash: '#'
                }
            });

        },

        /* =========================================================== */
        /* begin: internal methods                                     */
        /* =========================================================== */

        _createViewModel: function () {
            return new JSONModel({
                isFilterBarVisible: false,
                filterBarLabel: '',
                delay: 0,
                title: this.getResourceBundle().getText('masterTitleCount', [0]),
                noDataText: this.getResourceBundle().getText('masterListNoDataText'),
                sortBy: 'ItemId',
                groupBy: 'None',
                initListSelection: false,
                sentForApproval: false
            });
        },

        _onMasterMatched: function () { // Set the layout property of the FCL control to 'OneColumn'
            this.getModel('appView').setProperty('/layout', 'OneColumn');
        },

        /**
             * Shows the selected item on the detail page
             * On phones a additional history entry is created
             * @param {sap.m.ObjectListItem} oItem selected Item
             * @private
             */
        _showDossier: function (oItem) {
            var bReplace = !Device.system.phone;
            var oModel = this.getView().getModel('appView');
            var aTableData = this.getView().byId("table");
            if (oItem) { // var oObject = oItem.getBindingContext().getObject();
                var oObject = oItem._getPropertiesToPropagate().oBindingContexts.ItemListModel.getObject()
                let navId = oObject.ItemId.replaceAll("/", "-");
                this.getRouter().navTo('object', {
                    objectId: navId,
                    qgateId: oObject.QgId,
                }, bReplace,);
                // } else {
                //  oModel.setProperty("/ItemName", "");
                //oModel.setProperty("/ItemId", "");
                //oModel.setProperty("/DecisionName", "");
                // oModel.setProperty("/Status", "");
                //    this.getRouter().navTo('object', {objectId: 'noData'});
            }
        },

        /**
             * Sets the item count on the master list header
             * @param {integer} iTotalItems the total number of items in the list
             * @private
             */
        _updateListItemCount: function (iTotalItems) {
            var sTitle;
            // only update the counter if the length is final
            if (this._oList.getBinding('items').isLengthFinal()) {
                sTitle = this.getResourceBundle().getText('TableTitleCount') + "(" + [iTotalItems] + ")";
                debugger;
                this.getModel('masterView').setProperty('/title', sTitle);
            }
        },
        /**
             * Internal helper method to apply both filter and search state together on the list binding
             * @private
             */
        _onValueHelpBP: function (oEvent, sType) {
            const oResourceBundle = this.getResourceBundle();
            var that = this;
            var oModel = this.getView().getModel();
            this._aKeys = ['Partner', 'FullName'];
            var oSource = oEvent.getSource();
            const sTitleText = oResourceBundle.getText('detailRolesTabBusinessPartner');
            let sTitle = '';


            jQuery.sap.require('sap.ui.comp.valuehelpdialog.ValueHelpDialog');
            var vHDialog = new sap.ui.comp.valuehelpdialog.ValueHelpDialog({
                title: sTitle,
                supportMultiselect: false,
                supportRanges: false,
                supportRangesOnly: false,
                key: that._aKeys[0],
                descriptionKey: that._aKeys[1],
                stretch: sap.ui.Device.system.phone,
                ok: function (oEvent) {
                    var oToken = oEvent.getParameter('tokens')[0];
                    var sKey = oToken.getKey();
                    var sText = oToken.getText();
                    var sTextWithoutKey = sText.replace('(' + sKey + ')', '');
                    sTextWithoutKey = sTextWithoutKey.replace(/\s+$/, '');;
                    oSource.setTokens([new Token(
                        { text: sTextWithoutKey, key: sKey }
                    )]);
                    vHDialog.close();
                    that.onTokenChange();
                    //  that._retrieveData();
                },
                cancel: function () {
                    vHDialog.close();
                },
                afterClose: function () {
                    vHDialog.destroy();
                }
            });

            var sBusinessPartner = oResourceBundle.getText('editBusinessPartner');
            var sSurname = oResourceBundle.getText('editSurname');
            var sFirstName = oResourceBundle.getText('editFirstName');
            var sOrgUnit = oResourceBundle.getText('editOrgUnit');
            var sUser = oResourceBundle.getText('editUser');
            var sFullName = oResourceBundle.getText('editFullName');
            var oVHModel = new sap.ui.model.json.JSONModel();
            oVHModel.setData({
                cols: [
                    {
                        label: sBusinessPartner,
                        template: 'Partner'
                    },
                    {
                        label: sSurname,
                        template: 'McName1'
                    },
                    {
                        label: sFirstName,
                        template: 'McName2'
                    },
                    {
                        label: sOrgUnit,
                        template: 'Orgunit'
                    }, {
                        label: sUser,
                        template: 'User'
                    }, {
                        label: sFullName,
                        template: 'FullName'
                    },
                ]
            });
            vHDialog.getTable().setModel(oVHModel, 'columns');
            vHDialog.setModel(oModel);
            vHDialog.getTable().setModel(oModel);
            vHDialog.getTable().setEnableBusyIndicator(true);
            var oFilterBar = new sap.ui.comp.filterbar.FilterBar({
                advancedMode: true,
                filterBarExpanded: true,
                showGoOnFB: !sap.ui.Device.system.phone,
                filterGroupItems: [
                    new sap.ui.comp.filterbar.FilterGroupItem(
                        {
                            groupTitle: 'gt1',
                            groupName: 'gn1',
                            name: 'McName1',
                            label: sSurname,
                            control: new sap.m.Input(
                                {
                                    change: function () {
                                        oFilterBar.fireSearch();
                                    }
                                }
                            )
                        }
                    ),
                    new sap.ui.comp.filterbar.FilterGroupItem(
                        {
                            groupTitle: 'gt1',
                            groupName: 'gn1',
                            name: 'McName2',
                            label: sFirstName,
                            control: new sap.m.Input(
                                {
                                    change: function () {
                                        oFilterBar.fireSearch();
                                    }
                                }
                            )
                        }
                    ),
                ],
                search: function (e) {
                    var sMcName1 = e.getSource().getAggregation('filterGroupItems')[0].getControl().getValue();
                    var sMcName2 = e.getSource().getAggregation('filterGroupItems')[1].getControl().getValue();
                    var aFilters = [];
                    var oFilter;
                    if (sMcName1 !== undefined && sMcName1 !== '') {
                        oFilter = new sap.ui.model.Filter('McName1', sap.ui.model.FilterOperator.EQ, sMcName1,);
                        aFilters.push(oFilter);
                    }
                    if (sMcName2 !== undefined && sMcName2 !== '') {
                        oFilter = new sap.ui.model.Filter('McName2', sap.ui.model.FilterOperator.EQ, sMcName2,);
                        aFilters.push(oFilter);
                    }
                    vHDialog.getTable().bindRows({ path: '/BPValueHelpSet', filters: aFilters });
                    vHDialog.update();
                }
            });
            vHDialog.setFilterBar(oFilterBar);
            vHDialog.open();
        },
        onValueHelp: function (oEvent) {
            var that = this;
            const oResourceBundle = this.getView().getModel("i18n").getResourceBundle();
            var i = this;
            var oModel = this.getView().getModel();
            this.aKeys = ['VhKey', 'VhName'];
            var s = oEvent.getSource();
            var aFilters = [];
            var sfiltertype = s.getId().replace('EditInput', 'EditLabel');
            if (sfiltertype.includes("DP")) {
                sfiltertype = "DPMultiInput";
                var type = "DECISION_ID";
                var r = oResourceBundle.getText('FilterDP');
                var u = oResourceBundle.getText('filter.desc');
            } else if (sfiltertype.includes("Status")) {
                sfiltertype = "StatusMultiInput";
                var type = "STATUS";
                var r = oResourceBundle.getText('FilterStatus');
                var u = oResourceBundle.getText('filter.desc');
            } else if (sfiltertype.includes("Region")) {
                sfiltertype = "RegionMultiInput";
                var type = "YPSB_CEC_REGION_CLUSTER";
                var r = oResourceBundle.getText('FilterRegion');
                var u = oResourceBundle.getText('filter.desc');
            }
            var l = r;
            jQuery.sap.require('sap.ui.comp.valuehelpdialog.ValueHelpDialog');
            var vHDialog = new sap.ui.comp.valuehelpdialog.ValueHelpDialog({
                title: l,
                supportMultiselect: false,
                supportRanges: false,
                supportRangesOnly: false,
                key: i.aKeys[0],
                descriptionKey: i.aKeys[1],
                stretch: sap.ui.Device.system.phone,
                ok: function (e) {
                    var a = e.getParameter('tokens');
                    var selectedData = [];
                    a.forEach(function (index, i) {
                        var customData = a[i].getAggregation("customData");
                        if (customData) {
                            var customData0 = customData[0];
                            if (customData0) {
                                var value = customData0.getProperty("value");
                                if (value) {
                                    selectedData.push({ sTextWithoutKey: value.VhName, attr1: value.VhKey });
                                }
                            }
                        }
                    });
                    var oView = that.getView();
                    var oMultiInput = oView.byId(sfiltertype);
                    selectedData.forEach(function (i) {
                        oMultiInput.setTokens([new Token(
                            { text: i.sTextWithoutKey, key: i.attr1 }
                        )]);
                    });
                    vHDialog.close();
                    //   that._retrieveData();
                    that.onTokenChange();
                },
                cancel: function (e) {
                    vHDialog.close();
                },
                afterClose: function () {
                    vHDialog.destroy();
                }
            });
            var f = new sap.ui.model.json.JSONModel();
            f.setData({
                cols: [// {
                    // label: r,
                    // template: 'VhKey'
                    // },
                    {
                        label: u,
                        template: 'VhName'
                    }
                ]
            });
            vHDialog.getTable().setModel(f, 'columns');
            vHDialog.setModel(oModel);
            vHDialog.getTable().setModel(oModel);
            vHDialog.getTable().setEnableBusyIndicator(true);

            var I = new sap.ui.comp.filterbar.FilterBar({
                advancedMode: true,
                filterBarExpanded: true,
                showGoOnFB: !sap.ui.Device.system.phone,
                filterGroupItems: [
                    new sap.ui.comp.filterbar.FilterGroupItem(
                        {
                            groupTitle: 'gt1',
                            groupName: 'gn1',
                            name: 'VhName',
                            label: r,
                            control: new sap.m.Input(
                                {
                                    change: function (e) {
                                        I.fireSearch();
                                    }
                                }
                            )
                        }
                    ),
                ],
                search: function (e) {
                    var t = e.getSource().getAggregation('filterGroupItems')[0].getControl().getValue();
                    var oFilter = [];
                    var s;
                    if (t !== undefined && t !== '') {
                        s = new sap.ui.model.Filter('VhName', sap.ui.model.FilterOperator.EQ, t);
                        oFilter.push(s);
                    }
                    oFilter.push(new sap.ui.model.Filter('FieldName', sap.ui.model.FilterOperator.EQ, type));
                    vHDialog.getTable().bindRows({ path: '/ValueHelpSet', filters: oFilter });
                    vHDialog.update();
                }
            });
            vHDialog.setFilterBar(I);
            vHDialog.open();

        },
        onWorkFlowTrigger: function (oEvent) {
            const oModel = this.getView().getModel();
            let that = this;
            let sButtonId = oEvent.getSource().getId()
            var sPath = parseInt(oEvent.getSource().oPropagatedProperties.oBindingContexts.ItemListModel.sPath.split("/")[2]);
            var ItemGuid = this.getView().getModel('ItemListModel').getProperty('/ItemList')[sPath].ItemGuid;
            let BoardAP = this.getView().getModel('ItemListModel').getProperty('/ItemList')[sPath].BoardAp;
            //  let BoardAP = false;
            this.getModel('masterView').setProperty('/busy', true);
            const urlParams = {
                ItemGuid: ItemGuid,
                BoardAP: BoardAP
            };
            oModel.callFunction('/TriggerWorkflow', {
                method: 'GET',
                urlParameters: urlParams,
                success: function (oData) {
                    if (oData.Approved != true) {
                        that.showErrorMessageText({
                            text: oData.Message,
                            details: '',
                            fnCallback: ''
                        });
                    } else {
                        MessageToast.show(that.getResourceBundle().getText('TriggerWF'));
                        that.getView().byId(sButtonId).setEnabled(false);
                        that._retrieveData();
                    }
                    that.getModel('masterView').setProperty('/busy', false);
                },
                error: (oError) => {
                    that.showErrorMessage(oError);
                    that.getModel('masterView').setProperty('/busy', false);
                }
            });
        },
        _applyFilterSearch: function () {
            var aFilters = this._oListFilterState.aSearch.concat(this._oListFilterState.aFilter),
                oViewModel = this.getModel('masterView');
            this._oList.getBinding('items').filter(aFilters, 'Application');
            // changes the noDataText of the list in case there are no filter results
            if (aFilters.length !== 0) {
                oViewModel.setProperty('/noDataText', this.getResourceBundle().getText('masterListNoDataWithFilterOrSearchText'),);
            } else if (this._oListFilterState.aSearch.length > 0) { // only reset the no data text to default when no new search was triggered
                oViewModel.setProperty('/noDataText', this.getResourceBundle().getText('masterListNoDataText'),);
            }
        },

        /**
             * Internal helper method that sets the filter bar visibility property and the label's caption to be shown
             * @param {string} sFilterBarText the selected filter value
             * @private
             */
        _updateFilterBar: function (sFilterBarText) {
            var oViewModel = this.getModel('masterView');
            oViewModel.setProperty('/isFilterBarVisible', this._oListFilterState.aFilter.length > 0);
            oViewModel.setProperty('/filterBarLabel', this.getResourceBundle().getText('masterFilterBarText', [sFilterBarText]),);
        },
        onLiveSearch: function (oEvent) {
            var aFilters = [];

            if (oEvent.getId() === "liveChange") {
                var sQuery = oEvent.getParameter("newValue");
                if (sQuery && sQuery.length > 0) {
                    if (oEvent.getParameters().id.includes("Name")) {
                        var filter = new Filter([
                            new Filter("ItemName", sap.ui.model.FilterOperator.Contains, sQuery),
                        ], false);
                    } else {
                        var filter = new Filter([new Filter("ItemId", sap.ui.model.FilterOperator.Contains, sQuery)], false);
                    } aFilters.push(filter);
                }
            }

            var aTableData = this.getView().byId("table");
            var binding = aTableData.getBinding("items");
            binding.filter(aFilters);

            oEvent.reset();
        },
        handleSortButtonPressed: function (oEvent) {
            var oDialog = this.createViewSettingsDialog("yppmapprovalwf.view.SortDialog");
            this.getView().addDependent(oDialog);
            oDialog.open();
        },
        handleSortDialogConfirm: function (oEvent) {
            var oTable = this.byId("table"),
                mParams = oEvent.getParameters(),
                oBinding = oTable.getBinding("items"),
                sPath,
                bDescending,
                aSorters = [];
            sPath = mParams.sortItem.getKey();
            bDescending = mParams.sortDescending;

            // Check if the field is configured to be visible on the Dashboard Table
            // Get all columns ->
            var vSortPossible = false;
            var oColumns = this.getView().byId("table").getColumns();
            var vIdSort = mParams.sortItem.getText();
            // Loop at all Columns
            for (var i = 0; i < oColumns.length; i++) {
                var vId = oColumns[i].getHeader().getText();
                if (vId === vIdSort) {
                    // Field exists in dashboard & sorting is possible
                    vSortPossible = true;
                }
            }

            if (vSortPossible === false) {
                MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("errorFieldNotConf"));
            }


            aSorters.push(new Sorter(sPath, bDescending));


            // apply the selected sort and group settings
            oBinding.sort(aSorters);
        },
        // Create Dialog
        createViewSettingsDialog: function (sDialogFragmentName) {
            var oDialog = this._mViewSettingsDialogs[sDialogFragmentName];

            if (!oDialog) {
                oDialog = sap.ui.xmlfragment(sDialogFragmentName, this);
                this._mViewSettingsDialogs[sDialogFragmentName] = oDialog;

                if (Device.system.desktop) {
                    oDialog.addStyleClass("sapUiSizeCompact");
                }
            }
            return oDialog;
        },
        onTokenChange: function (oEvent) {
            var that = this;

            var aTableData = this.getView().byId("table");
            var binding = aTableData.getBinding("items");
            var aFilters = this._getFilters();
            binding.filter(aFilters);


            if (oEvent.getParameters().type === "removed" || aFilters.aFilters.length === 0) {
                aFilters = [];
                var aTableData = this.getView().byId("table");
                var binding = aTableData.getBinding("items");
                binding.filter(aFilters);
            }
            // this._retrieveData();
            /* var inputobject =  oEvent.getSource();
             inputobject.addEventDelegate({
               onAfterRendering: function () { 
                   that._retrieveData();
               }
           }, inputobject);*/
        },
        //************************************************************************************ */
        /*direct APPROVAL without a workitem
        onManualWorkFlowTrigger: function (oEvent) {
            let ItemListSet = this.getView().getModel("ItemListModel").getProperty("/ItemList");
            let currentItem = oEvent.getSource().getParent().getBindingContextPath().split("/")[2];
            let ItemGuid = ItemListSet[currentItem].ItemGuid;
            let QgId = ItemListSet[currentItem].QgId;
            const masterView = this.getView().getModel("masterView");
            masterView.setProperty("/TempGuid",ItemGuid)
            masterView.setProperty("/TempQgId",QgId)
            if (!this.ManualWF) {
                this.ManualWF = sap.ui.xmlfragment("yppmapprovalwf.view.ManualWF", this);
                this.getView().addDependent(this.ManualWF);
            }
            this.ManualWF.open();
        },
        oncloseManualWF:function(){
            this.closeManualWF();
        },
        closeManualWF: function () {
            this.ManualWF.close();
            this.ManualWF.destroyContent();
            this.ManualWF.destroy();
            this.ManualWF = null;
        },*/
        //************************************************************************************* */
        onStatusChange(oEvent){
           /* if(oEvent.getSource().getSelectedKey()==="PSB05"){
                sap.ui.getCore().byId("idLabelReason").setVisible(true);
                sap.ui.getCore().byId("idReason").setVisible(true);
            }else{
                sap.ui.getCore().byId("idLabelReason").setVisible(false);
                sap.ui.getCore().byId("idReason").setVisible(false);
            }*/
        },
        onManualWorkFlowTrigger: function (oEvent) {
            let that = this;
            var oViewModel = this.getView().getModel('masterView');
            var oModel = this.getView().getModel();
            //let ApproveData = oViewModel.getProperty("/ManualWF")
            let ItemListSet = this.getView().getModel("ItemListModel").getProperty("/ItemList");
            let currentItem = oEvent.getSource().getParent().getBindingContextPath().split("/")[2];
            let ItemGuid = ItemListSet[currentItem].ItemGuid;
           /* if(ApproveData.Decision === undefined){
                this.showErrorMessageText({
                    text: that.getResourceBundle().getText('TriggerManualWFError'),
                    details: '',
                    fnCallback: ''
                });
            }*/
           // let vItemGuid = oViewModel.getProperty("/TempGuid")
           // let vQgId = oViewModel.getProperty("/TempQgId")
           /* if(ApproveData.Reason===undefined){
                ApproveData.Reason = "";
            }*/
            const urlParams = {
                ItemGuid: ItemGuid,
                Status: 'PSB08',
                QgId: '',
                Reason: '',
            };

            // if (appViewModel.getProperty("/ItemName") === undefined) {
            oModel.callFunction("/ManualTriggerWorkflow", {
                method: 'GET',
                urlParameters: urlParams,
                success: function (oData, oResponse) {
                    if (oData.Approved != true) {
                        that.showErrorMessageText({
                            text: oData.Message,
                            details: '',
                            fnCallback: ''
                        });
                    }else{
                    //that.closeManualWF();
                    MessageToast.show(that.getResourceBundle().getText('TriggerManualWF'));
                    //that.getView().byId(sButtonId).setEnabled(false);
                    that._retrieveData();
                    //oViewModel.setProperty("/TempGuid","");
                    //oViewModel.setProperty("/ManualWF",[]);
                    }  
                },
                error: function (oResponse) { }
            });
        },
        onCancelWorkflow: function (oEvent) {
            let that = this;
            var oModel = this.getView().getModel();
            let ItemListSet = this.getView().getModel("ItemListModel").getProperty("/ItemList");
            let currentItem = oEvent.getSource().getParent().getBindingContextPath().split("/")[2];
            let ItemGuid = ItemListSet[currentItem].ItemGuid;
            const urlParams = {
                ItemGuid: ItemGuid
            };

            // if (appViewModel.getProperty("/ItemName") === undefined) {
            oModel.callFunction("/CancelWorkflow", {
                method: 'GET',
                urlParameters: urlParams,
                success: function (oData, oResponse) {
                    if (oData.Approved != true) {
                        that.showErrorMessageText({
                            text: oData.Message,
                            details: '',
                            fnCallback: ''
                        });
                    }else{
                    //that.closeManualWF();
                    MessageToast.show(that.getResourceBundle().getText('CancelWF'));
                    //that.getView().byId(sButtonId).setEnabled(false);
                    that._retrieveData();
                    //oViewModel.setProperty("/TempGuid","");
                    //oViewModel.setProperty("/ManualWF",[]);
                    }  
                },
                error: function (oResponse) { }
            });
        },

    });
},);


