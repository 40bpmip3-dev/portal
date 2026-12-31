/* Orquestra o site: decide qual tela mostrar, monta o menu e trata os erros do servidor. */
(function () {
  var U = window.U;
  var el = U.el;

  var principal = document.getElementById('principal');
  var menu = document.getElementById('menu');
  var avisos = document.getElementById('avisos');
  var faixa = document.getElementById('faixa-demo');

  var me = null;
  var mensagemEntrada = null;

  /* ---------- Avisos rápidos ---------- */
  function aviso(texto, tipo) {
    var no = el('div', { class: 'aviso' + (tipo === 'erro' ? ' aviso--erro' : '') }, texto);
    avisos.appendChild(no);
    setTimeout(function () { no.remove(); }, tipo === 'erro' ? 8000 : 4500);
  }

  function mostrar(no) { principal.replaceChildren(no); }

  /* ---------- Contexto entregue às telas ---------- */
  var ctx = {
    get me() { return me; },
    get mensagemEntrada() { return mensagemEntrada; },
    aviso: aviso,
    entrou: function () { mensagemEntrada = null; carregarMe(); },
    recarregar: function () { carregarMe(); },
    sair: sair,
    atualizarAbas: function (abas) {
      if (me) me.abas = abas;
      desenharMenu();
    },
    atualizarResumo: function (resumo) {
      if (me) me.resumo = resumo;
      desenharMenu();
    },
    /**
     * Trata uma resposta de erro do servidor.
     * Devolve true se já resolveu (sessão expirada); com mostrarAviso, também avisa nos outros erros.
     */
    falhou: function (r, mostrarAviso) {
      if (r.error === 'AUTH') { expirar(r.message); return true; }
      if (mostrarAviso) aviso(r.message || 'Não foi possível concluir.', 'erro');
      return false;
    }
  };

  /* ---------- Fluxo ---------- */
  function mostrarEntrada() {
    me = null;
    menu.hidden = true;
    mostrar(window.Telas.entrada(ctx));
    atualizarFaixa();
  }

  function expirar(mensagem) {
    window.Api.sair();
    mensagemEntrada = mensagem || 'Sua sessão expirou. Entre novamente.';
    mostrarEntrada();
  }

  function sair() {
    window.Itens.limpar(); window.Prazos.limpar();
    window.Api.sair();
    mensagemEntrada = null;
    location.hash = '';
    mostrarEntrada();
  }

  function carregarMe() {
    window.Itens.limpar(); window.Prazos.limpar();
    menu.hidden = true;
    mostrar(window.Telas.carregando('Verificando seu acesso...'));
    return window.Api.chamar('me').then(function (r) {
      if (!r.ok) {
        if (r.error === 'AUTH') { expirar(r.message); return; }
        mostrar(el('section', { class: 'ficha' },
          el('h2', { class: 'titulo-pagina' }, 'Não foi possível entrar'),
          el('p', { class: 'alerta alerta--erro', role: 'alert' }, r.message),
          el('div', { class: 'acoes-form' },
            el('button', { type: 'button', class: 'btn btn--primario', onclick: carregarMe }, 'Tentar de novo'),
            el('button', { type: 'button', class: 'btn', onclick: sair }, 'Sair'))));
        return;
      }
      me = r.data;
      decidir();
    });
  }

  function decidir() {
    var u = me.usuario;
    atualizarFaixa();
    if (!u) { menu.hidden = true; mostrar(window.Telas.cadastro(ctx)); return; }
    if (u.status !== 'APROVADO') { menu.hidden = true; mostrar(window.Telas.situacaoDaConta(ctx)); return; }
    desenharMenu();
    rotear();
  }

  /* ---------- Menu e rotas ---------- */
  function ehAdmin() { return me && me.usuario && me.usuario.perfil === 'DIVOP'; }

  function abasDeConteudo() { return (me && me.abas) || []; }

  function rotaAtual() {
    var h = (location.hash || '').replace(/^#\/?/, '').split('/')[0];
    if (h === 'prazos') return 'prazos';
    if (h === 'controles' && ehAdmin()) return 'controles';
    if (h === 'usuarios' && ehAdmin()) return 'usuarios';
    if (abasDeConteudo().some(function (a) { return a.id === h; })) return h;
    return 'inicio';
  }

  function desenharMenu() {
    if (!me || !me.usuario || me.usuario.status !== 'APROVADO') { menu.hidden = true; return; }
    var rota = rotaAtual();
    var pendentes = ehAdmin() && me.resumo ? me.resumo.PENDENTE : 0;

    function item(id, texto, extra) {
      return el('li', null, el('a', { class: 'menu__item', href: '#/' + id, 'aria-current': rota === id ? 'page' : false }, texto, extra));
    }

    var itens = [item('inicio', 'Início'), item('prazos', 'Prazos')];
    abasDeConteudo().forEach(function (a) { itens.push(item(a.id, a.titulo)); });
    if (ehAdmin()) {
      itens.push(item('controles', 'Controles Div Op'));
      itens.push(item('usuarios', 'Usuários', pendentes > 0
        ? el('span', { class: 'menu__contagem', 'aria-label': pendentes + ' aguardando' }, String(pendentes)) : null));
    }

    var embutido = window.self !== window.top;
    menu.replaceChildren(el('div', { class: 'menu__interno' },
      el('ul', { class: 'menu__lista' }, itens),
      el('div', { class: 'menu__usuario' },
        el('div', { class: 'menu__quem' },
          el('span', { class: 'menu__nome' }, me.usuario.nome),
          el('span', { class: 'menu__perfil' }, U.descricaoPerfil(me.usuario))),
        embutido ? el('a', { class: 'btn btn--texto btn--pequeno', href: location.href.split('#')[0], target: '_blank', rel: 'noopener' }, 'Tela cheia') : null,
        el('button', { type: 'button', class: 'btn btn--texto btn--pequeno', onclick: sair }, 'Sair'))));
    menu.hidden = false;
  }

  function rotear(foco) {
    if (!me || !me.usuario || me.usuario.status !== 'APROVADO') return;
    var rota = rotaAtual();
    var telas = {
      inicio: function () { return window.Telas.inicio(ctx); },
      usuarios: function () { return window.Telas.usuarios(ctx); },
      prazos: function () { return window.Prazos.tela(ctx); },
      controles: function () { return window.Controles.tela(ctx, location.hash.split('/')[2] || ''); }
    };
    if (!telas[rota]) {
      var secao = rota;
      telas[rota] = function () { return window.Itens.tela(ctx, secao, location.hash.split('/')[2] || ''); };
    }
    mostrar(telas[rota]());
    desenharMenu();
    if (foco) principal.focus({ preventScroll: true });
  }

  window.addEventListener('hashchange', function () { rotear(true); });

  /* ---------- Faixa do modo demonstração ---------- */
  function atualizarFaixa() {
    if (!window.APP.demo) return;
    var atual = window.Api.personaAtual();
    var seletor = el('select', { id: 'demo-persona', onchange: function (e) {
      if (!e.target.value) return;
      window.Api.entrarComoPersona(e.target.value);
      location.hash = '';
      mensagemEntrada = null;
      carregarMe();
    } },
      !window.Demo.PERSONAS[atual] ? el('option', { value: '' }, 'Escolha...') : null,
      Object.keys(window.Demo.PERSONAS).map(function (id) {
        return el('option', { value: id, selected: id === atual }, window.Demo.PERSONAS[id].rotulo);
      }));
    faixa.replaceChildren(el('div', { class: 'faixa-demo__interno' },
      el('p', { class: 'faixa-demo__texto' }, 'Modo demonstração: os dados são fictícios e ficam só neste navegador.'),
      el('div', null, el('label', { for: 'demo-persona' }, 'Ver como'), seletor),
      el('button', { type: 'button', onclick: function () {
        window.Demo.reiniciar();
        if (window.Api.temSessao()) carregarMe();
        aviso('Dados de exemplo restaurados.');
      } }, 'Reiniciar exemplos')));
    faixa.hidden = false;
  }

  /* ---------- Brasões: se o arquivo não existir, fica só a sigla ---------- */
  function cuidarDosBrasoes() {
    Array.prototype.forEach.call(document.querySelectorAll('.brasao img'), function (img) {
      function semArquivo() { img.parentElement.classList.add('brasao--reserva'); }
      img.addEventListener('error', semArquivo);
      if (img.complete && img.naturalWidth === 0) semArquivo();
    });
  }

  /* ---------- Início ---------- */
  cuidarDosBrasoes();
  if (window.APP.demo) {
    var pedida = (/[?&]persona=([a-z]+)/.exec(location.search) || [])[1];
    if (pedida && window.Demo.PERSONAS[pedida]) window.Api.entrarComoPersona(pedida);
  }
  if (window.Api.temSessao()) carregarMe(); else mostrarEntrada();
})();
