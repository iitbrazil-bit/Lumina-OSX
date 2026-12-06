function aplicarTemaCores(themeId = 'classic') {
  const frame = document.querySelector('.iphone-frame');
  if (!frame) return;

  const validIds = LUMINA_THEMES.map(t => t.id);
  const chosen = validIds.includes(themeId) ? themeId : 'classic';

  // Remove classes de temas anteriores e aplica o selecionado
  validIds.forEach(id => frame.classList.remove(`theme-${id}`));
  frame.classList.add(`theme-${chosen}`);

  // Atualiza estado e salva
  if (typeof state !== 'undefined') {
    state.colorTheme = chosen;
    if (typeof salvarTudo === 'function') salvarTudo();
  }

  // Atualiza destaque visual nos botões de seleção
  document.querySelectorAll('.theme-preset-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === chosen);
  });
}

function removerIconesDesativados() {
  const removidos = ['atalhos', 'arquivos'];
  removidos.forEach(id => {
    document.querySelectorAll(`[data-app="${id}"], [data-id="${id}"], #app-${id}`).forEach(el => el.remove());
  });

  if (typeof state !== 'undefined' && Array.isArray(state.apps)) {
    state.apps = state.apps.filter(app => !removidos.includes(app.id));
  }
}

function removerBotaoCodigoAcesso() {
  document.querySelectorAll('button[onclick*="removerCodigo"], button[onclick*="Remover"]').forEach(btn => btn.remove());
}

// Chame dentro de carregarTudo():
// removerIconesDesativados();
// removerBotaoCodigoAcesso();
// aplicarTemaCores(state.colorTheme || 'classic');
