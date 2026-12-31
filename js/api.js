/* Comunicação com o servidor (Apps Script) e login com Google. */
(function () {
  var CFG = window.APP_CONFIG;
  var CH_TOKEN = 'divop_token';
  var CH_PERSONA = 'divop_persona';
  var reserva = {}; // se o navegador bloquear o armazenamento, guardamos só na memória

  function ler(chave) {
    try { return sessionStorage.getItem(chave); } catch (e) { return reserva[chave] || null; }
  }
  function guardar(chave, valor) {
    reserva[chave] = valor;
    try { sessionStorage.setItem(chave, valor); } catch (e) { /* usa a memória */ }
  }
  function apagar(chave) {
    delete reserva[chave];
    try { sessionStorage.removeItem(chave); } catch (e) { /* ok */ }
  }

  /** Lê a data de validade do token (só para saber se vale a pena usar; quem confere é o servidor). */
  function validadeDoToken(t) {
    try {
      var corpo = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(corpo)).exp || 0;
    } catch (e) { return 0; }
  }

  var gisCarregando = null;
  var gisIniciado = false;
  var aoEntrarAtual = null;

  function carregarGoogle() {
    if (gisCarregando) return gisCarregando;
    gisCarregando = new Promise(function (resolver, rejeitar) {
      if (window.google && window.google.accounts && window.google.accounts.id) { resolver(); return; }
      var s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true; s.defer = true;
      s.onload = function () { resolver(); };
      s.onerror = function () { gisCarregando = null; rejeitar(new Error('gis')); };
      document.head.appendChild(s);
    });
    return gisCarregando;
  }

  window.Api = {
    /** Há uma sessão que ainda vale? */
    temSessao: function () {
      if (window.APP.demo) return !!window.Demo.PERSONAS[ler(CH_PERSONA)];
      var t = ler(CH_TOKEN);
      return !!t && validadeDoToken(t) > Math.floor(Date.now() / 1000) + 30;
    },
    personaAtual: function () { return ler(CH_PERSONA); },
    entrarComoPersona: function (id) { guardar(CH_PERSONA, id); },
    sair: function () {
      apagar(CH_TOKEN); apagar(CH_PERSONA);
      try { if (window.google && window.google.accounts) window.google.accounts.id.disableAutoSelect(); } catch (e) { /* ok */ }
    },

    /** Mostra o botão oficial "Entrar com o Google". */
    mostrarBotaoGoogle: function (container, aoEntrar, aoFalhar) {
      aoEntrarAtual = aoEntrar;
      carregarGoogle().then(function () {
        if (!gisIniciado) {
          window.google.accounts.id.initialize({
            client_id: CFG.GOOGLE_CLIENT_ID,
            callback: function (resposta) {
              guardar(CH_TOKEN, resposta.credential);
              if (aoEntrarAtual) aoEntrarAtual();
            },
            auto_select: false,
            cancel_on_tap_outside: true
          });
          gisIniciado = true;
        }
        window.google.accounts.id.renderButton(container, {
          type: 'standard', theme: 'outline', size: 'large', shape: 'rectangular',
          text: 'signin_with', logo_alignment: 'left', locale: 'pt-BR',
          width: Math.max(200, Math.min(320, container.clientWidth || 280))
        });
      }).catch(function () { if (aoFalhar) aoFalhar(); });
    },

    /** Chama uma ação no servidor. Sempre devolve { ok, data } ou { ok:false, error, message }. */
    chamar: function (acao, dados) {
      if (window.APP.demo) return window.Demo.chamar(acao, dados);

      var controle = new AbortController();
      var limite = setTimeout(function () { controle.abort(); }, 30000);
      return fetch(CFG.API_URL, {
        method: 'POST',
        // text/plain evita a verificação prévia (CORS) que o Apps Script não responde
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: acao, token: ler(CH_TOKEN), payload: dados || {} }),
        redirect: 'follow',
        signal: controle.signal
      }).then(function (r) { return r.json(); })
        .catch(function (e) {
          return {
            ok: false, error: 'REDE',
            message: e && e.name === 'AbortError'
              ? 'O servidor demorou para responder. Tente de novo.'
              : 'Sem conexão com o servidor. Confira a internet e tente de novo.'
          };
        })
        .then(function (resp) { clearTimeout(limite); return resp; });
    }
  };
})();
