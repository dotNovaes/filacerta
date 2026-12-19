# FilaCerta — protótipo web

Site estático (HTML + CSS + JS), sem build e sem servidor. O WhatsApp é simulado e os dados ficam no `localStorage` do navegador.

## Estrutura
- `index.html` — página
- `styles.css` — estilos (claro/escuro automático)
- `app.js` — lógica: chat simulado, extração do pedido, quadro Kanban, edição, histórico

## Rodar localmente
```
python3 -m http.server 8000
```
Abra http://localhost:8000 (também funciona abrindo o `index.html` direto).

## Hospedar (grátis)
- **GitHub Pages:** suba os 3 arquivos num repositório, em Settings → Pages escolha a branch `main` e a pasta raiz.
- **Netlify:** acesse app.netlify.com/drop e arraste a pasta `filacerta-app`.
- **Vercel:** `npx vercel` dentro da pasta, ou importe o repositório (Framework: Other).
- **Cloudflare Pages:** conecte o repositório, sem comando de build, diretório de saída `/`.

## Limites do protótipo
- Dados salvos só no navegador de cada pessoa; não há login nem sincronização entre aparelhos.
- A extração usa palavras-chave de um cardápio fixo (`MENU` em `app.js`), sem IA.
- Integração real com WhatsApp exigiria a WhatsApp Business API e um backend.
