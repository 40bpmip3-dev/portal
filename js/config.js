/*
 * CONFIGURAÇÃO DO SITE
 * Depois de implantar o Apps Script e criar o ID de cliente do Google,
 * cole os dois valores abaixo, entre as aspas. Com API_URL vazio, o site
 * abre em MODO DEMONSTRAÇÃO (dados fictícios, nada é salvo de verdade).
 */
window.APP_CONFIG = {
  API_URL: '',            // Ex.: 'https://script.google.com/macros/s/AKfycbyob1nzhurILQKSB97Yi6B6wMsjaA8N10o9glpTQxYGTBVFWSc0JO-hoCZBsrhW1LE/exec'
  GOOGLE_CLIENT_ID: ''    // Ex.: '82646811145-id04io0v7t9k58ehbmimbou3pjmj43ev.apps.googleusercontent.com'
};

window.APP = {
  demo: !window.APP_CONFIG.API_URL || /[?&]demo=1(&|$)/.test(location.search)
};
