# App PWA Receitas Deliciosas BR, v1 (30/11/2026)
Arquivos estáticos sem build: index.html, app.js, data.js (12 receitas DE EXEMPLO), sw.js (offline), manifest.webmanifest, icons/.
Funções: cardápio de 4 semanas gerado automaticamente (só jantares com menos de 20 min; botão para gerar outro), lista de compras da semana (marcar itens, compartilhar no WhatsApp, desmarcar), busca "o que tenho na geladeira" (chips ou texto, mostra o que falta), receita com custo estimado (sempre com o aviso "estimativa"), modo passo a passo com timer (bip e vibração, tela acesa), favoritos, instalável e offline.
Testar localmente: python3 -m http.server dentro de app/ e abrir index.html?e=teste@exemplo.com

## Proposta de acesso (a mais robusta)
1. Webhook da Greenn (venda aprovada / reembolso / chargeback) chama uma função na Vercel, que grava o e-mail do comprador numa lista (Vercel KV/Edge Config). O reembolso remove o e-mail.
2. Login: o cliente digita o e-mail da compra. A função confere na lista e devolve um token assinado, que fica salvo no aparelho. A partir daí o app funciona offline.
3. E-mail de entrega da Greenn: link direto para o app com ?e=EMAIL. Ele só preenche o e-mail e passa pela mesma validação, por isso não vale como senha.
Não dá para usar só o link da Greenn: é igual para todos os compradores e não corta quem pediu reembolso.
Hoje: ACESSO_URL=null (modo preview, qualquer e-mail entra). Para ativar, basta apontar ACESSO_URL para a função.
