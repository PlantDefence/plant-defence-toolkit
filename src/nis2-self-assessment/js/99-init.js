// Start-up.
loadTheme();
initNavGroups();
document.querySelectorAll('.nav-item[data-tab]').forEach(el => el.addEventListener('click', () => switchTab(el.dataset.tab)));
fillModuleText();
restoreLocalAnswers();
renderAll();
attachUniversalTableSort();
