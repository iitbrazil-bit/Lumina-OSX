# Temas de Cores Padrões + Remoção de Ícones e Botão Remover — Lumina OS X (v4)

Este pacote contém os módulos atualizados para o **Lumina OS X**:

1. `themes.css`: Regras CSS para os 6 temas (`classic`, `light`, `oled`, `ocean`, `sunset`, `emerald`), grid de seleção, ocultação dos ícones **Atalhos** e **Arquivos** e ocultação do botão **Remover** do código de acesso. Cole ao final do `os.css` ou importe depois dele.
2. `themes-config.js`: Constante `LUMINA_THEMES` e instrução da chave `colorTheme: 'classic'` para o `DEFAULTS` em `core.js`.
3. `themes-handler.js`: Funções `aplicarTemaCores(themeId)`, `removerIconesDesativados()` e `removerBotaoCodigoAcesso()` para adicionar ao `os.js` e chamar dentro de `carregarTudo()`.
4. `settings-themes-snippet.html`: Bloco HTML do seletor visual para inserir na aba de Aparência do aplicativo **Ajustes** (`os.html` ou `modulos/aparencia.js`).

## Como alterar os temas
- **Pela interface:** abra **Ajustes > Aparência** e clique em um dos botões de tema (`Clássico`, `Claro`, `OLED`, `Oceano`, `Pôr do Sol` ou `Esmeralda`).
- **Via Console / JS:** execute `aplicarTemaCores('oled')` (ou outro ID de `LUMINA_THEMES`).
