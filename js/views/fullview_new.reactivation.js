(function ($) {
    'use strict';

    // Ensure global App namespace exists
    window.App = window.App || {};

    App.editMode = false;
    App.initialUpdatesCount = 2;
    App.discardWhenRequestableIsUndone = true;
    App.updateFields = [
        { id: "rf21", iType: "if21", label: "For sale from", tab: "overview", comment: "", timeline: "time_if21", review: true, reviewDone: true, requestable: false },
        { id: "rf22", iType: "if22", label: "For sale till", tab: "overview", comment: "", timeline: "time_if22", review: true, reviewDone: true, requestable: false },
        { id: "rf3", iType: "if3", label: "Item set", tab: "pLogistics", comment: "", timeline: "time_if3", review: true, reviewDone: false, requestable: false, initValue: "002" },
        { id: "rf4", iType: "if4", label: "Dangerous Symbols (GHS)", tab: "pCodes", comment: "", timeline: "time_if4", review: true, reviewDone: false, requestable: false },
        { id: "rf5", iType: "if5", label: "Number of components (Offer)", tab: "pLinks", comment: "", timeline: "time_if5", review: false, reviewDone: false, requestable: true, initValue: "210" },
        { id: "rf6", iType: "if6", label: "Implantation guidelines (French)", tab: "pStore", comment: "", timeline: "time_if6", review: false, reviewDone: false, requestable: true },
        { id: "rf10", iType: "if10", label: "Product number used by Supplier (0010002878)", tab: "pPurchasing", comment: "", timeline: "time_if10", review: false, reviewDone: false, requestable: false, initValue: "9876543210001263" },
    ];

    // Module for handling Update logic in Full view details panel for Reactivation
    var FVUpdateStepSpecific = {
        showError: true,

        /**
         * Prepare initial field values and status classes before storing original values
         */
        prepareFields: function () {
            // Show reactivation-only sections in overview and pLogistics
            $(".reactivation-only").show();
            $("#pLogistics #section3").attr("id", "section4");
            $("#pLogistics #section4").last().attr("id", "section5");
            $("#pLogistics #section_replenishment_react").attr("id", "section3");

            // Set values and classes matching pim_prodfullview_details_reactivation_s1.html
            $("#overview #f1").val("15/03/2024");
            $("#f21").val("15/02/2024").addClass("changed");
            $("#f22").val("31/12/9999").addClass("changed");
            $("#pUoM #f2").val("324,105");
            $("#f3").val("002");
            $("#f5").val("210");
            $("#f10").val("9876543210001263");
        },

        /**
         * Initializes the Update logic in Full view details panel for Reactivation module.
         * Sets up event handlers
         */
        initialize: function () {
            //all readonly by default    
            App.updateFields.forEach(field => {
                if (!field.review && !field.requestable) {
                    let fieldId = "#" + field.id.replace("r", "");
                    $(fieldId).removeAttr("readonly");
                    $(fieldId).removeAttr("disabled");
                    $(fieldId + " input[type='checkbox']").removeAttr("disabled");
                }
            });
        },
        /**
         * Show or hide action buttons
         */
        showOrHideActionButtons: function () {
            if (App.fieldObject.review) {
                $("#btnDiscard").hide();
                $("#btnRequest").hide();

                if (App.fieldObject.reviewDone) {
                    if (App.fieldObject.id === "rf21" || App.fieldObject.id === "rf22") {
                        $("#btnUndo").hide();
                    } else {
                        $("#btnUndo").show();
                    }
                    $("#btnApprove").hide();
                    $("#btnReject").hide();
                    $(".rComment").hide();
                } else {
                    $("#btnUndo").hide();
                    $("#btnApprove").show();
                    $("#btnReject").show();
                    $(".rComment").show();
                }
            } else if (!App.fieldObject.review && !App.fieldObject.reviewDone) {
                $("#btnDiscard").show();
                $("#btnApprove").hide();
                $("#btnReject").hide();
                $("#btnUndo").hide();
                $(".rComment").show();

                if (App.fieldObject.requestable) {
                    $("#btnRequest").show();
                } else {
                    $("#btnRequest").hide();
                }

            } else {
                //update request raised
                $("#btnDiscard").hide();
                $("#btnApprove").hide();
                $("#btnReject").hide();
                $("#btnUndo").show();
                $(".rComment").hide();
                $("#btnRequest").hide();
            }
        },
        /** 
         * Handle field value updates
         */
        doOnFieldValueUpdated: function (input) {
            App.FVUpdate.doOnFieldValueUpdated(input);
        },
        /**
         * Return true if timeline should be displayed
         */
        displayTimeline: function () {
            return Boolean(App.fieldObject && App.fieldObject.timeline);
        },
        /**
         * Show BER status and errors
         */
        showBERStatusError: function () {
            if (this.showError) {
                $("#btnBerError").show();
                $("#btnBerError").click();
                this.showError = false;
            } else {
                $("#btnBerError").hide();
            }
        },
    };

    App.FVUpdateStepSpecific = FVUpdateStepSpecific;

})(jQuery);
