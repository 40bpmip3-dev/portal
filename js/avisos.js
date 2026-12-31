/*
 * AVISOS POR E-MAIL E ACESSO NO DRIVE (só Div Op, dentro de Controles Div Op)
 * Nada é enviado sozinho: a Div Op escolhe o prazo, confere o texto padrão, escolhe quem recebe e clica em Enviar.
 * Tudo sai pela conta dona do Apps Script.
 */
(function () {
  var U = window.U;
  var el = U.el;
  var T = window.Telas.util;
  var C = window.CalcPrazo;
  var contador = 0;
  var REGEX_EMAIL = /^[^\s@<>"',;()\[\]\\]+@[^\s@<>"',;()\[\]\\]+\.[^\s@<>"',;()\[\]\\]{2,}$/;

  /* ---------- lista de pessoas aprovadas, com busca e marcar todos ---------- */
  function seletorPessoas(pessoas, aoMudar) {
    var id = 'pes-' + (++contador);
    var busca = el('input', { class: 'controle', id: id + '-busca', type: 'search', placeholder: 'Buscar por nome ou e-mail', autocomplete: 'off' });
    var marcadas = {};
    var listaEl = el('div', { class: 'pessoas__lista', role: 'group', 'aria-label': 'Pessoas aprovadas' });
    var resumo = el('span', { class: 'nota', 'aria-live': 'polite' });

    function visiveis() {
      var termo = U.simplificar(busca.value);
      return pessoas.filter(function (p) { return !termo || U.simplificar(p.nome + ' ' + p.email).indexOf(termo) >= 0; });
    }
    function selecionados() { return pessoas.filter(function (p) { return marcadas[p.email]; }).map(function (p) { return p.email; }); }
    function atualizarResumo(avisar) {
      var n = selecionados().length;
      resumo.textContent = n === 0 ? 'Ninguém marcado.' : n === 1 ? '1 pessoa marcada.' : n + ' pessoas marcadas.';
      if (avisar !== false && aoMudar) aoMudar();
    }
    function desenhar() {
      var lista = visiveis();
      listaEl.replaceChildren(el('div', null, lista.length ? lista.map(function (p) {
        return el('label', { class: 'pessoa' },
          el('input', { type: 'checkbox', checked: !!marcadas[p.email], onchange: function (e) { marcadas[p.email] = e.target.checked; atualizarResumo(true); } }),
          el('span', { class: 'pessoa__nome' }, p.nome),
          el('span', { class: 'pessoa__email' }, p.email));
      }) : el('p', { class: 'nota' }, pessoas.length ? 'Ninguém encontrado com essa busca.' : 'Não há pessoas aprovadas.')));
    }
    busca.addEventListener('input', desenhar);

    var no = el('div', { class: 'pessoas' },
      el('label', { class: 'campo__rotulo', for: id + '-busca' }, 'Quem recebe'),
      busca,
      el('div', { class: 'pessoas__acoes' },
        el('button', { type: 'button', class: 'btn btn--pequeno', onclick: function () { visiveis().forEach(function (p) { marcadas[p.email] = true; }); desenhar(); atualizarResumo(true); } }, 'Marcar todos da lista'),
        el('button', { type: 'button', class: 'btn btn--pequeno', onclick: function () { marcadas = {}; desenhar(); atualizarResumo(true); } }, 'Limpar'),
        resumo),
      listaEl);
    desenhar(); atualizarResumo(false);
    return { no: no, emails: selecionados };
  }

  function emailsDoTexto(t) {
    return String(t || '').split(/[\s,;]+/).map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean);
  }

  async function carregarPessoas(ctx) {
    var r = await window.Api.chamar('admin.listUsers');
    if (!r.ok) return r;
    return { ok: true, data: r.data.usuarios.filter(function (u) { return u.status === 'APROVADO'; })
      .sort(function (a, b) { return U.simplificar(a.nome) < U.simplificar(b.nome) ? -1 : 1; }) };
  }

  /* ---------- texto padrão do aviso ---------- */
  function textoPadrao(item) {
    var p = item.prazo, x = item.prox;
    var data = C.DIAS[C.diaSemana(x.data)] + ', ' + C.dataBr(x.data);
    var hora = p.hora ? ', até as ' + p.hora.replace(':00', 'h').replace(':', 'h') : '';
    var quando = x.encerrado ? 'foi encerrado em ' + data
      : x.dias === 0 ? 'vence hoje (' + data + hora + ')'
      : x.dias === 1 ? 'vence amanhã (' + data + hora + ')'
      : 'vence em ' + x.dias + ' dias (' + data + hora + ')';
    var linhas = ['Prezados,', '', 'o prazo de "' + p.titulo + '" ' + quando + '.'];
    if (p.complemento) linhas.push(p.complemento);
    if (p.planilha_url) linhas.push('', ({ PLANILHA: 'Planilha para preenchimento', PASTA: 'Pasta para envio dos arquivos', FORMULARIO: 'Formulário para preenchimento', DOCUMENTO: 'Documento', SITE: 'Link' }[p.link_tipo || 'PLANILHA']) + ': ' + p.planilha_url);
    linhas.push('', 'Em caso de dúvida, procurem a Divisão Operacional.', '', 'Atenciosamente,', 'Divisão Operacional - 40º BPM/I');
    return { assunto: 'Aviso de prazo: ' + p.titulo + (x.dias === 0 && !x.encerrado ? ' (vence hoje)' : ''), mensagem: linhas.join('\n') };
  }

  /* ---------- painel de avisos ---------- */
  function painelAvisos(ctx) {
    var id = 'av-' + (++contador);
    var corpo = el('div', null, T.carregando('Carregando...'));
    var raiz = el('div', { class: 'ficha' },
      el('h3', null, 'Avisos por e-mail'),
      el('p', { class: 'nota' }, 'Escolha o prazo, confira o texto padrão (você pode alterar), marque quem recebe e envie. O aviso sai pela conta do portal; as pessoas recebem em cópia oculta e, ao responder, a resposta vai para o seu e-mail.'),
      corpo);

    Promise.all([carregarPessoas(ctx), window.Prazos.carregar(false), window.Api.chamar('admin.listAvisos')]).then(function (res) {
      var pessoasR = res[0], prazosR = res[1], histR = res[2];
      var falha = [pessoasR, prazosR, histR].filter(function (r) { return !r.ok; })[0];
      if (falha) { if (ctx.falhou(falha, false)) return; corpo.replaceChildren(el('p', { class: 'alerta alerta--erro', role: 'alert' }, falha.message)); return; }
      montar(pessoasR.data, window.Prazos.calcular(prazosR.data).filter(function (x) { return x.prazo.ativo; }), histR.data);
    });

    function montar(pessoas, itens, hist) {
      var historico = hist.avisos, restante = hist.restante;
      var editado = false;

      var selPrazo = el('select', { class: 'controle', id: id + '-prazo' },
        el('option', { value: '' }, 'Aviso avulso (sem prazo)'),
        itens.map(function (x) { return el('option', { value: x.prazo.id }, x.prazo.titulo + ' (' + (x.prox.encerrado ? 'encerrado' : x.sit.texto.toLowerCase()) + ')'); }));
      var assunto = el('input', { class: 'controle', id: id + '-assunto', type: 'text', maxlength: 150, autocomplete: 'off' });
      var mensagem = el('textarea', { class: 'controle controle--area', id: id + '-msg', rows: 10, maxlength: 2000 });
      var extras = el('input', { class: 'controle', id: id + '-extras', type: 'text', placeholder: 'comandante@exemplo.com, outra@exemplo.com', autocomplete: 'off' });
      var erro = el('p', { class: 'alerta alerta--erro', role: 'alert', hidden: true });
      var ok = el('p', { class: 'alerta alerta--ok', role: 'status', hidden: true });
      var contagem = el('p', { class: 'nota', 'aria-live': 'polite' });
      var enviar = el('button', { type: 'submit', class: 'btn btn--primario' }, 'Enviar aviso');
      var histEl = el('div');

      assunto.addEventListener('input', function () { editado = true; });
      mensagem.addEventListener('input', function () { editado = true; });

      var pessoasSel = seletorPessoas(pessoas, atualizarContagem);
      function destinos() { return { usuarios: pessoasSel.emails(), extras: emailsDoTexto(extras.value) }; }
      function total() { var d = destinos(); return d.usuarios.length + d.extras.filter(function (e) { return d.usuarios.indexOf(e) < 0; }).length; }
      function atualizarContagem() {
        var n = total();
        contagem.textContent = (n === 1 ? '1 destinatário.' : n + ' destinatários.') + (restante !== undefined ? ' A conta ainda pode enviar ' + restante + ' e-mails hoje.' : '');
      }
      extras.addEventListener('input', function () { erro.hidden = true; atualizarContagem(); });

      var ultimoPrazo = '';
      selPrazo.addEventListener('change', async function () {
        if (editado && (assunto.value || mensagem.value)) {
          var sim = await T.confirmar({ titulo: 'Trocar o texto?', texto: 'Você alterou o texto do aviso. Trocar o prazo substitui o assunto e a mensagem pelo texto padrão do novo prazo.', confirmar: 'Trocar o texto' });
          if (!sim) { selPrazo.value = ultimoPrazo; return; }
        }
        ultimoPrazo = selPrazo.value;
        preencher();
      });
      function preencher() {
        var item = itens.filter(function (x) { return x.prazo.id === selPrazo.value; })[0];
        if (item) { var t = textoPadrao(item); assunto.value = t.assunto; mensagem.value = t.mensagem; }
        else { assunto.value = ''; mensagem.value = ''; }
        editado = false;
      }

      function desenharHistorico() {
        histEl.replaceChildren(el('div', null,
          el('h4', { class: 'subsecao' }, 'Últimos avisos enviados'),
          historico.length ? el('ul', { class: 'historico' }, historico.map(function (a) {
            return el('li', null,
              el('span', { class: 'historico__data' }, U.dataHora(a.data_hora.replace(' ', 'T'))),
              el('span', { class: 'historico__assunto' }, a.assunto),
              el('span', { class: 'nota' }, a.qtd + (a.qtd === 1 ? ' pessoa' : ' pessoas') + ' · ' + (a.enviado_por || '')));
          })) : el('p', { class: 'nota' }, 'Nenhum aviso enviado ainda.')));
      }

      var form = el('form', { novalidate: true, onsubmit: async function (e) {
        e.preventDefault(); erro.hidden = true; ok.hidden = true;
        var d = destinos();
        if (assunto.value.trim().length < 3) { erro.textContent = 'Informe o assunto do aviso.'; erro.hidden = false; assunto.focus(); return; }
        if (mensagem.value.trim().length < 5) { erro.textContent = 'Escreva a mensagem do aviso.'; erro.hidden = false; mensagem.focus(); return; }
        var ruim = d.extras.filter(function (x) { return !REGEX_EMAIL.test(x); })[0];
        if (ruim) { erro.textContent = 'E-mail inválido: ' + ruim; erro.hidden = false; extras.focus(); return; }
        var n = total();
        if (n === 0) { erro.textContent = 'Marque pelo menos uma pessoa ou digite um e-mail.'; erro.hidden = false; return; }
        var sim = await T.confirmar({ titulo: 'Enviar o aviso?', texto: 'O aviso "' + assunto.value.trim() + '" será enviado para ' + n + (n === 1 ? ' pessoa.' : ' pessoas.') + ' Não dá para desfazer o envio.', confirmar: 'Enviar agora' });
        if (!sim) return;
        enviar.disabled = true; enviar.textContent = 'Enviando...';
        var r = await window.Api.chamar('admin.sendAviso', { prazo_id: selPrazo.value || undefined, assunto: assunto.value, mensagem: mensagem.value, usuarios: d.usuarios, extras: d.extras });
        enviar.disabled = false; enviar.textContent = 'Enviar aviso';
        if (!r.ok) { if (ctx.falhou(r, true)) return; erro.textContent = r.message; erro.hidden = false; return; }
        historico = r.data.avisos; restante = r.data.restante;
        desenharHistorico(); atualizarContagem();
        ok.textContent = 'Aviso enviado para ' + r.data.enviados + (r.data.enviados === 1 ? ' pessoa.' : ' pessoas.');
        ok.hidden = false;
        ctx.aviso('Aviso enviado.');
      } },
        erro, ok,
        el('div', { class: 'campo' }, el('label', { class: 'campo__rotulo', for: id + '-prazo' }, 'Sobre qual prazo?'), selPrazo),
        el('div', { class: 'campo' }, el('label', { class: 'campo__rotulo', for: id + '-assunto' }, 'Assunto'), assunto),
        el('div', { class: 'campo' }, el('label', { class: 'campo__rotulo', for: id + '-msg' }, 'Mensagem'), mensagem),
        pessoasSel.no,
        el('div', { class: 'campo' },
          el('label', { class: 'campo__rotulo', for: id + '-extras' }, 'Outros e-mails (opcional)'), extras,
          el('span', { class: 'campo__ajuda' }, 'Para quem não tem cadastro no portal, como comandantes. Separe por vírgula.')),
        contagem,
        el('div', { class: 'acoes-form' }, enviar));

      corpo.replaceChildren(el('div', null, form, histEl));
      atualizarContagem(); desenharHistorico();
    }
    return raiz;
  }

  /* ---------- painel de acesso no Drive ---------- */
  function painelDrive(ctx) {
    var id = 'dr-' + (++contador);
    var corpo = el('div', null, T.carregando('Carregando...'));
    var raiz = el('div', { class: 'ficha' },
      el('h3', null, 'Acesso às planilhas no Drive'),
      el('p', { class: 'nota' }, 'Libera (ou retira) o acesso de pessoas aprovadas a uma planilha, documento ou pasta do Drive. Só aparecem aqui quem já foi aprovado no portal. O Google avisa cada pessoa por e-mail.'),
      corpo);

    Promise.all([carregarPessoas(ctx), window.Prazos.carregar(false)]).then(function (res) {
      var falha = res.filter(function (r) { return !r.ok; })[0];
      if (falha) { if (ctx.falhou(falha, false)) return; corpo.replaceChildren(el('p', { class: 'alerta alerta--erro', role: 'alert' }, falha.message)); return; }
      montar(res[0].data, res[1].data.prazos.filter(function (p) { return p.planilha_url; }));
    });

    function montar(pessoas, comPlanilha) {
      var selArq = el('select', { class: 'controle', id: id + '-arq' },
        el('option', { value: '' }, 'Outro link do Drive'),
        comPlanilha.map(function (p) { return el('option', { value: p.planilha_url }, window.Prazos.tipoLink(p.link_tipo).texto + ': ' + p.titulo); }));
      var url = el('input', { class: 'controle', id: id + '-url', type: 'text', inputmode: 'url', placeholder: 'https://docs.google.com/spreadsheets/d/...', autocomplete: 'off' });
      selArq.addEventListener('change', function () { url.value = selArq.value; });
      var erro = el('p', { class: 'alerta alerta--erro', role: 'alert', hidden: true });
      var resultado = el('div', { role: 'status' });
      var botao = el('button', { type: 'submit', class: 'btn btn--primario' }, 'Liberar acesso');
      var papeis = el('fieldset', { class: 'conjunto' }, el('legend', { class: 'campo__rotulo' }, 'Nível de acesso'),
        el('div', { class: 'opcoes opcoes--coluna' },
          el('label', { class: 'opcao opcao--linha' }, el('input', { type: 'radio', name: id + '-papel', value: 'EDITOR', checked: true }), 'Editor (preenche a planilha)'),
          el('label', { class: 'opcao opcao--linha' }, el('input', { type: 'radio', name: id + '-papel', value: 'LEITOR' }), 'Leitor (só visualiza)')));
      var acoes = el('fieldset', { class: 'conjunto' }, el('legend', { class: 'campo__rotulo' }, 'O que fazer'),
        el('div', { class: 'opcoes opcoes--coluna' },
          el('label', { class: 'opcao opcao--linha' }, el('input', { type: 'radio', name: id + '-acao', value: 'LIBERAR', checked: true }), 'Liberar acesso'),
          el('label', { class: 'opcao opcao--linha' }, el('input', { type: 'radio', name: id + '-acao', value: 'RETIRAR' }), 'Retirar acesso')));
      var pessoasSel = seletorPessoas(pessoas);
      function valor(nome) { return form.querySelector('input[name=' + id + '-' + nome + ']:checked').value; }
      acoes.addEventListener('change', function () {
        var retirar = valor('acao') === 'RETIRAR';
        papeis.hidden = retirar;
        botao.textContent = retirar ? 'Retirar acesso' : 'Liberar acesso';
      });

      var form = el('form', { novalidate: true, onsubmit: async function (e) {
        e.preventDefault(); erro.hidden = true; resultado.replaceChildren();
        var emails = pessoasSel.emails();
        if (!/^https:\/\/(docs|drive)\.google\.com\//i.test(url.value.trim())) { erro.textContent = 'Informe um link do Google Drive (começa com https://docs.google.com ou https://drive.google.com).'; erro.hidden = false; url.focus(); return; }
        if (!emails.length) { erro.textContent = 'Marque pelo menos uma pessoa.'; erro.hidden = false; return; }
        var retirar = valor('acao') === 'RETIRAR';
        var papel = valor('papel');
        var sim = await T.confirmar({
          titulo: retirar ? 'Retirar o acesso?' : 'Liberar o acesso?',
          texto: retirar ? 'O acesso individual de ' + emails.length + (emails.length === 1 ? ' pessoa' : ' pessoas') + ' será retirado desse arquivo ou pasta. Quem tem acesso por grupo ou por link continua com ele.'
            : emails.length + (emails.length === 1 ? ' pessoa vai' : ' pessoas vão') + ' receber acesso de ' + (papel === 'EDITOR' ? 'editor' : 'leitor') + ' a esse arquivo ou pasta, e o Google avisa cada uma por e-mail.',
          confirmar: retirar ? 'Retirar acesso' : 'Liberar acesso', perigo: retirar
        });
        if (!sim) return;
        botao.disabled = true; botao.textContent = 'Aguarde...';
        var r = await window.Api.chamar('admin.shareDrive', { url: url.value.trim(), usuarios: emails, papel: papel, acao: retirar ? 'RETIRAR' : 'LIBERAR' });
        botao.disabled = false; botao.textContent = retirar ? 'Retirar acesso' : 'Liberar acesso';
        if (!r.ok) { if (ctx.falhou(r, true)) return; erro.textContent = r.message; erro.hidden = false; return; }
        var d = r.data;
        resultado.replaceChildren(el('div', null,
          el('p', { class: 'alerta ' + (d.falhas.length ? 'alerta--aviso' : 'alerta--ok') },
            (d.acao === 'RETIRAR' ? 'Acesso retirado de ' : 'Acesso liberado para ') + d.feitos + (d.feitos === 1 ? ' pessoa' : ' pessoas') +
            (d.nome ? ' em "' + d.nome + '"' : '') + (d.falhas.length ? '. Não foi possível para ' + d.falhas.length + ':' : '.')),
          d.falhas.length ? el('ul', { class: 'historico' }, d.falhas.map(function (f) { return el('li', null, el('span', null, f.email), el('span', { class: 'nota' }, f.motivo)); })) : null,
          d.simulado ? el('p', { class: 'nota' }, 'Modo demonstração: nada foi alterado no Drive.') : null));
      } },
        erro,
        el('div', { class: 'campo' }, el('label', { class: 'campo__rotulo', for: id + '-arq' }, 'Qual arquivo ou pasta?'), selArq),
        el('div', { class: 'campo' }, el('label', { class: 'campo__rotulo', for: id + '-url' }, 'Link do Drive'), url,
          el('span', { class: 'campo__ajuda' }, 'A conta do portal precisa ser dona do arquivo ou editora dele, senão o Google não deixa mudar o acesso.')),
        acoes, papeis, pessoasSel.no,
        el('div', { class: 'acoes-form' }, botao), resultado);
      corpo.replaceChildren(form);
    }
    return raiz;
  }

  window.Avisos = { painel: painelAvisos, painelDrive: painelDrive };
})();
