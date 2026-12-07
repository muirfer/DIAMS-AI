/**
 * Initialize GTIN input tables in overlay panel
 */
function datatableGtinInputInit() {
	var $tables = $('#datatable-gtinu, #datatable-gtinu-2');
	if (!$tables.length || !$.fn.dataTable) {
		return;
	}

	$tables.each(function () {
		if ($.fn.DataTable.isDataTable(this)) {
			return;
		}
		$(this).dataTable({
			dom: '<"row"<"col-lg-6"l><"col-lg-6"f>><"table-responsive"t>p',
			aaSorting: [],
			aoColumns: [
				{ "bSortable": false }, // First column (index 0) - not sortable
				{ "bSortable": true },  // Second column (index 1) - sortable
				{ "bSortable": false }, // Third column (index 2) - not sortable
				{ "bSortable": false }, // Fourth column (index 3) - not sortable
				{ "bSortable": false }  // Fifth column (index 4) - not sortable
			],
			"paging": false,
			"info": false,
			"lengthChange": false,
			"scrollY": "300px",
			"scrollCollapse": true,
			"autoWidth": false,
			"columnDefs": [
				{ "width": "5%", "targets": 0, "className": "text-center", "orderable": false },
				{ "width": "15%", "targets": 1, "className": "gtinValue text-center" },
				{ "width": "20%", "targets": 2, "className": "gtinAction", "orderable": false },
				{ "width": "55%", "targets": 3, "className": "gtinReason", "orderable": false },
				{ "width": "5%", "targets": 4, "className": "gtinAction text-center", "orderable": false }
			]
		});
	});

	$('#datatable-gtinu_wrapper .dataTables_scrollBody, #datatable-gtinu-2_wrapper .dataTables_scrollBody').addClass('beautify-scroll');
}
