// Add a 'focus' event listener to each text input and textarea
// to select all text when focused
$('input[type="text"],textarea').each(function () {
	$(this).on('focus', function () {
		this.select();
	});
});
