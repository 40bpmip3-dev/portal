/*
 * CONTROLES DIV OP (só a Div Op vê)
 * Aqui a Div Op cria, renomeia, ordena e remove as abas de conteúdo do portal.
 * Prazos, Controles Div Op e Usuários são fixas.
 */
(function () {
  var U = window.U;
  var el = U.el;
  var T = window.Telas.util;
  var contador = 0;

  var TIPOS = {
    PERIODO: { nome: 'Cards com período', texto: 'Cada item tem primeiro e último dia e some sozinho no fim. Bom para operações e eventos.' },
    LISTA: { nome: 'Lista de links', texto: 'Itens sem data obrigatória, que ficam até você remover. Bom para treinamentos e documentos fixos.' }
  };

  var SUBS = [
    { id: 'atalhos', nome: 'Atalhos e aplicativos' },
    { id: 'avisos', nome: 'Avisos por e-mail' },
    { id: 'drive', nome: 'Acesso no Drive' },
    { id: 'abas', nome: 'Abas do portal' },
    { id: 'feriados', nome: 'Feriados' }
  ];

  function tela(ctx, sub) {
    var raiz = el('section');
    var listaEl = el('div');
    if (!SUBS.some(function (x) { return x.id === sub; })) sub = 'atalhos';

    raiz.appendChild(el('div', { class: 'topo-pagina' },
      el('div', null,
        el('h2', { class: 'titulo-pagina' }, 'Controles Div Op'),
        el('p', { class: 'subtitulo' }, 'Área restrita à Divisão.'))));

    raiz.appendChild(el('nav', { class: 'subabas', 'aria-label': 'Seções de Controles Div Op' },
      SUBS.map(function (x) {
        return el('a', { class: 'subabas__item', href: '#/controles/' + x.id, 'aria-current': x.id === sub ? 'page' : false }, x.nome);
      })));

    if (sub === 'avisos') raiz.appendChild(window.Avisos.painel(ctx));
    if (sub === 'atalhos') {
      var ctxAtalhos = Object.assign({}, ctx, { me: Object.assign({}, ctx.me, {
        abas: [{ id: 'controles', titulo: 'Atalhos e aplicativos', tipo: 'LISTA', restrito: true }] }) });
      raiz.appendChild(window.Itens.tela(ctxAtalhos, 'controles', location.hash.split('/')[3] || '', '#/controles/atalhos', true));
    }
    if (sub === 'drive') raiz.appendChild(window.Avisos.painelDrive(ctx));
    if (sub === 'feriados') raiz.appendChild(window.Prazos.painelFeriados(ctx));
    if (sub === 'abas') {
      raiz.appendChild(el('div', { class: 'ficha' },
        el('div', { class: 'topo-pagina' },
          el('div', null,
            el('h3', null, 'Abas do portal'),
            el('p', { class: 'nota' }, 'Início, Prazos, Controles Div Op e Usuários são fixas. As demais você organiza aqui.')),
          el('button', { type: 'button', class: 'btn btn--primario', onclick: function () { janelaAba(null); } }, 'Nova aba')),
        listaEl));
    }

    function abas() { return ctx.me.abas || []; }

    function desenhar() {
      var lista = abas();
      listaEl.replaceChildren(el('ul', { class: 'lista-abas' }, lista.map(function (a, n) {
        return el('li', { class: 'aba-linha' },
          el('div', { class: 'aba-linha__nome' },
            el('span', { class: 'aba-linha__titulo' }, a.titulo),
            el('span', { class: 'nota' }, TIPOS[a.tipo] ? TIPOS[a.tipo].nome : a.tipo),
            a.restrito ? el('span', { class: 'etiqueta etiqueta--atencao' }, 'Só Div Op') : null),
          el('div', { class: 'aba-linha__acoes' },
            el('button', { type: 'button', class: 'btn btn--pequeno', disabled: n === 0, 'aria-label': 'Subir ' + a.titulo, onclick: function () { mover(a, 'sobe'); } }, 'Subir'),
            el('button', { type: 'button', class: 'btn btn--pequeno', disabled: n === lista.length - 1, 'aria-label': 'Descer ' + a.titulo, onclick: function () { mover(a, 'desce'); } }, 'Descer'),
            el('button', { type: 'button', class: 'btn btn--pequeno', onclick: function () { janelaAba(a); } }, 'Editar')));
      })));
    }

    async function mover(a, direcao) {
      var r = await window.Api.chamar('admin.moveTab', { id: a.id, direcao: direcao });
      if (!r.ok) { if (ctx.falhou(r, true)) return; return; }
      ctx.atualizarAbas(r.data.abas);
      desenhar();
    }

    function janelaAba(aba) {
      var id = 'aba-' + (++contador);
      var nova = !aba;
      var f = { titulo: T.campoTexto(id + '-titulo', 'Nome da aba', { valor: nova ? '' : aba.titulo, max: 30, ajuda: 'Até 30 caracteres. Aparece no menu.' }) };
      var tipo = nova ? 'LISTA' : aba.tipo;
      var radios = Object.keys(TIPOS).map(function (k) {
        return el('label', { class: 'opcao opcao--bloco' },
          el('input', { type: 'radio', name: id + '-tipo', value: k, checked: k === tipo }),
          el('span', null, el('strong', null, TIPOS[k].nome), el('span', { class: 'campo__ajuda' }, TIPOS[k].texto)));
      });
      var restrito = el('input', { type: 'checkbox', id: id + '-restrito', checked: !nova && aba.restrito });
      var alerta = el('p', { class: 'alerta alerta--erro', role: 'alert', hidden: true });
      var salvar = el('button', { type: 'submit', class: 'btn btn--primario' }, nova ? 'Criar aba' : 'Salvar alterações');
      var janela;
      function fechar() { janela.close(); janela.remove(); }

      var form = el('form', { novalidate: true, onsubmit: async function (e) {
        e.preventDefault();
        alerta.hidden = true; f.titulo.erro('');
        var titulo = f.titulo.valor();
        if (titulo.length < 2) { f.titulo.erro('Informe o nome da aba.'); f.titulo.controle.focus(); return; }
        var escolhido = form.querySelector('input[type=radio]:checked').value;
        salvar.disabled = true; salvar.textContent = 'Salvando...';
        var r = await window.Api.chamar('admin.saveTab', { id: nova ? undefined : aba.id, titulo: titulo, tipo: escolhido, restrito: restrito.checked });
        salvar.disabled = false; salvar.textContent = nova ? 'Criar aba' : 'Salvar alterações';
        if (!r.ok) {
          if (ctx.falhou(r, true)) return;
          alerta.textContent = r.message; alerta.hidden = false; return;
        }
        window.Itens.limpar();
        ctx.atualizarAbas(r.data.abas);
        fechar(); desenhar();
        ctx.aviso(nova ? 'Aba "' + r.data.aba.titulo + '" criada. Ela já aparece no menu.' : 'Aba salva.');
      } },
        el('div', { class: 'janela__corpo' },
          el('h3', { class: 'janela__titulo', id: id + '-t' }, nova ? 'Nova aba' : 'Editar aba'),
          alerta, f.titulo.wrap,
          el('fieldset', { class: 'conjunto' }, el('legend', { class: 'campo__rotulo' }, 'Tipo'), el('div', { class: 'opcoes opcoes--coluna' }, radios)),
          el('div', { class: 'campo' },
            el('label', { class: 'opcao opcao--linha', for: id + '-restrito' }, restrito, 'Só a Div Op vê esta aba'),
            el('span', { class: 'campo__ajuda' }, 'Marcada, a aba some do menu dos usuários.'))),
        el('div', { class: 'janela__rodape' }, salvar, el('button', { type: 'button', class: 'btn', onclick: fechar }, 'Cancelar')));

      var extra = nova ? null : el('div', { class: 'janela__extra' }, el('p', null, 'Outras ações'),
        el('button', { type: 'button', class: 'btn btn--pequeno btn--perigo', onclick: async function () {
          var sim = await T.confirmar({ titulo: 'Remover a aba "' + aba.titulo + '"?', texto: 'A aba precisa estar sem itens. Depois de removida, ela some do menu de todos.', confirmar: 'Remover aba', perigo: true });
          if (!sim) return;
          var r = await window.Api.chamar('admin.deleteTab', { id: aba.id });
          if (!r.ok) { if (ctx.falhou(r, false)) return; alerta.textContent = r.message; alerta.hidden = false; return; }
          window.Itens.limpar();
          ctx.atualizarAbas(r.data.abas);
          fechar(); desenhar();
          ctx.aviso('Aba removida.');
        } }, 'Remover aba'));

      janela = el('dialog', { class: 'janela', 'aria-labelledby': id + '-t' }, form, extra);
      janela.addEventListener('cancel', function (e) { e.preventDefault(); fechar(); });
      document.body.appendChild(janela);
      janela.showModal();
      f.titulo.controle.focus();
    }

    desenhar();
    return raiz;
  }

  window.Controles = { tela: tela };
})();
