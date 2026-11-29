/* ============================== INICIO ============================== */
applyBrand(); fillPrinterSelects(); renderLoadedSwatches(); route();
document.fonts.ready.then(() => { if (S.tool && !$('#tool').classList.contains('hidden')) rebuild(); });
</script>
</body>
</html>
