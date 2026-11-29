/* ============================== INICIO ============================== */
applyBrand(); fillPrinterSelects(); route();
document.fonts.ready.then(() => { if (S.tool && !$('#tool').classList.contains('hidden')) rebuild(); });
</script>
</body>
</html>
