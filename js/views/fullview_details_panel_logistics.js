(function ($) {
    'use strict';

    // Ensure global App namespace exists
    window.App = window.App || {};

    // Module for handling Logistics data logic in Product Creation / Full view
    var FVLogistics = {
        /**
         * Initializes the Logistics data module.
         * Sets up event handlers
         */
        initialize: function () {
            $("#txtDCId").off("click.logistics").on("click.logistics", function () {
                FVLogistics.switchDCFromDLLtoDSView();
            });

            this.initShelfLifeHandlers();
        },

        /**
         * Initializes Unlimited Shelf Life toggle and Allowed Percentage calculation
         */
        initShelfLifeHandlers: function () {
            var $panel = $("#pLogistics");
            var $chkUsl = $panel.find("#chkUsl");
            var $tsl = $panel.find('input[name="tsl"]');
            var $rsl = $panel.find('input[name="rsl"]');
            var $res = $panel.find('input[name="res"]');

            if (!$res.length) {
                return;
            }

            // Allowed Percentage of Shelf Life on Reception is always calculated and read-only
            $res.prop("readonly", true).prop("disabled", true);

            $chkUsl.off("change.shelfLife").on("change.shelfLife", function () {
                FVLogistics.onUnlimitedShelfLifeChange();
            });

            $tsl.off("input.shelfLife change.shelfLife").on("input.shelfLife change.shelfLife", function () {
                FVLogistics.calculateShelfLifePercentage();
            });

            $rsl.off("input.shelfLife change.shelfLife").on("input.shelfLife change.shelfLife", function () {
                FVLogistics.calculateShelfLifePercentage();
            });

            if ($chkUsl.is(":checked")) {
                this.onUnlimitedShelfLifeChange();
            } else {
                this.calculateShelfLifePercentage();
            }
        },

        /**
         * Handles "Unlimited Shelf Life" checkbox toggle
         */
        onUnlimitedShelfLifeChange: function () {
            var $panel = $("#pLogistics");
            var isUnlimited = $panel.find("#chkUsl").is(":checked");
            var $tsl = $panel.find('input[name="tsl"]');
            var $rsl = $panel.find('input[name="rsl"]');

            if (isUnlimited) {
                $tsl.val("9999").prop("disabled", true).prop("readonly", true);
                $rsl.val("").prop("disabled", true).prop("readonly", true);
            } else {
                $tsl.val("").prop("disabled", false).prop("readonly", false).removeAttr("disabled").removeAttr("readonly");
                $rsl.prop("disabled", false).prop("readonly", false).removeAttr("disabled").removeAttr("readonly");
            }

            this.calculateShelfLifePercentage();
        },

        /**
         * Calculates "Allowed Percentage of Shelf Life on Reception" = (rsl / tsl) * 100
         * Returns 0 when Total Shelf Life is 0 or empty/invalid.
         */
        calculateShelfLifePercentage: function () {
            var $panel = $("#pLogistics");
            var $tsl = $panel.find('input[name="tsl"]');
            var $rsl = $panel.find('input[name="rsl"]');
            var $res = $panel.find('input[name="res"]');

            var tslVal = parseFloat(String($tsl.val() || "").replace(",", ".").trim());
            var rslVal = parseFloat(String($rsl.val() || "").replace(",", ".").trim());

            if (isNaN(tslVal) || tslVal === 0) {
                $res.val("0");
                return;
            }

            if (isNaN(rslVal) || rslVal === 0) {
                $res.val("0");
                return;
            }

            var percentage = (rslVal / tslVal) * 100;
            $res.val(percentage === 0 ? "0" : percentage.toFixed(2));
        },

        /**
         * Switch DC from DLL to DS view
         */
        switchDCFromDLLtoDSView: function () {
            if ($(".dc-dll").is(":visible")) {
                $(".dc-dll").hide();
                $(".dc-ds").show();
            } else {
                $(".dc-dll").show();
                $(".dc-ds").hide();
            }
        }
    };

    App.FVLogistics = FVLogistics;

})(jQuery);