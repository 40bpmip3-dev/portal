/* Funções de apoio: montar elementos, formatar datas e textos. */
(function () {
  /** Cria um elemento. Textos entram sempre como texto (nunca como HTML). */
  function el(tag, attrs) {
    var n = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === false || v === null || v === undefined) return;
        if (k === 'class') n.className = v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') n.addEventListener(k.slice(2), v);
        else if (k === 'value' || k === 'checked' || k === 'selected') n[k] = v;
        else n.setAttribute(k, v === true ? '' : v);
      });
    }
    for (var i = 2; i < arguments.length; i++) juntar(n, arguments[i]);
    return n;
  }
  function juntar(pai, filho) {
    if (filho === null || filho === undefined || filho === false) return;
    if (Array.isArray(filho)) { filho.forEach(function (f) { juntar(pai, f); }); return; }
    pai.appendChild(filho.nodeType ? filho : document.createTextNode(String(filho)));
  }

  var ROTULO_PERFIL = { DIVOP: 'Div Op', USUARIO: 'Usuário' };
  var ROTULO_STATUS = { PENDENTE: 'Aguardando aprovação', APROVADO: 'Aprovado', RECUSADO: 'Recusado', BLOQUEADO: 'Bloqueado' };

  /** "2026-12-30T10:49:00" -> "30/12/2026 10:49" */
  function dataHora(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso || '');
    return m ? m[3] + '/' + m[2] + '/' + m[1] + ' ' + m[4] + ':' + m[5] : '';
  }

  function primeiroNome(nome) { return String(nome || '').trim().split(/\s+/)[0] || ''; }

  /** Minúsculas e sem acento, para a busca. */
  function simplificar(t) {
    return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  /** Resumo do perfil: "Div Op" ou "Usuário". */
  function descricaoPerfil(u) {
    return ROTULO_PERFIL[u.perfil] || ROTULO_PERFIL.USUARIO;
  }

  window.U = {
    el: el, dataHora: dataHora, primeiroNome: primeiroNome, simplificar: simplificar,
    descricaoPerfil: descricaoPerfil, ROTULO_PERFIL: ROTULO_PERFIL, ROTULO_STATUS: ROTULO_STATUS
  };
})();
