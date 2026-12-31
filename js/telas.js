/* Telas do portal. Cada função devolve um elemento pronto para entrar na página. */
(function () {
  var U = window.U;
  var el = U.el;
  var contadorJanelas = 0;

  /* ---------------------------------------------------------------
   * Peças reutilizáveis
   * --------------------------------------------------------------- */

  function campoTexto(id, rotulo, opc) {
    opc = opc || {};
    var input = el('input', {
      class: 'controle', id: id, name: id, type: 'text', autocomplete: opc.autocomplete || 'off',
      maxlength: opc.max || 100, inputmode: opc.inputmode, value: opc.valor || ''
    });
    var ajuda = opc.ajuda ? el('span', { class: 'campo__ajuda', id: id + '-ajuda' }, opc.ajuda) : null;
    var erro = el('span', { class: 'campo__erro', id: id + '-erro', hidden: true });
    input.setAttribute('aria-describedby', (ajuda ? id + '-ajuda ' : '') + id + '-erro');
    return montarCampo(id, rotulo, input, ajuda, erro);
  }

  function campoSelecao(id, rotulo, opcoes, selecionado, textoVazio) {
    var sel = el('select', { class: 'controle', id: id, name: id },
      textoVazio ? el('option', { value: '' }, textoVazio) : null,
      opcoes.map(function (o) { return el('option', { value: o.valor, selected: o.valor === selecionado }, o.texto); }));
    if (selecionado) sel.value = selecionado;
    var erro = el('span', { class: 'campo__erro', id: id + '-erro', hidden: true });
    sel.setAttribute('aria-describedby', id + '-erro');
    return montarCampo(id, rotulo, sel, null, erro);
  }

  function montarCampo(id, rotulo, controle, ajuda, erro) {
    return {
      wrap: el('div', { class: 'campo' }, el('label', { class: 'campo__rotulo', for: id }, rotulo), controle, ajuda, erro),
      controle: controle,
      valor: function () { return controle.value.trim(); },
      erro: function (msg) {
        erro.textContent = msg || '';
        erro.hidden = !msg;
        controle.setAttribute('aria-invalid', msg ? 'true' : 'false');
      }
    };
  }

  function opcoesPerfil() {
    return [{ valor: 'USUARIO', texto: U.ROTULO_PERFIL.USUARIO }, { valor: 'DIVOP', texto: U.ROTULO_PERFIL.DIVOP }];
  }

  function carregando(texto) {
    return el('div', { class: 'carregando' }, el('p', null, texto), el('div', { class: 'carregando__barra' }));
  }

  /** Janela de confirmação. Devolve uma promessa com true (confirmou) ou false. */
  function confirmar(o) {
    return new Promise(function (resolver) {
      var id = 'janela-' + (++contadorJanelas);
      var janela = el('dialog', { class: 'janela', 'aria-labelledby': id + '-t' },
        el('div', { class: 'janela__corpo' },
          el('h3', { class: 'janela__titulo', id: id + '-t' }, o.titulo),
          el('p', null, o.texto)),
        el('div', { class: 'janela__rodape' },
          el('button', { type: 'button', class: 'btn ' + (o.perigo ? 'btn--perigo-cheio' : 'btn--primario'), onclick: function () { fechar(true); } }, o.confirmar),
          el('button', { type: 'button', class: 'btn', onclick: function () { fechar(false); } }, 'Cancelar')));
      function fechar(v) { janela.close(); janela.remove(); resolver(v); }
      janela.addEventListener('cancel', function (e) { e.preventDefault(); fechar(false); });
      document.body.appendChild(janela);
      janela.showModal();
    });
  }

  /* ---------------------------------------------------------------
   * Entrada (login)
   * --------------------------------------------------------------- */

  function entrada(ctx) {
    var areaBotao = el('div', { class: 'entrada__botao' });
    var acesso = el('div', { class: 'ficha entrada__acesso' }, el('h3', null, 'Acessar o portal'));

    if (window.APP.demo) {
      acesso.appendChild(el('p', { class: 'nota' }, 'Modo demonstração: escolha quem você quer ser para ver cada tela.'));
      acesso.appendChild(el('div', { class: 'demo-perfis' }, Object.keys(window.Demo.PERSONAS).map(function (id) {
        return el('button', { type: 'button', class: 'btn', onclick: function () { window.Api.entrarComoPersona(id); ctx.entrou(); } },
          window.Demo.PERSONAS[id].rotulo);
      })));
    } else {
      acesso.appendChild(areaBotao);
      setTimeout(function () {
        window.Api.mostrarBotaoGoogle(areaBotao, ctx.entrou, function () {
          areaBotao.replaceChildren(el('p', { class: 'alerta alerta--erro' },
            'Não foi possível carregar o login do Google. Confira se a sua rede libera o acesso a accounts.google.com.'));
        });
      }, 0);
    }
    acesso.appendChild(el('p', { class: 'nota' }, 'Pedimos só nome, RE e e-mail. Dados operacionais não ficam neste site.'));

    return el('section', { class: 'entrada' },
      el('div', { class: 'entrada__texto' },
        ctx.mensagemEntrada ? el('p', { class: 'alerta alerta--info', role: 'alert' }, ctx.mensagemEntrada) : null,
        el('h2', null, 'Entre para ver prazos, operações e controles da divisão'),
        el('p', null, 'Use o Gmail ou o e-mail institucional (@policiamilitar.sp.gov.br) que você já usa nas planilhas da Div Op.'),
        el('p', null, 'No primeiro acesso você preenche o cadastro e a Div Op libera o seu perfil. Quando for aprovado, você recebe um e-mail.')),
      acesso);
  }

  /* ---------------------------------------------------------------
   * Cadastro do primeiro acesso
   * --------------------------------------------------------------- */

  function cadastro(ctx) {
    var me = ctx.me;
    var f = {
      nome: campoTexto('cad-nome', 'Nome completo', { valor: me.nomeGoogle, autocomplete: 'name', max: 100 }),
      re: campoTexto('cad-re', 'RE', { ajuda: 'Número e dígito, como 123456-7.', max: 12, inputmode: 'text' })
    };

    var alerta = el('p', { class: 'alerta alerta--erro', role: 'alert', hidden: true });
    var enviar = el('button', { type: 'submit', class: 'btn btn--primario' }, 'Enviar cadastro');

    function validar() {
      var ok = true;
      var nome = f.nome.valor().replace(/\s+/g, ' ');
      if (nome.length < 5 || nome.split(' ').length < 2) { f.nome.erro('Informe o nome completo.'); ok = false; }
      else if (!/^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’.\- ]+$/.test(nome)) { f.nome.erro('Use só letras, espaço, ponto, hífen ou apóstrofo.'); ok = false; }
      else f.nome.erro('');

      var re = f.re.valor().replace(/[\s.]/g, '');
      if (!/^[0-9]{4,9}(-[0-9A-Za-z])?$/.test(re)) { f.re.erro('Informe o RE só com números e o dígito, como 123456-7.'); ok = false; }
      else f.re.erro('');
      return ok;
    }

    var form = el('form', { class: 'ficha', novalidate: true, onsubmit: async function (e) {
      e.preventDefault();
      alerta.hidden = true;
      if (!validar()) {
        var primeiro = form.querySelector('[aria-invalid="true"]');
        if (primeiro) primeiro.focus();
        return;
      }
      enviar.disabled = true;
      enviar.textContent = 'Enviando...';
      var r = await window.Api.chamar('register', { nome: f.nome.valor(), re: f.re.valor() });
      if (r.ok || r.error === 'JA_CADASTRADO') { ctx.recarregar(); return; }
      enviar.disabled = false;
      enviar.textContent = 'Enviar cadastro';
      if (ctx.falhou(r)) return;
      alerta.textContent = r.message;
      alerta.hidden = false;
    } },
      alerta,
      el('div', { class: 'grade-2' }, f.nome.wrap, f.re.wrap),
      el('p', { class: 'nota' }, 'A Div Op avalia o pedido e avisa você por e-mail.'),
      el('div', { class: 'acoes-form' }, enviar,
        el('button', { type: 'button', class: 'btn btn--texto', onclick: ctx.sair }, 'Sair e usar outra conta')));

    return el('section', null,
      el('h2', { class: 'titulo-pagina' }, 'Complete seu cadastro'),
      el('p', { class: 'subtitulo' }, 'Conta Google: ' + me.email),
      form);
  }

  /* ---------------------------------------------------------------
   * Situação do cadastro (pendente, recusado, bloqueado)
   * --------------------------------------------------------------- */

  function situacaoDaConta(ctx) {
    var u = ctx.me.usuario;
    var textos = {
      PENDENTE: {
        titulo: 'Cadastro enviado',
        corpo: 'A Div Op precisa aprovar o seu acesso. Quando isso acontecer, você recebe um e-mail e já pode entrar.',
        classe: 'etiqueta--atencao'
      },
      RECUSADO: {
        titulo: 'Cadastro não aprovado',
        corpo: 'Procure a Div Op do batalhão para conferir seus dados.',
        classe: 'etiqueta--urgente'
      },
      BLOQUEADO: {
        titulo: 'Acesso bloqueado',
        corpo: 'Procure a Div Op do batalhão para saber o motivo.',
        classe: 'etiqueta--urgente'
      }
    }[u.status];

    return el('section', null,
      el('h2', { class: 'titulo-pagina' }, textos.titulo),
      el('p', { class: 'subtitulo' }, textos.corpo),
      el('div', { class: 'ficha ficha--atencao' },
        el('p', null, el('span', { class: 'etiqueta ' + textos.classe }, U.ROTULO_STATUS[u.status])),
        el('dl', { class: 'dados' },
          el('dt', null, 'Nome'), el('dd', null, u.nome),
          el('dt', null, 'RE'), el('dd', null, u.re),
          el('dt', null, 'E-mail'), el('dd', null, u.email),
          el('dt', null, 'Pedido'), el('dd', null, U.descricaoPerfil(u)),
          el('dt', null, 'Enviado em'), el('dd', null, U.dataHora(u.criado_em))),
        el('div', { class: 'acoes-form' },
          u.status === 'PENDENTE' ? el('button', { type: 'button', class: 'btn btn--primario', onclick: ctx.recarregar }, 'Verificar de novo') : null,
          el('button', { type: 'button', class: 'btn', onclick: ctx.sair }, 'Sair'))));
  }

  /* ---------------------------------------------------------------
   * Início
   * --------------------------------------------------------------- */

  function inicio(ctx) {
    var u = ctx.me.usuario;
    var ehAdmin = u.perfil === 'DIVOP';
    var pendentes = ehAdmin && ctx.me.resumo ? ctx.me.resumo.PENDENTE : 0;

    return el('section', null,
      el('h2', { class: 'titulo-pagina' }, 'Olá, ' + U.primeiroNome(u.nome)),
      el('p', { class: 'subtitulo' }, U.descricaoPerfil(u)),

      ehAdmin ? (pendentes > 0
        ? el('div', { class: 'ficha ficha--atencao' },
          el('h3', null, pendentes === 1 ? '1 cadastro aguardando aprovação' : pendentes + ' cadastros aguardando aprovação'),
          el('p', null, 'Revise os pedidos e escolha o perfil de cada pessoa.'),
          el('a', { class: 'btn btn--primario', href: '#/usuarios' }, 'Revisar cadastros'))
        : el('div', { class: 'ficha' },
          el('h3', null, 'Nenhum cadastro aguardando'),
          el('p', { class: 'nota' }, 'Quando alguém pedir acesso, você recebe um e-mail e o pedido aparece aqui.'))) : null,

      el('div', { class: 'atalhos' }, [['prazos', 'Prazos', 'O que entregar e quando.']].concat(
        (ctx.me.abas || []).map(function (a) {
          return [a.id, a.titulo, a.tipo === 'PERIODO' ? 'Itens com período; saem sozinhos no fim.' : 'Links e materiais.'];
        })).map(function (a) {
        return el('a', { class: 'atalho', href: '#/' + a[0] },
          el('span', { class: 'atalho__titulo' }, a[1]), el('span', { class: 'atalho__texto' }, a[2]));
      })));
  }

  /* ---------------------------------------------------------------
   * Administração de usuários
   * --------------------------------------------------------------- */

  function usuarios(ctx) {
    var estado = { lista: null, aba: 'PENDENTE', busca: '' };
    var abasEl = el('div', { class: 'abas', role: 'tablist', 'aria-label': 'Situação do cadastro' });
    var buscaEl = el('input', {
      class: 'controle', type: 'search', placeholder: 'Buscar por nome, RE ou e-mail', 'aria-label': 'Buscar usuário',
      oninput: function (e) { estado.busca = e.target.value; desenharLista(); }
    });
    var listaEl = el('div');
    var raiz = el('section', null,
      el('h2', { class: 'titulo-pagina' }, 'Usuários'),
      el('p', { class: 'subtitulo' }, 'Aprove cadastros, ajuste perfis e bloqueie acessos.'),
      el('p', null, el('button', { type: 'button', class: 'btn btn--primario', id: 'btn-cadastrar-usuario', onclick: function () { janelaCadastrar(); } }, 'Cadastrar usuário')),
      abasEl,
      el('div', { class: 'busca' }, buscaEl),
      listaEl);
    listaEl.appendChild(carregando('Carregando usuários...'));

    function classificar(u) { return u.status === 'PENDENTE' ? 'PENDENTE' : (u.status === 'APROVADO' ? 'APROVADO' : 'OUTROS'); }

    function contar() {
      var c = { PENDENTE: 0, APROVADO: 0, OUTROS: 0 };
      estado.lista.forEach(function (u) { c[classificar(u)]++; });
      return c;
    }

    function sincronizarResumo() {
      var r = { PENDENTE: 0, APROVADO: 0, RECUSADO: 0, BLOQUEADO: 0 };
      estado.lista.forEach(function (u) { r[u.status]++; });
      ctx.atualizarResumo(r);
    }

    function desenharAbas() {
      var c = contar();
      var defs = [['PENDENTE', 'Aguardando aprovação'], ['APROVADO', 'Aprovados'], ['OUTROS', 'Recusados e bloqueados']];
      abasEl.replaceChildren.apply(abasEl, defs.map(function (d) {
        return el('button', {
          type: 'button', class: 'aba', role: 'tab', 'aria-selected': String(estado.aba === d[0]),
          onclick: function () { estado.aba = d[0]; desenharAbas(); desenharLista(); }
        }, d[1], el('span', { class: 'aba__n' }, '(' + c[d[0]] + ')'));
      }));
    }

    function filtrar() {
      var q = U.simplificar(estado.busca);
      var itens = estado.lista.filter(function (u) {
        if (classificar(u) !== estado.aba) return false;
        if (!q) return true;
        return U.simplificar([u.nome, u.re, u.email, u.email_secao].join(' ')).indexOf(q) >= 0;
      });
      itens.sort(function (a, b) {
        if (estado.aba === 'PENDENTE') return a.criado_em < b.criado_em ? -1 : 1;
        return U.simplificar(a.nome) < U.simplificar(b.nome) ? -1 : 1;
      });
      return itens;
    }

    function desenharLista() {
      var itens = filtrar();
      if (!itens.length) {
        var textos = {
          PENDENTE: ['Nenhum cadastro aguardando', 'Quando alguém pedir acesso, o pedido aparece aqui.'],
          APROVADO: ['Nenhum usuário aprovado ainda', 'Aprove um cadastro para ele aparecer aqui.'],
          OUTROS: ['Nenhum usuário recusado ou bloqueado', 'Quem for recusado ou bloqueado aparece aqui.']
        }[estado.aba];
        listaEl.replaceChildren(el('div', { class: 'ficha vazio' },
          el('h3', null, estado.busca ? 'Ninguém encontrado' : textos[0]),
          el('p', { class: 'nota' }, estado.busca ? 'Confira a escrita ou limpe a busca.' : textos[1])));
        return;
      }
      listaEl.replaceChildren(el('ul', { class: 'lista' }, itens.map(function (u) { return el('li', null, ficha(u)); })));
    }

    /* ---- uma pessoa ---- */

    function pessoa(u) {
      return el('div', null,
        el('h3', { class: 'usuario__nome' }, u.nome),
        el('p', { class: 'usuario__email' }, u.email),
        (u.email_secao && u.email_secao !== u.email) ? el('p', { class: 'usuario__email' }, u.email_secao + ' (seção)') : null,
        el('p', { class: 'usuario__meta' }, 'RE ' + (u.re || 'não informado')));
    }

    function ficha(u) {
      if (u.status === 'PENDENTE') return fichaPendente(u);
      return fichaSimples(u);
    }

    function fichaPendente(u) {
      var perfil = campoSelecao('p-' + btoa(u.email).replace(/=/g, ''), 'Perfil', opcoesPerfil(), u.perfil);
      var aprovar = el('button', { type: 'button', class: 'btn btn--primario', onclick: function () {
        agir(u, 'aprovar', { perfil: perfil.valor() }, aprovar);
      } }, 'Aprovar');
      var recusar = el('button', { type: 'button', class: 'btn btn--perigo', onclick: async function () {
        var sim = await confirmar({ titulo: 'Recusar este cadastro?', texto: 'O pedido de ' + u.nome + ' será recusado e a pessoa fica sem acesso. Você pode reabrir depois.', confirmar: 'Recusar cadastro', perigo: true });
        if (sim) agir(u, 'recusar', {}, recusar);
      } }, 'Recusar');

      return el('article', { class: 'usuario usuario--pendente' },
        el('div', null, pessoa(u),
          el('p', { class: 'usuario__meta' }, 'Pediu acesso em ' + U.dataHora(u.criado_em)),
          el('p', { class: 'usuario__linha' },
            el('span', { class: 'etiqueta etiqueta--atencao' }, 'Aguardando aprovação'))),
        el('div', null,
          el('div', { class: 'usuario__escolhas' }, perfil.wrap),
          el('div', { class: 'usuario__acoes' }, aprovar, recusar)));
    }

    function fichaSimples(u) {
      var botoes = [];
      if (u.status === 'APROVADO') {
        botoes.push(el('button', { type: 'button', class: 'btn btn--pequeno', onclick: function () { janelaEditar(u); } }, 'Editar'));
      } else if (u.status === 'BLOQUEADO') {
        var desb = el('button', { type: 'button', class: 'btn btn--pequeno', onclick: function () { agir(u, 'desbloquear', {}, desb); } }, 'Liberar acesso');
        botoes.push(desb);
      } else if (u.status === 'RECUSADO') {
        var reab = el('button', { type: 'button', class: 'btn btn--pequeno', onclick: function () { agir(u, 'reabrir', {}, reab); } }, 'Reabrir cadastro');
        botoes.push(reab);
      }
      if (u.status === 'BLOQUEADO' || u.status === 'RECUSADO') {
        botoes.push(el('button', { type: 'button', class: 'btn btn--pequeno btn--perigo', onclick: function () { removerComConfirmacao(u); } }, 'Remover'));
      }

      var etiquetaStatus = u.status === 'APROVADO' ? null
        : el('span', { class: 'etiqueta etiqueta--urgente' }, U.ROTULO_STATUS[u.status]);

      return el('article', { class: 'usuario usuario--simples' },
        el('div', null, pessoa(u),
          el('p', { class: 'usuario__linha' },
            el('span', { class: 'etiqueta' }, U.ROTULO_PERFIL[u.perfil] || u.perfil),
            u.fixo ? el('span', { class: 'etiqueta etiqueta--ok' }, 'Administrador fixo') : null,
            etiquetaStatus),
          u.ultimo_acesso ? el('p', { class: 'usuario__meta' }, 'Último acesso em ' + U.dataHora(u.ultimo_acesso)) : null),
        el('div', { class: 'usuario__acoes' }, botoes));
    }

    /* ---- ações ---- */

    var MENSAGENS = {
      aprovar: function (u, r) { return 'Cadastro de ' + U.primeiroNome(u.nome) + ' aprovado.' + (r.emailEnviado ? ' A pessoa foi avisada por e-mail.' : ' O e-mail de aviso não foi enviado: avise a pessoa.'); },
      recusar: function (u) { return 'Cadastro de ' + U.primeiroNome(u.nome) + ' recusado.'; },
      reabrir: function (u) { return 'Cadastro de ' + U.primeiroNome(u.nome) + ' voltou para a fila.'; },
      bloquear: function (u) { return 'Acesso de ' + U.primeiroNome(u.nome) + ' bloqueado.'; },
      desbloquear: function (u) { return 'Acesso de ' + U.primeiroNome(u.nome) + ' liberado de novo.'; },
      editar: function (u) { return 'Dados de ' + U.primeiroNome(u.nome) + ' salvos.'; },
      remover: function (u) { return 'Usuário ' + u.nome + ' removido.'; }
    };

    /** Envia a ação ao servidor. Devolve true se deu certo. */
    async function agir(u, acao, extras, botao) {
      var rotulo = botao ? botao.textContent : '';
      if (botao) { botao.disabled = true; botao.textContent = 'Aguarde...'; }
      var r = await window.Api.chamar('admin.setUser', Object.assign({ email: u.email, acao: acao }, extras));
      if (!r.ok) {
        if (botao) { botao.disabled = false; botao.textContent = rotulo; }
        ctx.falhou(r, true);
        return false;
      }
      var i = estado.lista.findIndex(function (x) { return x.email === u.email; });
      if (r.data.removido) estado.lista.splice(i, 1);
      else estado.lista[i] = r.data.usuario;
      sincronizarResumo();
      desenharAbas();
      desenharLista();
      ctx.aviso(MENSAGENS[acao](u, r.data));
      return true;
    }

    async function removerComConfirmacao(u) {
      var sim = await confirmar({
        titulo: 'Remover este usuário?',
        texto: u.nome + ' perde o acesso e o cadastro é apagado. Se precisar de acesso de novo, a pessoa terá de se cadastrar outra vez.',
        confirmar: 'Remover usuário', perigo: true
      });
      if (sim) return agir(u, 'remover', {}, null);
      return false;
    }

    var DICA_EMAILS = 'Preencha pelo menos um. Com qualquer um dos dois a pessoa consegue entrar.';

    function janelaCadastrar() {
      var id = 'janela-' + (++contadorJanelas);
      var f = {
        nome: campoTexto(id + '-nome', 'Nome completo', { max: 100 }),
        re: campoTexto(id + '-re', 'RE', { max: 12, inputmode: 'numeric' }),
        perfil: campoSelecao(id + '-perfil', 'Perfil', opcoesPerfil(), 'USUARIO'),
        email: campoTexto(id + '-email', 'E-mail funcional ou Gmail', { max: 254 }),
        secao: campoTexto(id + '-secao', 'E-mail da seção (PMESP)', { max: 254 })
      };
      var alerta = el('p', { class: 'alerta alerta--erro', role: 'alert', hidden: true });
      var salvar = el('button', { type: 'submit', class: 'btn btn--primario' }, 'Cadastrar usuário');
      var janela;
      function fechar() { janela.close(); janela.remove(); }

      var form = el('form', { novalidate: true, onsubmit: async function (e) {
        e.preventDefault();
        alerta.hidden = true;
        if (!f.email.valor().trim() && !f.secao.valor().trim()) {
          alerta.textContent = 'Informe pelo menos um e-mail: o funcional/pessoal ou o da seção.'; alerta.hidden = false;
          return;
        }
        salvar.disabled = true; salvar.textContent = 'Cadastrando...';
        var r = await window.Api.chamar('admin.createUser', {
          nome: f.nome.valor(), re: f.re.valor(), perfil: f.perfil.valor(),
          email: f.email.valor(), email_secao: f.secao.valor()
        });
        salvar.disabled = false; salvar.textContent = 'Cadastrar usuário';
        if (!r.ok) {
          if (ctx.falhou(r, true)) return;
          alerta.textContent = r.message; alerta.hidden = false;
          return;
        }
        estado.lista.push(r.data.usuario);
        estado.aba = 'APROVADO'; estado.busca = ''; buscaEl.value = '';
        fechar();
        sincronizarResumo(); desenharAbas(); desenharLista();
        ctx.aviso(U.primeiroNome(r.data.usuario.nome) + ' foi cadastrado e já pode entrar.' + (r.data.emailEnviado ? ' A pessoa foi avisada por e-mail.' : ' O e-mail de aviso não foi enviado: avise a pessoa.'));
      } },
        el('div', { class: 'janela__corpo' },
          el('h3', { class: 'janela__titulo', id: id + '-t' }, 'Cadastrar usuário'),
          el('p', { class: 'nota' }, 'O cadastro já entra aprovado.'),
          alerta,
          f.nome.wrap, f.re.wrap, f.perfil.wrap, f.email.wrap, f.secao.wrap,
          el('p', { class: 'nota' }, el('strong', null, 'Preencha pelo menos um e-mail.'), ' O e-mail da seção precisa ser @policiamilitar.sp.gov.br.')),
        el('div', { class: 'janela__rodape' }, salvar,
          el('button', { type: 'button', class: 'btn', onclick: fechar }, 'Cancelar')));
      janela = el('dialog', { class: 'janela', 'aria-labelledby': id + '-t' }, form);
      janela.addEventListener('cancel', function (e) { e.preventDefault(); fechar(); });
      document.body.appendChild(janela);
      janela.showModal();
    }

    function janelaEditar(u) {
      var id = 'janela-' + (++contadorJanelas);
      var f = {
        nome: campoTexto(id + '-nome', 'Nome completo', { valor: u.nome, max: 100 }),
        re: campoTexto(id + '-re', 'RE', { valor: u.re, max: 12 }),
        perfil: campoSelecao(id + '-perfil', 'Perfil', opcoesPerfil(), u.perfil),
        secao: campoTexto(id + '-secao', 'E-mail da seção (PMESP)', { valor: (u.email_secao && u.email_secao !== u.email) ? u.email_secao : '', max: 254, ajuda: 'Somente @policiamilitar.sp.gov.br.' })
      };
      var secaoTravada = !!u.email_secao && u.email_secao === u.email;
      if (secaoTravada) f.secao.controle.disabled = true;
      if (u.fixo) f.perfil.controle.disabled = true;
      var alerta = el('p', { class: 'alerta alerta--erro', role: 'alert', hidden: true });
      var salvar = el('button', { type: 'submit', class: 'btn btn--primario' }, 'Salvar alterações');
      var janela;

      function fechar() { janela.close(); janela.remove(); }

      var form = el('form', { novalidate: true, onsubmit: async function (e) {
        e.preventDefault();
        alerta.hidden = true;
        salvar.disabled = true; salvar.textContent = 'Salvando...';
        var r = await window.Api.chamar('admin.setUser', Object.assign({
          email: u.email, acao: 'editar', nome: f.nome.valor(), re: f.re.valor(),
          perfil: f.perfil.valor()
        }, secaoTravada ? {} : { email_secao: f.secao.valor() }));
        salvar.disabled = false; salvar.textContent = 'Salvar alterações';
        if (!r.ok) {
          if (ctx.falhou(r, true)) return;
          alerta.textContent = r.message; alerta.hidden = false;
          return;
        }
        var i = estado.lista.findIndex(function (x) { return x.email === u.email; });
        estado.lista[i] = r.data.usuario;
        fechar();
        desenharAbas(); desenharLista();
        ctx.aviso(MENSAGENS.editar(r.data.usuario));
      } },
        el('div', { class: 'janela__corpo' },
          el('h3', { class: 'janela__titulo', id: id + '-t' }, 'Editar ' + U.primeiroNome(u.nome)),
          el('p', { class: 'nota' }, u.email),
          alerta,
          f.nome.wrap, f.re.wrap,
          f.perfil.wrap, f.secao.wrap),
        el('div', { class: 'janela__rodape' }, salvar,
          el('button', { type: 'button', class: 'btn', onclick: fechar }, 'Cancelar')));

      var extra = u.fixo
        ? el('div', { class: 'janela__extra' }, el('p', null, 'Administrador fixo: o perfil e o acesso só mudam na configuração do script.'))
        : el('div', { class: 'janela__extra' }, el('p', null, 'Outras ações'),
          el('button', { type: 'button', class: 'btn btn--pequeno btn--perigo', onclick: async function () {
            var sim = await confirmar({ titulo: 'Bloquear este acesso?', texto: u.nome + ' deixa de entrar no portal até você liberar de novo.', confirmar: 'Bloquear acesso', perigo: true });
            if (sim) { fechar(); agir(u, 'bloquear', {}, null); }
          } }, 'Bloquear acesso'),
          el('button', { type: 'button', class: 'btn btn--pequeno btn--perigo', onclick: async function () {
            fechar();
            await removerComConfirmacao(u);
          } }, 'Remover usuário'));

      janela = el('dialog', { class: 'janela', 'aria-labelledby': id + '-t' }, form, extra);
      janela.addEventListener('cancel', function (e) { e.preventDefault(); fechar(); });
      document.body.appendChild(janela);
      janela.showModal();
    }

    /* ---- carga inicial ---- */
    window.Api.chamar('admin.listUsers').then(function (r) {
      if (!r.ok) {
        if (ctx.falhou(r, true)) return;
        listaEl.replaceChildren(el('p', { class: 'alerta alerta--erro' }, r.message));
        return;
      }
      estado.lista = r.data.usuarios;
      if (!contar().PENDENTE) estado.aba = 'APROVADO';
      sincronizarResumo();
      desenharAbas();
      desenharLista();
    });

    return raiz;
  }

  window.Telas = {
    carregando: carregando, entrada: entrada, cadastro: cadastro,
    situacaoDaConta: situacaoDaConta, inicio: inicio, usuarios: usuarios,
    util: { campoTexto: campoTexto, campoSelecao: campoSelecao, montarCampo: montarCampo, confirmar: confirmar, carregando: carregando }
  };
})();
