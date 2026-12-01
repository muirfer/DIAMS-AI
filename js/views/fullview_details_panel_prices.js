(function ($) {
    'use strict';

    // Ensure global App namespace exists
    window.App = window.App || {};

    // Module for handling Prices logic in Full view details panel
    var FVPrices = {
        /**
         * Initializes the Prices module.
         * Sets up event handlers and initializes DataTables.
         */
        initialize: function () {
            this.datatablePDateInit();
            this.datatablePSalesInit();
            this.datatablePSalesHistoryInit();
        },
        /**
         * Initializes the DataTable for the Prices per date main table.
         * Handles table initialization, DOM manipulation, and DataTable configuration.
         */
        datatablePDateInit: function () {
            $('#datatable-pdate').dataTable({
                dom: '<"row"<"col-lg-6"l><"col-lg-6"f>><"table-responsive"t>p',
                aaSorting: [
                    [0, 'asc']
                ]
            });

            $("#datatable-pdate_length").parent().remove();
            $("#datatable-pdate_filter").parent().remove();
            $("#headerPrices").css("width", "20%")
            // $(".dataTables_filter").parent().removeClass("col-lg-6");
            // $(".dataTables_filter").parent().addClass("col-lg-12");
            // $(".dataTables_filter").css("text-align","left")

            $("[data-date='1721260800000']").addClass("hdate");
            $("[data-date='1721692800000']").addClass("hdate");
            $("[data-date='1722124800000']").addClass("hdate");
            $("[data-date='1722384000000']").addClass("hdate");
            $("[data-date='1722729600000']").addClass("hdate");
        },
        /**
         * Initializes the DataTables for the Sales prices details tables (EA and CV carousel items).
         * Handles table initialization, DOM manipulation, and DataTable configuration.
         */
        datatablePSalesInit: function () {
            var salesTables = [
                {
                    tableId: '#datatable-psales',
                    lengthId: '#datatable-psales_length',
                    filterId: '#datatable-psales_filter',
                    searchDivId: '#searchSalesDiv',
                    colPrefix: '#psales_'
                },
                {
                    tableId: '#datatable-psales-2',
                    lengthId: '#datatable-psales-2_length',
                    filterId: '#datatable-psales-2_filter',
                    searchDivId: '#searchSalesDiv2',
                    colPrefix: '#psales2_'
                }
            ];

            salesTables.forEach(function (cfg) {
                if (!$(cfg.tableId).length) {
                    return;
                }

                $(cfg.tableId).dataTable({
                    dom: '<"row"<"col-lg-6"l><"col-lg-6"f>><"table-responsive"t>p'
                });

                $(cfg.lengthId).parent().remove();
                var element = $(cfg.filterId).detach();
                $(cfg.searchDivId).append(element);

                $(cfg.colPrefix + "t1").css("width", "10%");
                $(cfg.colPrefix + "t2").css("width", "40%");
                $(cfg.colPrefix + "t3").css("width", "10%");
                $(cfg.colPrefix + "t3_1").css("width", "10%");
                $(cfg.colPrefix + "t4").css("width", "10%");
                $(cfg.colPrefix + "t5").css("width", "10%");
                $(cfg.colPrefix + "t6").css("width", "10%");
            });
        },
        /**
         * Initializes the DataTable for the Sales prices history table.
         * Handles table initialization, DOM manipulation, and DataTable configuration.
         */
        datatablePSalesHistoryInit: function () {
            $('#datatable-psalesh').dataTable({
                dom: '<"row"<"col-lg-6"l><"col-lg-6"f>><"table-responsive"t>p'
            });

            $("#datatable-psalesh_length").parent().remove();
            $("#datatable-psalesh_filter").parent().remove();
        },
        /**
         * Shows more details for a specific price condition type.
         * Toggles the visibility of the price condition type details and updates the icon.
         * @param {string} cTypeId - The ID of the price condition type.
         */
        showMoreForPriceConditionType: function (cTypeId) {
            let cType = ".c" + cTypeId;
            let iconId = "#expPsIcon" + cTypeId;

            if ($(cType).is(":visible")) {
                $(cType).hide(300);
                $(iconId).removeClass("fa-chevron-up")
                $(iconId).addClass("fa-chevron-down")
            } else {
                $(cType).show(300);
                $(iconId).removeClass("fa-chevron-down")
                $(iconId).addClass("fa-chevron-up")
            }
        },
        /**
         * Sets the selected price date.
         * Removes the active class from all data-date elements and adds it to the specified date element.
         * @param {string} dateId - The ID of the date to set as active.
         */
        setPriceDateSelected: function (dateId) {
            $("[data-date]").removeClass("active");
            $("[data-date='" + dateId + "']").addClass("active");
        },
        /**
         * Handles the closing of the price date modal.
         */
        onClosePriceDate: function () {

        },
        /**
         * Switches the sales price history input from range to dates.
         */
        switchSalesPriceDateInput: function () {
            $("#selSalesPriceHistoryRange").hide();
            $("#selSalesPriceHistoryDates").css("display", "flex");
        },
        /**
         * Switches the sales price history input from dates to range.
         */
        switchToSalesPriceRange: function () {
            $("#selSalesPriceHistoryRange").css("display", "flex");
            $("#selSalesPriceHistoryDates").hide();
        },
        /**
         * Shows the sales price history.
         * Displays the sales price history details with a smooth animation.
         */
        showSalesPriceHistory: function () {
            var $rowDetails = $(".row.h_details");
            if (!$rowDetails.is(":visible")) {
                $rowDetails.css("display", "flex").hide().fadeIn(500);
            }
            $("footer.h_details").fadeIn(500);
        },
        /**
         * Show banner input element on table below
         * Remove banner option from table
         */
        onBannerSelected: function (elemId) {
            //show table input
            $("#row" + elemId).show();
            $("#row" + elemId).find("input").first().focus();

            //hide element in selector
            $("#" + elemId).hide();

        },

        /**
         * Hide banner input element on table below
         * Add banner option for selection
         */
        onBannerRemoved: function (elemId) {
            //hide table input
            $("#row" + elemId).hide();

            //show element in selector
            $("#" + elemId).show();

            event.preventDefault();
        },
        /**
         * Helper to retrieve the table row jQuery element from various possible arguments
         * @param {HTMLElement|string|jQuery} elemId - The element or identifier
         * @returns {jQuery|null}
         */
        _getTableRow: function (elemId) {
            if (!elemId) return null;
            if (typeof elemId === 'string') {
                var $elem = $('#' + elemId);
                if ($elem.length && $elem.is('tr')) {
                    return $elem;
                }
                var $row = $('#row' + elemId);
                if ($row.length) {
                    return $row;
                }
                if ($elem.length) {
                    return $elem.closest('tr');
                }
                return $(elemId).closest('tr');
            }
            return $(elemId).closest('tr');
        },
        /**
         * Retrieves the base cost price for DS calculation
         * @returns {number}
         */
        getCostPrice: function () {
            var $costInput = $('#dsCostPrice');
            if (!$costInput.length) {
                $costInput = $('#section4 input[name="cost_pr"]');
            }
            if (!$costInput.length) {
                $costInput = $('#section4 form input').eq(1);
            }
            if ($costInput.length) {
                var raw = $costInput.val();
                if (raw !== undefined && raw !== null && raw !== '') {
                    var normalized = raw.toString().replace(/\s/g, '').replace(',', '.');
                    var parsed = Number.parseFloat(normalized);
                    if (!isNaN(parsed) && parsed > 0) {
                        return parsed;
                    }
                }
            }
            return 100.0;
        },
        /**
         * Handles change/input in Margin % field.
         * Formats the input and calculates Final Price.
         * Formula: FinalPrice = CostPrice * (1 + Margin / 100)
         * @param {HTMLElement|string} elemId - The input element or row/banner ID
         */
        OnMarginInput: function (elemId) {
            var self = this && this._getTableRow ? this : FVPrices;
            var $row = self._getTableRow(elemId);
            if (!$row || !$row.length) return;

            var $marginInput = $row.find('.margin-input').length ? $row.find('.margin-input') : $row.find('td').eq(1).find('input');
            var $finalPriceInput = $row.find('.final-price-input').length ? $row.find('.final-price-input') : $row.find('td').eq(2).find('input');

            var rawMargin = ($marginInput.val() || '').toString().replace(',', '.');
            var marginVal = Number.parseFloat(rawMargin);
            if (isNaN(marginVal)) {
                marginVal = 0;
            }
            $marginInput.val(Number.parseFloat(marginVal).toFixed(4));

            var costPrice = self.getCostPrice();
            var finalPriceVal = costPrice * (1 + marginVal / 100);
            $finalPriceInput.val(Number.parseFloat(finalPriceVal).toFixed(4));
        },
        /**
         * Handles change/input in Final price field.
         * Formats the input and calculates Margin %.
         * Formula: Margin % = ((FinalPrice - CostPrice) / CostPrice) * 100
         * @param {HTMLElement|string} elemId - The input element or row/banner ID
         */
        OnFinalPriceInput: function (elemId) {
            var self = this && this._getTableRow ? this : FVPrices;
            var $row = self._getTableRow(elemId);
            if (!$row || !$row.length) return;

            var $marginInput = $row.find('.margin-input').length ? $row.find('.margin-input') : $row.find('td').eq(1).find('input');
            var $finalPriceInput = $row.find('.final-price-input').length ? $row.find('.final-price-input') : $row.find('td').eq(2).find('input');

            var rawFinalPrice = ($finalPriceInput.val() || '').toString().replace(',', '.');
            var finalPriceVal = Number.parseFloat(rawFinalPrice);
            if (isNaN(finalPriceVal)) {
                finalPriceVal = 0;
            }
            $finalPriceInput.val(Number.parseFloat(finalPriceVal).toFixed(4));

            var costPrice = self.getCostPrice();
            var marginVal = 0;
            if (costPrice > 0) {
                marginVal = ((finalPriceVal - costPrice) / costPrice) * 100;
            }
            $marginInput.val(Number.parseFloat(marginVal).toFixed(4));
        }
    };

    App.FVPrices = FVPrices;

    // Expose globally in case called directly as OnMarginInput / OnFinalPriceInput
    window.OnMarginInput = function (elemId) {
        FVPrices.OnMarginInput(elemId);
    };
    window.OnFinalPriceInput = function (elemId) {
        FVPrices.OnFinalPriceInput(elemId);
    };

})(jQuery);