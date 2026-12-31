/*
 * ITENS PUBLICADOS: Operações e Treinamentos.
 * Todo mundo vê a lista e abre os links. A Div Op cria, edita e remove por botões.
 * Quem pode ver cada item, e quando ele aparece e some, é decidido no servidor.
 */
(function () {
  var U = window.U;
  var el = U.el;
  var T = window.Telas.util;
  var contador = 0;

  /** Textos de cada aba, conforme o tipo escolhido pela Div Op. */
  function configDaAba(aba) {
    var periodo = aba.tipo === 'PERIODO';
    return {
      titulo: aba.titulo, botaoNovo: 'Novo item', nome: 'item', fimObrigatorio: periodo,
      sub: periodo ? 'Clique no card para abrir os links. Quando o período termina, ele some sozinho.' : 'Clique no card para abrir os links.',
      vazio: ['Nada publicado ainda', 'Os itens aparecem aqui assim que a Div Op publicar o primeiro.'],
      dicaGrupos: ['Documentos', 'Para preencher', 'Anexos']
    };
  }
  var TIPOS = ['Planilha', 'Formulário', 'Documento', 'PDF', 'Pasta', 'Link'];

  /* Lista guardada por alguns segundos, para ir e voltar do detalhe sem esperar. */
  var cache = {};
  var VALIDADE_CACHE = 30000;
  function limpar() { cache = {}; }

  /* ---------- datas ---------- */
  function fmtData(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
  }
  function dias(de, ate) {
    function ms(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return Date.UTC(+m[1], +m[2] - 1, +m[3]); }
    return Math.round((ms(ate) - ms(de)) / 86400000);
  }
  function periodo(i) {
    if (i.fim) return fmtData(i.inicio) + ' a ' + fmtData(i.fim);
    return 'A partir de ' + fmtData(i.inicio);
  }
  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

  /** Etiqueta com o prazo restante (ou a situação, para a Div Op). */
  function situacao(i, hoje) {
    if (i.estado === 'AGENDADO') {
      var f = dias(hoje, i.inicio);
      return { nivel: 'ok', texto: 'Começa ' + (f === 1 ? 'amanhã' : 'em ' + plural(f, 'dia', 'dias')) };
    }
    if (i.estado === 'ENCERRADO') return { nivel: 'ok', texto: 'Encerrada' };
    if (!i.fim) return null;
    var n = dias(hoje, i.fim);
    if (n === 0) return { nivel: 'urgente', texto: 'Encerra hoje' };
    return { nivel: n <= 3 ? 'urgente' : (n <= 14 ? 'atencao' : 'ok'), texto: 'Encerra em ' + plural(n, 'dia', 'dias') };
  }

  function linkSeguro(url) { return /^https:\/\//i.test(url || '') ? url : null; }

  /* ---------------------------------------------------------------
   * Tela (lista ou detalhe)
   * --------------------------------------------------------------- */

  function tela(ctx, secao, idAberto, base, abrirDireto) {
    base = base || ('#/' + secao);
    var aba = (ctx.me.abas || []).filter(function (a) { return a.id === secao; })[0];
    if (!aba) return el('div', { class: 'ficha ficha--realce' }, el('h3', null, 'Aba não encontrada'),
      el('p', { class: 'nota' }, 'Esta aba não existe mais ou não está liberada para você.'));
    var cfg = configDaAba(aba);
    var ehAdmin = ctx.me.usuario.perfil === 'DIVOP';
    var estado = { itens: null, hoje: '' };
    var raiz = el('section');
    raiz.appendChild(T.carregando('Carregando ' + cfg.titulo.toLowerCase() + '...'));

    function carregar(forcar) {
      var c = cache[secao];
      if (!forcar && c && Date.now() - c.em < VALIDADE_CACHE) { estado.itens = c.itens; estado.hoje = c.hoje; desenhar(); return; }
      window.Api.chamar('items.list', { secao: secao }).then(function (r) {
        if (!r.ok) {
          if (ctx.falhou(r, false)) return;
          raiz.replaceChildren(el('p', { class: 'alerta alerta--erro', role: 'alert' }, r.message),
            el('button', { type: 'button', class: 'btn', onclick: function () { carregar(true); } }, 'Tentar de novo'));
          return;
        }
        estado.itens = r.data.itens; estado.hoje = r.data.hoje;
        cache[secao] = { em: Date.now(), itens: estado.itens, hoje: estado.hoje };
        desenhar();
      });
    }

    function desenhar() {
      if (idAberto) {
        var item = estado.itens.filter(function (x) { return x.id === idAberto; })[0];
        raiz.replaceChildren(item ? detalhe(item) : naoEncontrado());
      } else {
        raiz.replaceChildren(lista());
      }
    }

    /* ---- lista de cartões ---- */
    function lista() {
      var topo = el('div', { class: 'topo-pagina' },
        el('div', null,
          el('h2', { class: 'titulo-pagina' }, cfg.titulo),
          el('p', { class: 'subtitulo' }, cfg.sub)),
        ehAdmin ? el('button', { type: 'button', class: 'btn btn--primario', onclick: function () { janelaItem(null); } }, cfg.botaoNovo) : null);

      if (!estado.itens.length) {
        return el('div', null, topo,
          el('div', { class: 'ficha ficha--realce' }, el('h3', null, cfg.vazio[0]),
            el('p', { class: 'nota' }, ehAdmin ? 'Use o botão "' + cfg.botaoNovo + '" para publicar o primeiro.' : cfg.vazio[1])));
      }
      return el('div', null, topo,
        el('div', { class: 'cartoes' }, estado.itens.map(function (i, n, todos) { return cartao(i, n, todos); })));
    }

    /* Em abas de atalhos, item com um único link abre direto, sem página intermediária. */
    function destino(i) {
      var ls = (i.links || []).filter(function (l) { return linkSeguro(l.url); });
      if (abrirDireto && ls.length === 1) return { href: ls[0].url, target: '_blank', rel: 'noopener noreferrer' };
      return { href: base + '/' + i.id };
    }

    async function mover(i, direcao) {
      try {
        await window.Api.chamar('admin.moveItem', { id: i.id, direcao: direcao });
        carregar(true);
      } catch (e) { window.alert(e.message || 'Não foi possível mover. Tente de novo.'); }
    }

    function cartao(i, n, todos) {
      var s = situacao(i, estado.hoje);
      return el('div', { class: 'cartao' + (i.estado !== 'ATIVO' ? ' cartao--inativo' : '') },
        el('a', Object.assign({ class: 'cartao__link' }, destino(i)),
          el('span', { class: 'cartao__titulo' }, i.titulo),
          el('span', { class: 'cartao__periodo' }, periodo(i)),
          i.observacao ? el('span', { class: 'cartao__obs' }, i.observacao) : null,
          s ? el('span', { class: 'etiqueta etiqueta--' + s.nivel }, s.texto) : null),
        ehAdmin ? el('div', { class: 'cartao__admin' },
          el('span', { class: 'nota' }, i.restrito ? 'Só a Div Op vê' : 'Todos veem'),
          el('span', { class: 'cartao__acoes' },
            el('button', { type: 'button', class: 'btn btn--pequeno btn--seta', title: 'Mover para antes', 'aria-label': 'Mover ' + i.titulo + ' para antes', disabled: n === 0, onclick: function () { mover(i, 'ANTES'); } }, '◀'),
            el('button', { type: 'button', class: 'btn btn--pequeno btn--seta', title: 'Mover para depois', 'aria-label': 'Mover ' + i.titulo + ' para depois', disabled: n === todos.length - 1, onclick: function () { mover(i, 'DEPOIS'); } }, '▶'),
            el('button', { type: 'button', class: 'btn btn--pequeno', onclick: function () { janelaItem(i); } }, 'Editar'))) : null);
    }

    /* ---- detalhe ---- */
    function naoEncontrado() {
      return el('div', null,
        el('a', { class: 'voltar', href: base }, 'Voltar para ' + cfg.titulo),
        el('div', { class: 'ficha ficha--realce' }, el('h3', null, 'Este item não está mais disponível'),
          el('p', { class: 'nota' }, 'O período terminou ou ele foi removido.')));
    }

    function detalhe(i) {
      var s = situacao(i, estado.hoje);
      var grupos = [];
      i.links.forEach(function (l) {
        var g = grupos.filter(function (x) { return x.nome === l.grupo; })[0];
        if (!g) { g = { nome: l.grupo, links: [] }; grupos.push(g); }
        g.links.push(l);
      });
      return el('div', null,
        el('a', { class: 'voltar', href: base }, 'Voltar para ' + cfg.titulo),
        el('div', { class: 'topo-pagina' },
          el('div', null,
            el('h2', { class: 'titulo-pagina' }, i.titulo),
            el('p', { class: 'subtitulo' }, 'Período: ' + periodo(i)),
            s ? el('span', { class: 'etiqueta etiqueta--' + s.nivel }, s.texto) : null),
          ehAdmin ? el('button', { type: 'button', class: 'btn', onclick: function () { janelaItem(i); } }, 'Editar') : null),
        i.observacao ? el('div', { class: 'ficha ficha--realce observacao' }, el('h3', null, 'Observações'), el('p', { class: 'observacao__texto' }, i.observacao)) : null,
        ehAdmin ? el('p', { class: 'nota nota--exemplo' }, i.restrito ? 'Só a Div Op vê este item.' : 'Todos os usuários aprovados veem este item.') : null,
        grupos.length ? grupos.map(function (g) {
          return el('div', { class: 'grupo' },
            el('div', { class: 'grupo__cabeca' }, el('h3', { class: 'grupo__titulo' }, g.nome)),
            el('ul', null, g.links.map(function (l) {
              var href = linkSeguro(l.url);
              return el('li', null, el('a', { href: href || false, target: '_blank', rel: 'noopener noreferrer' },
                el('span', null, l.titulo),
                el('span', null, el('span', { class: 'etiqueta' }, l.tipo), ' Abrir')));
            })));
        }) : el('div', { class: 'ficha ficha--realce' }, el('h3', null, 'Sem links por enquanto'),
          el('p', { class: 'nota' }, ehAdmin ? 'Clique em Editar para adicionar os links.' : 'A Div Op ainda não adicionou links.')));
    }

    /* ---------------------------------------------------------------
     * Janela de criar/editar (só Div Op)
     * --------------------------------------------------------------- */
    function janelaItem(item) {
      var id = 'item-' + (++contador);
      var novo = !item;

      var f = {
        titulo: T.campoTexto(id + '-titulo', 'Nome', { valor: novo ? '' : item.titulo, max: 120 }),
        inicio: campoData(id + '-inicio', 'Primeiro dia', novo ? estado.hoje : item.inicio, 'O item passa a aparecer neste dia.'),
        fim: campoData(id + '-fim', cfg.fimObrigatorio ? 'Último dia' : 'Último dia (opcional)', novo ? '' : item.fim,
          cfg.fimObrigatorio ? 'No dia seguinte, o item some sozinho.' : 'Em branco: fica publicado até você remover.')
      };
      f.obs = el('textarea', { class: 'controle controle--area', id: id + '-obs', rows: 4, maxlength: 1000 });
      f.obs.value = novo ? '' : (item.observacao || '');
      var restrito = el('input', { type: 'checkbox', id: id + '-restrito', checked: !novo && item.restrito });
      var dicas = el('datalist', { id: id + '-grupos' }, cfg.dicaGrupos.map(function (g) { return el('option', { value: g }); }));
      var linhasEl = el('div', { class: 'linkbloco-lista' });
      var linhas = [];

      function adicionarLinha(l) {
        l = l || { grupo: '', titulo: '', url: '', tipo: 'Link' };
        var n = ++contador;
        var campos = {
          grupo: el('input', { class: 'controle', id: id + '-g' + n, type: 'text', maxlength: 40, list: id + '-grupos', value: l.grupo, autocomplete: 'off', placeholder: cfg.dicaGrupos[0] }),
          titulo: el('input', { class: 'controle', id: id + '-t' + n, type: 'text', maxlength: 100, value: l.titulo, autocomplete: 'off', placeholder: 'Ordem de Serviço' }),
          url: el('input', { class: 'controle', id: id + '-u' + n, type: 'url', maxlength: 1500, value: l.url, autocomplete: 'off', placeholder: 'https://', inputmode: 'url' }),
          tipo: el('select', { class: 'controle', id: id + '-p' + n }, TIPOS.map(function (t) { return el('option', { value: t, selected: t === l.tipo }, t); }))
        };
        campos.tipo.value = TIPOS.indexOf(l.tipo) >= 0 ? l.tipo : 'Link';
        var bloco = el('div', { class: 'linkbloco' },
          el('div', { class: 'grade-2' },
            rotulado(id + '-t' + n, 'Título do link', campos.titulo),
            rotulado(id + '-g' + n, 'Bloco', campos.grupo)),
          rotulado(id + '-u' + n, 'Endereço', campos.url),
          el('div', { class: 'linkbloco__rodape' },
            rotulado(id + '-p' + n, 'Tipo', campos.tipo),
            el('button', { type: 'button', class: 'btn btn--pequeno btn--perigo', onclick: function () {
              linhas.splice(linhas.indexOf(registro), 1); bloco.remove();
            } }, 'Remover link')));
        var registro = { campos: campos };
        linhas.push(registro);
        linhasEl.appendChild(bloco);
        return campos;
      }
      (novo ? [] : item.links).forEach(adicionarLinha);

      var alerta = el('p', { class: 'alerta alerta--erro', role: 'alert', hidden: true });
      var salvar = el('button', { type: 'submit', class: 'btn btn--primario' }, novo ? 'Publicar' : 'Salvar alterações');
      var janela;
      function fechar() { janela.close(); janela.remove(); }

      function mostrarErro(msg, foco) { alerta.textContent = msg; alerta.hidden = false; if (foco) foco.focus(); alerta.scrollIntoView({ block: 'nearest' }); }

      function montarPedido() {
        [f.titulo, f.inicio, f.fim].forEach(function (c) { c.erro(''); });
        alerta.hidden = true;
        var titulo = f.titulo.valor(), inicio = f.inicio.valor(), fim = f.fim.valor();
        if (titulo.length < 3) { f.titulo.erro('Informe o nome (mínimo de 3 letras).'); f.titulo.controle.focus(); return null; }
        if (!inicio) { f.inicio.erro('Informe o primeiro dia.'); f.inicio.controle.focus(); return null; }
        if (!fim && cfg.fimObrigatorio) { f.fim.erro('Informe o último dia.'); f.fim.controle.focus(); return null; }
        if (fim && fim < inicio) { f.fim.erro('O último dia não pode ser antes do primeiro.'); f.fim.controle.focus(); return null; }
        var links = [];
        for (var k = 0; k < linhas.length; k++) {
          var c = linhas[k].campos, rot = 'Link ' + (k + 1) + ': ';
          var t = c.titulo.value.trim(), u = c.url.value.trim();
          if (t.length < 2) { mostrarErro(rot + 'informe o título.', c.titulo); return null; }
          if (!/^https:\/\/[^\s<>"']+$/i.test(u)) { mostrarErro(rot + 'o endereço precisa começar com https:// e não pode ter espaços.', c.url); return null; }
          links.push({ grupo: c.grupo.value.trim(), titulo: t, url: u, tipo: c.tipo.value });
        }
        return { id: novo ? undefined : item.id, secao: secao, titulo: titulo, inicio: inicio, fim: fim, restrito: restrito.checked, observacao: f.obs.value.trim(), links: links };
      }

      var form = el('form', { novalidate: true, onsubmit: async function (e) {
        e.preventDefault();
        var pedido = montarPedido();
        if (!pedido) return;
        salvar.disabled = true; salvar.textContent = 'Salvando...';
        var r = await window.Api.chamar('admin.saveItem', pedido);
        salvar.disabled = false; salvar.textContent = novo ? 'Publicar' : 'Salvar alterações';
        if (!r.ok) {
          if (ctx.falhou(r, true)) return;
          mostrarErro(r.message); return;
        }
        limpar();
        fechar();
        ctx.aviso(novo ? 'Publicado: ' + r.data.item.titulo + '.' : 'Alterações salvas.');
        carregar(true);
      } },
        el('div', { class: 'janela__corpo' },
          el('h3', { class: 'janela__titulo', id: id + '-t' }, novo ? cfg.botaoNovo : 'Editar ' + cfg.nome),
          alerta,
          f.titulo.wrap,
          el('div', { class: 'grade-2' }, f.inicio.wrap, f.fim.wrap),
          el('div', { class: 'campo' },
            el('label', { class: 'campo__rotulo', for: id + '-obs' }, 'Observações (opcional)'),
            f.obs,
            el('span', { class: 'campo__ajuda' }, 'Aparece no cartão e na página do item. Ex.: horário, local, quem preenche.')),
          el('div', { class: 'campo' },
            el('label', { class: 'opcao opcao--linha', for: id + '-restrito' }, restrito, 'Só a Div Op vê (rascunho)'),
            el('span', { class: 'campo__ajuda' }, 'Marcado, o item fica escondido dos usuários até você desmarcar.')),
          el('fieldset', { class: 'conjunto' },
            el('legend', { class: 'campo__rotulo' }, 'Links'),
            el('p', { class: 'nota' }, 'Agrupe por bloco, por exemplo "Documentos" e "Para preencher". Só endereços https://.'),
            dicas, linhasEl,
            el('button', { type: 'button', class: 'btn btn--pequeno', onclick: function () { adicionarLinha().titulo.focus(); } }, 'Adicionar link'))),
        el('div', { class: 'janela__rodape' }, salvar,
          el('button', { type: 'button', class: 'btn', onclick: fechar }, 'Cancelar')));

      var extra = novo ? null : el('div', { class: 'janela__extra' },
        el('p', null, 'Outras ações'),
        el('button', { type: 'button', class: 'btn btn--pequeno btn--perigo', onclick: async function () {
          var sim = await T.confirmar({ titulo: 'Remover este item?', texto: '"' + item.titulo + '" deixa de existir para todos. Os arquivos no Drive não são apagados.', confirmar: 'Remover', perigo: true });
          if (!sim) return;
          var r = await window.Api.chamar('admin.deleteItem', { id: item.id });
          if (!r.ok) { if (ctx.falhou(r, true)) return; ctx.aviso(r.message, 'erro'); return; }
          limpar(); fechar();
          ctx.aviso('Item removido.');
          if (idAberto) location.hash = base; else carregar(true);
        } }, 'Remover ' + cfg.nome));

      janela = el('dialog', { class: 'janela janela--larga', 'aria-labelledby': id + '-t' }, form, extra);
      janela.addEventListener('cancel', function (e) { e.preventDefault(); fechar(); });
      document.body.appendChild(janela);
      janela.showModal();
      f.titulo.controle.focus();
    }

    carregar(false);
    return raiz;
  }

  /* ---------- peças do formulário ---------- */
  function campoData(id, rotulo, valor, ajuda) {
    var input = el('input', { class: 'controle', id: id, name: id, type: 'date', value: valor || '' });
    var aj = el('span', { class: 'campo__ajuda', id: id + '-ajuda' }, ajuda);
    var erro = el('span', { class: 'campo__erro', id: id + '-erro', hidden: true });
    input.setAttribute('aria-describedby', id + '-ajuda ' + id + '-erro');
    return T.montarCampo(id, rotulo, input, aj, erro);
  }

  function rotulado(idCampo, texto, controle) {
    return el('div', { class: 'campo' }, el('label', { class: 'campo__rotulo', for: idCampo }, texto), controle);
  }

  window.Itens = { tela: tela, limpar: limpar };
})();
