# QA Automation Engineer — testes de melhorias

- Causa provável: as melhorias recentes (PIN, aparência/tema, papel de parede) não tinham cobertura E2E dedicada.
- Correção: entregue `tests/melhorias_test.py` com smoke de acessibilidade do PIN (aria-label nas teclas, aria-live no status, Esc fecha teclado), persistência de preset de tema + fonte e preset de papel de parede.
- Melhoria: extrair helpers (`nova_pagina`, `desbloquear`, `registrar`) para um módulo compartilhado com `tests/run_tests.py` se a suíte de melhorias crescer.
- O que já estou desenvolvendo: smoke completo do teclado do PIN (0-9, ⌫, bolhas) e presets de tema/fonte pela Central de Controle.

## Entrega

- `tests/melhorias_test.py` — suíte nova com os 3 testes de melhoria (não executada nesta entrega; base não editada).
- Evidência de sintaxe: `python3 -m py_compile tests/melhorias_test.py`.
