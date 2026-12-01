(function ($) {
    'use strict';

    // Ensure global App namespace exists
    window.App = window.App || {};

    // Module for handling Assortments logic in Product Full view
    var FVAssortment = {
        /**
         * Initializes the Assortment module.
         * Sets up event handlers and initializes DataTables.
         */
        initialize: function () {
            //this.datatableInit();
            this.bindBelgiumAssortmentEvents();
            this.bindLuxembourgAssortmentEvents();

            // Satisfy the condition: tables show only selected items by default in prodfullview mode
            if (window.location.href.indexOf('fullview') !== -1) {
                this.filterBelgiumAssortment();
                this.filterLuxembourgAssortment();
            }
        },

        /**
         * Show more JDA
         */
        showMoreJDA: function () {
            if ($(".hCluster").is(":visible")) {
                $(".hCluster").hide(300);
                $("#expJdaIcon").removeClass("fa-chevron-up")
                $("#expJdaIcon").addClass("fa-chevron-down")
            } else {
                $(".hCluster").show(300);
                $("#expJdaIcon").removeClass("fa-chevron-down")
                $("#expJdaIcon").addClass("fa-chevron-up")
            }
        },

        /**
         * Switch assortment view
         */
        switchAssortmentView: function (tableId, showAll) {
            if (showAll) {
                //switch to 'all' view
                $('#' + tableId + ' tbody tr').show();
            } else {
                //switch to 'selected' view
                $('#' + tableId + ' tbody tr').each(function () {
                    if ($(this).find('input[type="checkbox"]').is(':checked')) {
                        $(this).show();
                    } else {
                        $(this).hide();
                    }
                });
            }
        },

        /**
         * Select all
         */
        selectAll: function (element) {
            const baseId = element.id.substring(0, 9);

            for (let i = 1; i < 40; i++) {
                elemToUpdate = $("#" + baseId + "_" + i);
                elemToUpdate.prop("checked", element.checked);
            }
        },

        /**
         * Bind events for the Belgium assortment toolbar
         */
        bindBelgiumAssortmentEvents: function () {
            var self = this;

            // Dropdown change
            $('#belgiumAssortmentFilter').on('change', function () {
                self.filterBelgiumAssortment();
            });

            // Button "All" click
            $('#btnAll').on('click', function (e) {
                e.preventDefault();
                if ($(this).hasClass('btn-default')) {
                    $(this).removeClass('btn-default').addClass('btn-primary active');
                    $('#btnSelected').removeClass('btn-primary active').addClass('btn-default');
                    self.filterBelgiumAssortment();
                }
            });

            // Button "Selected" click
            $('#btnSelected').on('click', function (e) {
                e.preventDefault();
                if ($(this).hasClass('btn-default')) {
                    $(this).removeClass('btn-default').addClass('btn-primary active');
                    $('#btnAll').removeClass('btn-primary active').addClass('btn-default');
                    self.filterBelgiumAssortment();
                }
            });

            // Handle switch changes to re-apply filter if in "Selected" view
            $('#tableBodyBe').on('change', 'input[type="checkbox"]', function () {
                if ($('#btnSelected').hasClass('btn-primary')) {
                    self.filterBelgiumAssortment();
                }
            });
        },

        /**
         * Filter the Belgium assortment table based on toolbar state
         */
        filterBelgiumAssortment: function () {
            var showAll = $('#btnAll').hasClass('btn-primary');
            var dropdownFilter = $('#belgiumAssortmentFilter').val();

            $('#tableBodyBe tr').each(function () {
                var $row = $(this);
                // The dropdown filters based on the class of the tr (e.g., "sm-manual", "sm-local")
                var matchDropdown = (!dropdownFilter || dropdownFilter === 'all') || $row.hasClass(dropdownFilter);

                // Button "All" shows everything (matching dropdown), "Selected" checks the row's checkbox
                var isChecked = $row.find('input[type="checkbox"]').is(':checked');
                var matchButton = showAll || isChecked;

                if (matchButton && matchDropdown) {
                    $row.show();
                } else {
                    $row.hide();
                }
            });
        },

        /**
         * Bind events for the Luxembourg assortment toolbar
         */
        bindLuxembourgAssortmentEvents: function () {
            var self = this;

            // Dropdown change
            $('#luxembourgAssortmentFilter').on('change', function () {
                self.filterLuxembourgAssortment();
            });

            // Button "All" click
            $('#btnAllLu').on('click', function (e) {
                e.preventDefault();
                if ($(this).hasClass('btn-default')) {
                    $(this).removeClass('btn-default').addClass('btn-primary active');
                    $('#btnSelectedLu').removeClass('btn-primary active').addClass('btn-default');
                    self.filterLuxembourgAssortment();
                }
            });

            // Button "Selected" click
            $('#btnSelectedLu').on('click', function (e) {
                e.preventDefault();
                if ($(this).hasClass('btn-default')) {
                    $(this).removeClass('btn-default').addClass('btn-primary active');
                    $('#btnAllLu').removeClass('btn-primary active').addClass('btn-default');
                    self.filterLuxembourgAssortment();
                }
            });

            // Handle switch changes to re-apply filter if in "Selected" view
            $('#tableBodyLu').on('change', 'input[type="checkbox"]', function () {
                if ($('#btnSelectedLu').hasClass('btn-primary')) {
                    self.filterLuxembourgAssortment();
                }
            });
        },

        /**
         * Filter the Luxembourg assortment table based on toolbar state
         */
        filterLuxembourgAssortment: function () {
            var showAll = $('#btnAllLu').hasClass('btn-primary');
            var dropdownFilter = $('#luxembourgAssortmentFilter').val();

            $('#tableBodyLu tr').each(function () {
                var $row = $(this);
                var matchDropdown = (!dropdownFilter || dropdownFilter === 'all') || $row.hasClass(dropdownFilter);

                var isChecked = $row.find('input[type="checkbox"]').is(':checked');
                var matchButton = showAll || isChecked;

                if (matchButton && matchDropdown) {
                    $row.show();
                } else {
                    $row.hide();
                }
            });
        },

        /**
         * Show or hide planogram information input depending if it is requested or not
         */
        onDSPlanogramInfoNotRequested: function () {
            if ($("#chkPlanogramNotReq").is(":checked")) {
                //hide all
                $("#mBanners").hide();
                $("#tableDSPlanogram").hide();
            } else {
                $("#mBanners").show();
                $("#tableDSPlanogram").show();
            }

        },

        /**
         * Show banner input element on table below
         * Remove banner option from table
         */
        onBannerSelected: function (elemId) {
            //show table input
            $("#row" + elemId).show();
            $("#row" + elemId).find("textarea").first().focus();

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
         * Hide NP Layout Module input element on table below         * 
         */
        onNPLayoutModuleRemoved: function (elemId) {
            //hide table input
            $("#row_" + elemId).hide();

            event.preventDefault();

        },
        /**
         * Paste Layout modules from Excel         * 
         */
        pasteLMFromExcel: function () {
            //Find all tr in table body and show them
            $("#tableBodyDSNP").find("tr").show();

        },
        /**
         * Show selected Layout modules in the table         * 
         */
        addSelectedLM: function () {
            //Get id of selected item in the drop down
            var selectedId = $("#layoutModulesSelector").val();
            if (!selectedId) {
                //$("#layoutModulesSelector").select2("search", "");
                return;
            }

            //Find row with this id in the table body
            var $row = $("#tableBodyDSNP").find("#row_" + selectedId);

            //Show row
            $row.show();

            //reset to blank the value of the selector
            $("#layoutModulesSelector").val(null).trigger('change');
        },
    };

    App.FVAssortment = FVAssortment;

})(jQuery);