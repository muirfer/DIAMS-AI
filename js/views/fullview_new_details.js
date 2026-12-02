(function ($) {
    'use strict';

    // Ensure global App namespace exists
    window.App = window.App || {};

    /**
     * Sections per panel
     */
    let bPerSection = [
        { id: "#overview", sections: ["Basic Data", "Descriptions", "Customer decision tree (CDT)"] },
        { id: "#pUoM", sections: ["Measurement Data", "Support Packaging", "Consumer returnable empties"] },
        { id: "#pTaxes", sections: ["VAT Rate", "Excise Duties", "Bebat", "On electro-appliances"] },
        { id: "#pCodes", sections: ["Legislated code", "Label claim", "Type of product introduction and exclusivity", "Others"] },
        { id: "#pStore", sections: ["Store", "Replenishment"] },
        { id: "#pB2C", sections: ["B2C", "Nutritional Information", "Customer information"] },
        { id: "#pLogistics", sections: ["Logistics", "Distribution center", "Replenishment", "Replenishment for stores", "Replenishment for suppliers"] },
        { id: "#pPurchasing", sections: ["Purchasing data", "Reappro"] },
        { id: "#pLinks", sections: ["Links"] },
        { id: "#pAssortment", sections: ["JDA driven", "No-JDA driven for Belgium", "No-JDA driven for Luxembourg", "Planogram", "Non-Planogram", "Others"] },
        { id: "#pPrices", sections: ["Search criteria", "Price structure", "Sales prices", "Price grouping", "Others"] },
        { id: "#pPricesNew", sections: ["Information", "Price structure", "Sales prices", "Sales prices for DS"] }
    ];

    /**
     * Current panel
     */
    let currentPanel = bPerSection[0].id;

    // Module for handling Full view details logic
    var FVDetails = {
        /**
         * Initializes the Full view details module.
         * Sets up event handlers and initializes DataTables.
         */
        initialize: function () {
            //remove padding from main content to fit better the form and take more advantage of the screen width
            $(".content-body").addClass("p-0");

            // Initialize UoM panel overlay bounds and events if module is loaded
            if (App.FVUom && typeof App.FVUom.initialize === 'function') {
                App.FVUom.initialize();
            }

            //calculate scrollable content area to fit cleanly to viewport bottom
            FVDetails.adjustMainPanelHeight();
            setTimeout(function () {
                FVDetails.adjustMainPanelHeight();
            }, 150);

            // Update height dynamically on window resize
            $(window).off("resize.fvNewDetails").on("resize.fvNewDetails", function () {
                FVDetails.adjustMainPanelHeight();
            });

            // Update height dynamically when switching tabs
            $('a[data-toggle="tab"]').off("shown.bs.tab.fvNewDetails").on("shown.bs.tab.fvNewDetails", function () {
                FVDetails.adjustMainPanelHeight();
            });

            // Ensure assortment tables filter to selected items by default in new fullview screens
            $('.datatable-assort').each(function () {
                var tableId = $(this).attr('id');
                if (tableId && App.FVAssortment && typeof App.FVAssortment.switchAssortmentView === 'function') {
                    App.FVAssortment.switchAssortmentView(tableId, false);
                }
            });

            $(".scrollToSectionLink").click(function (e) {
                e.preventDefault();
                var sectionId = "section" + $(this).attr('id')[1];
                var $targetSection = $(currentPanel + " #" + sectionId);
                var $scrollable = $(currentPanel).find(".scrollable-content");
                if (!$scrollable.length) {
                    $scrollable = $(".scrollable-content");
                }

                if ($targetSection.length && $scrollable.length) {
                    var scrollPosition = $targetSection.position().top + $scrollable.scrollTop();
                    $scrollable.animate({
                        scrollTop: scrollPosition
                    }, 600);
                }
            });

            $(".nav-link").click(function (e) {
                // Hide any open tooltip immediately on tab click
                $(this).closest('[data-toggle="tooltip"],[rel="tooltip"]').tooltip('hide');
                $('.tooltip').remove();

                //remove active class from all
                $(".nav-link").parent().removeClass("active");

                //add active class to current selected
                $(this).parent().addClass("active");
                currentPanel = $(".active .nav-link").attr("href");

                //update breadcrumbs
                let sections = App.FVDetails.getSectionsById($(this).attr("href"));

                if (sections) {
                    // Update breadcrumb items with the sections retrieved
                    sections.forEach((section, index) => {
                        const breadcrumbItem = document.querySelector(`#n${index + 1}`);
                        if (breadcrumbItem) {
                            breadcrumbItem.textContent = section;
                            breadcrumbItem.parentElement.style.display = "list-item"; // Show the list item
                        }
                    });

                    // Hide remaining breadcrumb items
                    for (let i = sections.length + 1; i <= 10; i++) {
                        const breadcrumbItem = document.querySelector(`#n${i}`);
                        if (breadcrumbItem) {
                            breadcrumbItem.parentElement.style.display = "none";
                        }
                    }
                }

                //for full view update - Go Back if tab focus changes:
                if (App.FVSummaryLog && typeof App.FVSummaryLog.goBack === 'function') {
                    App.FVSummaryLog.goBack();
                }

                setTimeout(function () {
                    FVDetails.adjustMainPanelHeight();
                }, 50);
            });

            // Expand view
            $("#btn-expand-view").click(function (e) {
                e.preventDefault();
                // Toggle buttons visibility
                $("#btn-expand-view").hide();
                $("#btn-collapse-view").show();

                // Clear any previous section.body styles from previous implementations
                $("section.body, section.creation-details-body").css({ "position": "", "top": "", "left": "", "width": "", "height": "", "z-index": "", "background-color": "", "padding": "", "overflow-y": "", "margin": "" });

                // Toolbar positioning
                $(".page-header").css({
                    "position": "fixed",
                    "top": "0",
                    "left": "0",
                    "width": "100vw",
                    "z-index": "10000"
                });

                // Main content position
                var $mainContent = $(".page-header").next(".row");
                $mainContent.css({
                    "position": "fixed",
                    "top": $(".page-header").outerHeight() + "px",
                    "left": "0",
                    "width": "100vw",
                    "height": "calc(100vh - " + $(".page-header").outerHeight() + "px)",
                    "z-index": "9999",
                    "background-color": $(".body").css("background-color") !== "rgba(0, 0, 0, 0)" ? $(".body").css("background-color") : "#f1f4f6",
                    "padding": "25px",
                    "overflow-x": "hidden",
                    "overflow-y": "auto",
                    "margin-top": "0"
                });

                // Adjust Descriptions section panels
                $(".sFixed").removeClass("col-lg-5").addClass("col-lg-4");
                $(".sCarousel").removeClass("col-lg-7").addClass("col-lg-8");

                // Update Description carousel items count to 3 and refresh
                var $carousel = $("#carDescriptions");
                if ($carousel.length && $carousel.data("owl.carousel")) {
                    $carousel.data("owl.carousel").options.items = 3;
                    if ($carousel.data("owl.carousel").options.responsive) {
                        $.each($carousel.data("owl.carousel").options.responsive, function (breakpoint, config) {
                            config.items = Math.max(config.items, 3);
                        });
                    }
                    $carousel.trigger("refresh.owl.carousel");
                }

                // Update Measurement Data carousel items count to 5 and refresh
                var $carUoM = $("#carUoM");
                if ($carUoM.length && $carUoM.data("owl.carousel")) {
                    $carUoM.data("owl.carousel").options.items = 5;
                    if ($carUoM.data("owl.carousel").options.responsive) {
                        $.each($carUoM.data("owl.carousel").options.responsive, function (breakpoint, config) {
                            config.items = Math.max(config.items, 5);
                        });
                    }
                    $carUoM.trigger("refresh.owl.carousel");
                }

                // Update Reappro carousel items count to 4 and refresh
                var $carReappro = $("#carReappro");
                if ($carReappro.length && $carReappro.data("owl.carousel")) {
                    $carReappro.data("owl.carousel").options.items = 4;
                    if ($carReappro.data("owl.carousel").options.responsive) {
                        $.each($carReappro.data("owl.carousel").options.responsive, function (breakpoint, config) {
                            config.items = Math.max(config.items, 4);
                        });
                    }
                    $carReappro.trigger("refresh.owl.carousel");
                }

                // Update Distribution Center carousel items count to 3 and refresh
                var $carDistCenter = $("#carDistCenter");
                if ($carDistCenter.length && $carDistCenter.data("owl.carousel")) {
                    $carDistCenter.data("owl.carousel").options.items = 3;
                    if ($carDistCenter.data("owl.carousel").options.responsive) {
                        $.each($carDistCenter.data("owl.carousel").options.responsive, function (breakpoint, config) {
                            config.items = Math.max(config.items, 3);
                        });
                    }
                    $carDistCenter.trigger("refresh.owl.carousel");
                }

                // Update Belgium assortment section to 3 cols per container
                var $beContainers = $(".datatable-assort").closest(".col-lg-4, .col-lg-3");
                if ($beContainers.length) {
                    $beContainers.removeClass("col-lg-4 col-lg-3").addClass("col-lg-3");
                }

                // Refresh pPrices carousels to recalculate items width correctly after their wrapper grows
                $("#pPrices .owl-carousel").trigger("refresh.owl.carousel");

                // Recalculate dynamic height
                setTimeout(function () {
                    FVDetails.adjustMainPanelHeight();
                }, 100);
            });

            // Collapse view (revert)
            $("#btn-collapse-view").click(function (e) {
                e.preventDefault();
                // Toggle buttons visibility
                $("#btn-collapse-view").hide();
                $("#btn-expand-view").show();

                // Revert toolbar positioning
                $(".page-header").css({
                    "position": "",
                    "top": "",
                    "left": "",
                    "width": "",
                    "z-index": ""
                });

                // Revert main content positioning
                var $mainContent = $(".page-header").next(".row");
                $mainContent.css({
                    "position": "",
                    "top": "",
                    "left": "",
                    "width": "",
                    "height": "",
                    "z-index": "",
                    "background-color": "",
                    "padding": "",
                    "overflow-x": "",
                    "overflow-y": "",
                    "margin-top": ""
                });

                // Revert Descriptions section panels
                $(".sFixed").removeClass("col-lg-4").addClass("col-lg-5");
                $(".sCarousel").removeClass("col-lg-8").addClass("col-lg-7");

                // Revert Description carousel items count back to 2 and refresh
                var $carousel = $("#carDescriptions");
                if ($carousel.length && $carousel.data("owl.carousel")) {
                    $carousel.data("owl.carousel").options.items = 2;
                    if ($carousel.data("owl.carousel").options.responsive) {
                        $carousel.data("owl.carousel").options.responsive = $.extend(true, {}, $carousel.data("plugin-options").responsive || {});
                    }
                    $carousel.trigger("refresh.owl.carousel");
                }

                // Revert Measurement Data carousel items count back to 3 and refresh
                var $carUoM = $("#carUoM");
                if ($carUoM.length && $carUoM.data("owl.carousel")) {
                    $carUoM.data("owl.carousel").options.items = 3;
                    if ($carUoM.data("owl.carousel").options.responsive) {
                        $carUoM.data("owl.carousel").options.responsive = $.extend(true, {}, $carUoM.data("plugin-options").responsive || {});
                    }
                    $carUoM.trigger("refresh.owl.carousel");
                }

                // Revert Reappro carousel items count back to 3 and refresh
                var $carReappro = $("#carReappro");
                if ($carReappro.length && $carReappro.data("owl.carousel")) {
                    $carReappro.data("owl.carousel").options.items = 3;
                    if ($carReappro.data("owl.carousel").options.responsive) {
                        $carReappro.data("owl.carousel").options.responsive = $.extend(true, {}, $carReappro.data("plugin-options").responsive || {});
                    }
                    $carReappro.trigger("refresh.owl.carousel");
                }

                // Revert Distribution Center carousel items count back to 2 and refresh
                var $carDistCenter = $("#carDistCenter");
                if ($carDistCenter.length && $carDistCenter.data("owl.carousel")) {
                    $carDistCenter.data("owl.carousel").options.items = 2;
                    if ($carDistCenter.data("owl.carousel").options.responsive) {
                        $carDistCenter.data("owl.carousel").options.responsive = $.extend(true, {}, $carDistCenter.data("plugin-options").responsive || {});
                    }
                    $carDistCenter.trigger("refresh.owl.carousel");
                }

                // Revert Belgium assortment section to 4 cols per container
                var $beContainers = $(".datatable-assort").closest(".col-lg-4, .col-lg-3");
                if ($beContainers.length) {
                    $beContainers.removeClass("col-lg-4 col-lg-3").addClass("col-lg-4");
                }

                // Refresh pPrices carousels to recalculate items width correctly after their wrapper shrinks
                $("#pPrices .owl-carousel").trigger("refresh.owl.carousel");

                // Recalculate dynamic height
                setTimeout(function () {
                    FVDetails.adjustMainPanelHeight();
                    $("html, body").scrollTop(0);
                }, 100);
            });

            // Add a 'focus' event listener to each input
            $('input[type="text"],textarea').each(function () {
                $(this).on('focus', function () {
                    this.select();
                });
            });
        },
        /**
         * Scroll to section
         */
        scrollToSection: function (sectionId) {
            var section = document.getElementById(sectionId);
            if (section) {
                var panel = document.getElementById("panel");
                panel.scrollTop = section.offsetTop - panel.offsetTop;
            }
        },
        /**
         * Get sections by id
         */
        getSectionsById: function (id) {
            const section = bPerSection.find(item => item.id === id);
            return section ? section.sections : null;
        },
        /**
         * Get current panel
         */
        getCurrentPanel: function () {
            return currentPanel;
        },
        /**
         * Dynamically calculates and sets .main-panel height to guarantee
         * it fits cleanly within the viewport with zero bottom clipping.
         */
        adjustMainPanelHeight: function () {
            var $tabContent = $(".tab-content");
            if (!$tabContent.length) return;

            var $panel = $(".main-panel.active");
            if (!$panel.length || !$panel.is(":visible")) {
                $panel = $(".main-panel:visible");
            }
            if (!$panel.length) {
                $panel = $(".main-panel").first();
            }

            var panelTop = 0;
            if ($panel.length && $panel.offset() && $panel.offset().top > 50) {
                panelTop = $panel.offset().top;
            } else {
                var tabContentTop = $tabContent.offset() && $tabContent.offset().top ? $tabContent.offset().top : 210;
                var breadcrumbsH = $tabContent.find("> .row").first().outerHeight(true) || 30;
                panelTop = tabContentTop + breadcrumbsH;
            }

            var availableHeight = $(window).height() - panelTop - 25;
            if (availableHeight < 250) {
                availableHeight = 250;
            }

            $(".main-panel").css("height", availableHeight + "px");
        },
        /**
         * Reset date history filter
         */
        resetDateHistoryFilter: function () {
            $(".hDate").val("");
            $(".offDate").show();
        },
        /**
         * On date history entered
         */
        onDateHistoryEntered: function () {
            if ($(".offDate").is(":visible")) {
                $(".offDate").hide();
            } else {
                $(".offDate").show();
            }
        },
        /**
         * Filter for
         */
        filterFor: function (value) {
            var searchElement = $("#datatable-purh_filter input");

            //set value
            $(searchElement).focus().val(value);
            $(searchElement).trigger("input");
        }
    };

    App.FVDetails = FVDetails;

})(jQuery);
