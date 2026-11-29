/* ============================== INICIO ============================== */
applyBrand(); fillPrinterSelects(); renderLoadedSwatches(); applyTheme(); $('#langSel').value = Settings.lang || 'es'; route(); if (Settings.lang && Settings.lang !== 'es') translateAll();
document.fonts.ready.then(() => { if (S.tool && !$('#tool').classList.contains('hidden')) rebuild(); });
</script>
</body>
</html>
