// Configuração pública do Maestro (mesmo login dos Painéis e da Carteira).
// Nada aqui é segredo: o Client ID OAuth só funciona a partir de https://brazuka17.github.io
// e só para usuários de teste autorizados; os IDs das planilhas são endereços, que sem a sua
// permissão no Google devolvem "acesso negado".
window.PAINEIS_CONFIG = {
  googleClientId: "544261703788-75ck3rlodm9jfcl1mivmmagkdehbissi.apps.googleusercontent.com",
  scopes: "https://www.googleapis.com/auth/spreadsheets.readonly",
  sheets: {
    passagens:    "1XQGmNMrm0NPdVwfaPTR5IAHDFw4dKZsGm_zEZ9pBD0U",   // Base Histórica (aba Config_App aponta a caixa de entrada)
    planejamento: "1choYIen8w2CNU1GE9UGV4RksM2aO6-8CtOV80VJyjto"
  },
  pessoas: ["Rafa"],
  // Telegram: a mesma sessão do Claude no notebook, que também comanda Alexa e Gemini.
  telegram: "https://t.me/claude_code_rafa_3011_bot",
  // Aparelhos Alexa da conta (lidos em 05/12/2026). O primeiro é o padrão.
  aparelhos: ["Echo", "Fire TV", "TV", "Fire de Rafael", "Todo lugar"],
  outros: [
    { id: "viagens", nome: "Viagens & Milhas", url: "/paineis/viagens/" },
    { id: "financeiro", nome: "Painel Financeiro", url: "/paineis/financeiro/" },
    { id: "mercado", nome: "Radar de Mercado", url: "/paineis/mercado/" },
    { id: "beneficios", nome: "Carteira de Benefícios", url: "/carteira/beneficios/" }
  ]
};
