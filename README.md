# car-system-app

## Assistente (Biela)

Sem configuração, a mascote funciona por comandos simples. Para ligar a IA (Claude Opus 5.6, cobrada por uso), defina no servidor:

| Variável | Para quê |
| --- | --- |
| `ANTHROPIC_API_KEY` | Chave da API, criada em https://platform.claude.com |
| `ASSISTANT_ACCESS_CODE` | Código longo que a pessoa digita no chat para liberar a IA. Evita que visitantes gastem os seus créditos enquanto o app não tem login |

As duas são obrigatórias: faltando uma, a IA fica desligada.
