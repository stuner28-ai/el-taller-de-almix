/* ============================== INICIO ============================== */
for (const t of TOOLS) { const v = I18N_TOOLS[t.id]; if (v) { I18N_DICT[t.name] = [v[0], v[2]]; I18N_DICT[t.desc] = [v[1], v[3]]; } }
applyBrand(); fillPrinterSelects(); renderLoadedSwatches(); applyTheme(); $('#langSel').value = Settings.lang || 'es'; route(); if (!store.get('tourDone') && !CUSTOMER) setTimeout(() => openTour(0), 900); if (Settings.lang && Settings.lang !== 'es') translateAll();
document.fonts.ready.then(() => { if (S.tool && !$('#tool').classList.contains('hidden')) rebuild(); });
</script>
</body>
</html>
