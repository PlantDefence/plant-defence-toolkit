// Start-up.
loadTheme();
initNavGroups();
document.querySelectorAll('.nav-item[data-tab]').forEach(el => el.addEventListener('click', () => switchTab(el.dataset.tab)));
State.scope = scopeEmpty();
fillModuleText();
restoreLocalAnswers();
renderAll();
attachUniversalTableSort();
