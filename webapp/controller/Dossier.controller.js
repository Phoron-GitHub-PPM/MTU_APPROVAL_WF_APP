sap.ui.define([
	'./BaseController',
	'sap/ui/model/json/JSONModel',
	'sap/m/Dialog',
	'sap/ui/unified/FileUploader',
	'sap/ui/unified/FileUploaderParameter',
	'sap/m/UploadCollectionParameter',
	'sap/m/Button',
	'sap/m/ButtonType',
	'sap/m/MessageBox',
	"sap/ui/richtexteditor/RichTextEditor",
	'sap/m/MessageToast',
	"sap/m/Text",
	'sap/m/Token',
	"sap/m/FeedListItem",
	"sap/m/VBox",
	"sap/m/IconTabFilter",
	"../model/formatter",
	"sap/ui/model/type/Date",
], function (BaseController, JSONModel, Dialog, FileUploader, FileUploaderParameter, UploadCollectionParameter, Button, ButtonType, MessageBox, RTE, MessageToast, Text, Token, FeedListItem, VBox, IconTabFilter, formatter, DateType) {
	'use strict';

	return BaseController.extend('yppmapprovalwf.controller.Dossier', {
		formatter: formatter,
		/* =========================================================== */
		/* lifecycle methods                                           */
		/* =========================================================== */

		onInit: function () {
			// Model used to manipulate control states. The chosen values make sure,
			// detail page is busy indication immediately so there is no break in
			// between the busy indication for loading the view's meta data
			var oViewModel = new JSONModel({
				busy: false,
				delay: 0,
				noData: true,
			});

			this.getRouter().getRoute('object').attachPatternMatched(this._onObjectMatched, this);

			this.setModel(oViewModel, 'detailView');
			this.oUploadCollection = this.byId("UploadCollection");
			this.oBreadcrumbs = this.byId("breadcrumbs");

			// Model initialisieren
			var oAttachmentModel = new JSONModel({
				history: [],
				currentLocationText: "Attachments",
				currentItemsPath: "/items",
				items: [] // wird dynamisch befüllt
			});
			this.setModel(oAttachmentModel,'AttachmentModel');
			this.oAttachmentModel = oAttachmentModel

			/*	this.getOwnerComponent()
					.getModel()
					.metadataLoaded()
					.then(this._onMetadataLoaded.bind(this));*/

			//Set DatePicker format to start on Monday
			sap.ui.core.LocaleData.getInstance(
				sap.ui.getCore().getConfiguration().getFormatSettings().getFormatLocale()
			).mData['weekData-firstDay'] = 1;
		},

		onAfterRendering: function () {

		},

		_onObjectMatched: function (oEvent) {
			this.getView().byId('iconTabBar').setSelectedKey('Questions');
			let sObjectId = oEvent.getParameter('arguments').objectId;
			sObjectId = sObjectId.replaceAll("-", "/");
			let aFilters = [];
			aFilters.push(new sap.ui.model.Filter('ProjectId', 'EQ', sObjectId));
			let status = oEvent.getParameter('arguments').qgateId;
			//status = status.replaceAll("QG0","");
			aFilters.push(new sap.ui.model.Filter('QgId', 'EQ', status));
			this.aFilters = aFilters
			this.retrieveData(aFilters);
		},

		retrieveData: function (aFilters) {
			let that = this;
			let noAnswers = 0;
			let YesAnswers = 0;
			let Approved = 0;
			let Rejected = 0;
			let Pending = 0;
			let maxVersion;
			const oModel = this.getView().getModel();
			const attributesModel = this.getView().getModel('localModel');
			const detailViewModel = this.getView().getModel('detailView')
			this.onDestroyTabContent();
			attributesModel.setProperty('/BoardApproval', false);
			attributesModel.setProperty('/DiscussionSet', []);
			//Read item attributes from backend
			detailViewModel.setProperty('/busy', true);
			oModel.read('/ApproverListSet', {
				filters: aFilters,
				success: (oData, _response) => {
					attributesModel.setProperty('/ApproverListSet', oData.results);
					maxVersion = Math.max(...oData.results.map(e => e.Counter));
					if (maxVersion < 10) {
						maxVersion = "0" + maxVersion
					} else {
						maxVersion = "" + maxVersion
					}
					oData.results.forEach(element => {
						if (element.Counter === maxVersion) {
							if (element.Decision === 'Rejected') {
								Rejected++;
							} else if (element.Decision === '') {
								Pending++;
							} else if(element.Decision.includes("Approved")) {
								Approved++;
							}
						}
					});
					attributesModel.setProperty('/QGateAppr', Approved + "/" + Rejected + "/" + Pending);
					Approved = 0;
					Rejected = 0;
					Pending = 0;
					detailViewModel.setProperty('/busy', false);
				},
				error: (oError) => {
					that.showErrorMessage(oError);
					detailViewModel.setProperty('/busy', false);
				},
			});
			oModel.read('/BoardApproverListSet', {
				filters: aFilters,
				success: (oData, _response) => {
					if (oData.results.length != 0) {
						attributesModel.setProperty('/BoardApproval', true);
						attributesModel.setProperty('/BoardApproverListSet', oData.results);
						maxVersion = Math.max(...oData.results.map(e => e.Counter));
						if (maxVersion < 10) {
							maxVersion = "0" + maxVersion
						} else {
							maxVersion = "" + maxVersion
						}
						oData.results.forEach(element => {
							if (element.Counter === maxVersion) {
								if (element.Decision === 'Rejected') {
									Rejected++;
								} else if (element.Decision === '') {
									Pending++;
								} else if(element.Decision.includes("Approved")){
									Approved++;
								}
							}
						});
						attributesModel.setProperty('/QGateBoardAppr', Approved + "/" + Rejected + "/" + Pending);
						Approved = 0;
						Rejected = 0;
						Pending = 0;
						detailViewModel.setProperty('/busy', false);
					}
				},
				error: (oError) => {
					that.showErrorMessage(oError);
					detailViewModel.setProperty('/busy', false);
				},
			});
			oModel.read('/DiscussionSet', {
				filters: aFilters,
				success: (oData, _response) => {
					attributesModel.setProperty('/DiscussionSet', oData.results);
					var oTabBar = that.byId("tabdiscussion"); // Tab für Diskussion holen
					var oContent = that._createDiscussionContent(oData.results); // Methode zum Erstellen des Contents
					// Füge den erstellten Content zum Tab hinzu
					oTabBar.addContent(oContent);
					detailViewModel.setProperty('/busy', false);
				},
				error: (oError) => {
					that.showErrorMessage(oError);
					detailViewModel.setProperty('/busy', false);
				},
			});
			oModel.read('/QGateQuestionSet', {
				filters: aFilters,
				success: (oData, _response) => {
					attributesModel.setProperty('/QGateQuestionSet', oData.results);
					maxVersion = Math.max(...oData.results.map(e => e.Counter));
					if (maxVersion < 10) {
						maxVersion = "0" + maxVersion
					} else {
						maxVersion = "" + maxVersion
					}
					oData.results.forEach(element => {
						if (element.Counter === maxVersion) {
							if (element.Answer === 'Yes') {
								YesAnswers++;
							} else if (element.Answer === 'No') {
								noAnswers++;
							}
						}
					});
					attributesModel.setProperty('/HeaderQGateQuest', YesAnswers + "/" + noAnswers);
					detailViewModel.setProperty('/busy', false);
				},
				error: (oError) => {
					that.showErrorMessage(oError);
					detailViewModel.setProperty('/busy', false);
				},
			});
				
		},
		onSwitch: function(oEvent){
			let aFilters = this.aFilters;
			const oModel = this.getView().getModel();
			const attributesModel = this.getView().getModel('localModel');
			const detailViewModel = this.getView().getModel('detailView');
			let that = this;
			if(oEvent.getSource().getSelectedKey() === 'Attachments'){
				detailViewModel.setProperty('/busy', true);
				oModel.read('/AttachmentsSet', {
				filters: aFilters,
				success: (oData, _response) => {
					attributesModel.setProperty('/AttachmentsSet', oData.results);
					const oStructured = that._buildFolderHierarchy(oData.results);
					that.oAttachmentModel.setData(oStructured);
					that.bindUploadCollectionItems("/items");
					detailViewModel.setProperty('/busy', false);
				},
				error: (oError) => {
					that.showErrorMessage(oError);
					detailViewModel.setProperty('/busy', false);
				},
			});	
			}
		},
		_buildFolderHierarchy: function (aFlatData) {
			const buildFile = (oFile) => ({
				documentId: oFile.ObjectId,
				fileName: oFile.Name,
				mimeType: oFile.MimeType,
				url: "data:" + oFile.MimeType + ";base64," + oFile.DocBase64,
				size: oFile.Size,
				version: oFile.Version,
				type: "file"
			});

			//  Gruppieren nach Type (z. B. Approval, SteerCo)
			const groupedByType = {};
			aFlatData.forEach(f => {
				const sType = f.Type || "General";
				if (!groupedByType[sType]) groupedByType[sType] = [];
				groupedByType[sType].push(f);
			});

			const aAllTypes = Object.keys(groupedByType);
			const bMultipleTypes = aAllTypes.length > 1;
			const aRootItems = [];

			aAllTypes.forEach(sType => {
				const aFiles = groupedByType[sType];

				//  Nach Version gruppieren
				const groupedByVersion = {};
				aFiles.forEach(f => {
					const sVer = "Version " + f.Version;
					if (!groupedByVersion[sVer]) groupedByVersion[sVer] = [];
					groupedByVersion[sVer].push(f);
				});

				//  Versionsordner erzeugen
				const aVersionFolders = Object.keys(groupedByVersion).map(ver => ({
					documentId: sType + "_" + ver,
					fileName: ver,
					type: "folder",
					items: groupedByVersion[ver].map(buildFile)
				}));

				//  Wenn mehrere Typen vorhanden → Typ als Top-Folder
				if (bMultipleTypes) {
					aRootItems.push({
						documentId: sType,
						fileName: sType,
						type: "folder",
						items: aVersionFolders
					});
				} else {
					// Nur 1 Typ → Versions direkt an Root hängen
					aRootItems.push(...aVersionFolders);
				}
			});

			return {
				history: [],
				currentLocationText: "Attachments",
				currentItemsPath: "/items",
				items: aRootItems
			};
		},

		bindUploadCollectionItems: function (sPath) {
			this.oUploadCollection.setModel(this.oAttachmentModel, "AttachmentModel");

			const v = this.oAttachmentModel.getProperty(sPath);
			const aItems = Array.isArray(v) ? v : (v && v.items) || [];

			this._setCollectionItems(aItems, sPath);
			this.oAttachmentModel.setProperty("/currentItemsPath", sPath);
			this._updateBreadcrumbCount(aItems.length);
		},

		/**
		 * Erzeugt dynamisch die Items in der UploadCollection
		 */
		_setCollectionItems: function (aItems, sParentPath) {
			const oUC = this.oUploadCollection;
			oUC.removeAllItems();

			aItems.forEach((oItemData, iIndex) => {
				const oItem = new sap.m.UploadCollectionItem({
					documentId: oItemData.documentId,
					fileName: oItemData.fileName,
					mimeType: oItemData.mimeType,
					url: oItemData.url,
					visibleEdit: false,
					visibleDelete: false
				});

				//  BindingContext korrekt setzen
				oItem.setModel(this.oAttachmentModel, "AttachmentModel");
				const sItemPath = sParentPath + "/" + iIndex;
				const oCtx = this.oAttachmentModel.createBindingContext(sItemPath);
				oItem.setBindingContext(oCtx, "AttachmentModel");

				if (oItemData.type === "folder") {
					oItem.setAriaLabelForPicture("Folder");
					oItem.attachPress(this.onFolderPress, this);
				} else {
					oItem.attachPress(this.onItemPress, this);
				}

				oUC.addItem(oItem);
			});
		},

		onFolderPress: function (oEvent) {
		const oContext = oEvent.getSource().getBindingContext("AttachmentModel");
		if (!oContext) {
			console.warn("Kein Kontext für FolderPress");
			return;
		}

		const aSubItems = oContext.getProperty("items");
		if (aSubItems && aSubItems.length > 0) {
			const sChildItemsPath = oContext.getPath() + "/items";
			const sCurrentItemsPath = this.oAttachmentModel.getProperty("/currentItemsPath");
			const aHistory = this.oAttachmentModel.getProperty("/history") || [];

			aHistory.push({
				name: this.oAttachmentModel.getProperty("/currentLocationText").replace(/\s\([0-9]*\)$/, ""),
				path: sCurrentItemsPath
			});

			this.oAttachmentModel.setProperty("/history", aHistory);
			this.bindUploadCollectionItems(sChildItemsPath);

			const sFolderName = oContext.getProperty("fileName");
			this.oAttachmentModel.setProperty("/currentLocationText", sFolderName);
		}
	},

	/**
	 * Klick auf Breadcrumb – navigiert zurück
	 */
	onBreadcrumbPress: function (oEvent) {
		const oLink = oEvent.getSource();
		const iIndex = this.oBreadcrumbs.indexOfLink(oLink);
		const aHistory = this.oAttachmentModel.getProperty("/history") || [];

		if (iIndex < 0 || !aHistory[iIndex]) return;

		const sTargetItemsPath = aHistory[iIndex].path;
		this.bindUploadCollectionItems(sTargetItemsPath);

		aHistory.splice(iIndex);
		this.oAttachmentModel.setProperty("/history", aHistory);
		this.oAttachmentModel.setProperty("/currentLocationText", oLink.getText());
	},


		onItemPress: function (oEvent) {
		const sUrl = oEvent.getSource().mProperties.url
		if (sUrl) {
			const link = document.createElement("a");
			link.href = sUrl;
			link.download = oEvent.getSource().mProperties.fileName || "download";
			link.click();
		} else {
			MessageToast.show("Kein Download verfügbar");
		}
		},
		_updateBreadcrumbCount: function (iCount) {
			let sText = this.oAttachmentModel.getProperty("/currentLocationText") || "Attachments";
			sText = sText.replace(/\s\([0-9]*\)$/, "");
			this.oAttachmentModel.setProperty("/currentLocationText", sText + " (" + iCount + ")");
		},
		onDownloadFile: function (oEvent) {
			let Path = oEvent.getSource().getParent().oBindingContexts.localModel.sPath;
			Path = parseInt(oEvent.getSource().getParent().oBindingContexts.localModel.sPath.split("/")[2],10)		
			let oDoc = this.getView().getModel('localModel').getProperty('/AttachmentsSet')[Path]

			if (!oDoc.DocBase64) {
				MessageToast.show("Kein Dateiinhalt verfügbar.");
				return;
			}

			const sUrl = `data:${oDoc.MimeType};base64,${oDoc.DocBase64}`;
			const link = document.createElement("a");
			link.href = sUrl;
			link.download = oDoc.name || "download";
			link.click();
		},

		formatDate: function (sDate) {
			var oDateType = new DateType({ pattern: "dd.MM.yyyy, HH:mm:ss" });
			if (!sDate) return "";
			return oDateType.formatValue(new Date(sDate), "string");
		},
		_createDiscussionContent: function (oContent) {
			// Erstelle den Inhalt für den Tab: VBox mit FeedListItem
			var oList = new sap.m.List({ width: "100%", showSeparators: "Inner" });
			var CounterName = this.getView().getModel('i18n').getResourceBundle().getText('Counter');
			oContent.forEach(aData => {

				oList.addItem(new FeedListItem({
					sender: CounterName + " " + aData.Counter + ": " + aData.Function + ", " + aData.Approver,
					text: "",
					showIcon: false,
					iconDensityAware: true,
					info: "",
					timestamp: ""
				}));
				if (aData.Q1) {
					oList.addItem(new FeedListItem({
						sender: "Question",
						text: aData.Q1,
						showIcon: true,
						iconDensityAware: false,
						icon: "sap-icon://question-mark",
						class: "smallIcon",
						timestamp: this.formatDate(aData.QDate)
					}).addStyleClass("wrapFeed"));
				}
				if (aData.A1) {
					oList.addItem(new FeedListItem({
						sender: "Answer",
						text: aData.A1,
						showIcon: true,
						iconDensityAware: false,
						icon: "sap-icon://message-success",
						class: "smallIcon",
						timestamp: this.formatDate(aData.ADate)
					}).addStyleClass("wrapFeed"));
				}
				// Wenn Frage 2 und Antwort 2 vorhanden sind
				if (aData.Q2) {
					oList.addItem(new FeedListItem({
						sender: "Question",
						text: aData.Q2,
						showIcon: true,
						icon: "sap-icon://question-mark",
						class: "smallIcon"
					}).addStyleClass("wrapFeed"));
				}
				if (aData.A2) {
					oList.addItem(new FeedListItem({
						sender: "Answer",
						text: aData.A2,
						showIcon: true,
						icon: "sap-icon://message-success",
						class: "smallIcon"
					}).addStyleClass("wrapFeed"));
				}
			});
			return oList;
		},

		onDestroyTabContent: function () {
			// Finde das Tab und zerstöre den Inhalt
			var oTabBar = this.byId("tabdiscussion");
			oTabBar.destroyContent()
		}


	})
});
