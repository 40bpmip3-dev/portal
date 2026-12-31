/*
 * PRAZOS RECORRENTES
 * Cada prazo guarda uma regra ("3º dia útil do mês", "toda terça"...) e o link permanente da planilha.
 * O próximo vencimento é calculado aqui, com a lista de feriados, e muda sozinho de um mês para o outro.
 */
(function () {
  var U = window.U;
  var el = U.el;
  var T = window.Telas.util;
  var C = window.CalcPrazo;
  var contador = 0;
  var cache = null; // { quando, dados }
  var VALIDADE_CACHE = 30000;

  var TIPOS = [
    { valor: 'DIA_FIXO', texto: 'Dia fixo do mês (ex.: todo dia 15)' },
    { valor: 'DIA_UTIL', texto: 'Dia útil do mês (ex.: 3º dia útil)' },
    { valor: 'DIA_UTIL_FIM', texto: 'Dia útil contado do fim (ex.: antepenúltimo)' },
    { valor: 'SEMANAL', texto: 'Dia da semana (ex.: toda terça)' },
    { valor: 'UNICA', texto: 'Data única' }
  ];

  var TIPOS_LINK = [
    { valor: 'PLANILHA', texto: 'Planilha', botao: 'Abrir planilha', vazio: 'Sem planilha cadastrada' },
    { valor: 'PASTA', texto: 'Pasta do Drive', botao: 'Abrir pasta', vazio: 'Sem pasta cadastrada' },
    { valor: 'FORMULARIO', texto: 'Formulário', botao: 'Abrir formulário', vazio: 'Sem formulário cadastrado' },
    { valor: 'DOCUMENTO', texto: 'Documento', botao: 'Abrir documento', vazio: 'Sem documento cadastrado' },
    { valor: 'SITE', texto: 'Outro link', botao: 'Abrir link', vazio: 'Sem link cadastrado' }
  ];
  function tipoLink(v) { return TIPOS_LINK.filter(function (t) { return t.valor === v; })[0] || TIPOS_LINK[0]; }

  function limpar() { cache = null; }

  async function carregar(forcar) {
    if (!forcar && cache && Date.now() - cache.quando < VALIDADE_CACHE) return { ok: true, data: cache.dados };
    var r = await window.Api.chamar('prazos.list');
    if (r.ok) cache = { quando: Date.now(), dados: r.data };
    return r;
  }

  function quandoTexto(data, hora) {
    return C.DIAS_CURTO[C.diaSemana(data)] + ', ' + C.dataBr(data) + (hora ? ', até as ' + hora.replace(':00', 'h').replace(':', 'h') : '');
  }

  /** Junta cada prazo com seu próximo vencimento e ordena (encerrados por último). */
  function calcular(dados) {
    return dados.prazos.map(function (p) {
      var prox = p.regra ? C.proximo(p.regra, dados.hoje, dados.feriados) : { data: '', dias: 0, encerrado: true };
      return { prazo: p, prox: prox, sit: C.situacao(prox) };
    }).sort(function (a, b) {
      if (a.prox.encerrado !== b.prox.encerrado) return a.prox.encerrado ? 1 : -1;
      if (a.prox.data !== b.prox.data) return a.prox.data < b.prox.data ? -1 : 1;
      return a.prazo.titulo < b.prazo.titulo ? -1 : 1;
    });
  }

  /* ---------- tela ---------- */
  function tela(ctx) {
    var admin = ctx.me.usuario.perfil === 'DIVOP';
    var raiz = el('section');
    var corpo = el('div', null, T.carregando('Carregando os prazos...'));

    raiz.appendChild(el('div', { class: 'topo-pagina' },
      el('div', null,
        el('h2', { class: 'titulo-pagina' }, 'Prazos'),
        el('p', { class: 'subtitulo' }, 'O que cada Companhia e seção precisa entregar, do mais próximo ao mais distante.')),
      admin ? el('button', { type: 'button', class: 'btn btn--primario', onclick: function () { janelaPrazo(null); } }, 'Novo prazo') : null));
    raiz.appendChild(corpo);

    var dadosAtuais = null;

    async function atualizar(forcar) {
      var r = await carregar(forcar);
      if (!r.ok) {
        if (ctx.falhou(r, false)) return;
        corpo.replaceChildren(el('div', { class: 'ficha' },
          el('p', { class: 'alerta alerta--erro', role: 'alert' }, r.message),
          el('div', { class: 'acoes-form' }, el('button', { type: 'button', class: 'btn', onclick: function () { atualizar(true); } }, 'Tentar de novo'))));
        return;
      }
      dadosAtuais = r.data;
      desenhar();
    }

    function desenhar() {
      var itens = calcular(dadosAtuais);
      if (!itens.length) {
        corpo.replaceChildren(el('div', { class: 'ficha ficha--realce' },
          el('h3', null, 'Nenhum prazo cadastrado'),
          el('p', { class: 'nota' }, admin ? 'Clique em "Novo prazo" para cadastrar o primeiro.' : 'Os prazos aparecem aqui assim que a Div Op cadastrar o primeiro.')));
        return;
      }
      var faltaFeriado = admin && itens.some(function (x) { return x.prazo.regra && x.prazo.regra.tipo !== 'SEMANAL' && x.prazo.regra.tipo !== 'UNICA' && x.prox.data && !C.temFeriadosNoAno(x.prox.data, dadosAtuais.feriados); });
      corpo.replaceChildren(el('div', null,
        faltaFeriado ? el('p', { class: 'alerta alerta--aviso', role: 'status' }, 'Há prazos calculados para um ano sem feriados cadastrados. Cadastre-os em Controles Div Op para a contagem de dias úteis ficar correta.') : null,
        el('div', { class: 'cartoes cartoes--prazos' }, itens.map(cartao))));
    }

    function cartao(x) {
      var p = x.prazo;
      var nivel = x.sit.nivel === 'inativo' || !p.ativo ? 'inativo' : x.sit.nivel;
      var proximo = x.prox.data ? (x.prox.encerrado ? 'Era ' : 'Próximo: ') + quandoTexto(x.prox.data, p.hora) : '';
      return el('div', { class: 'prazo prazo--' + nivel, id: 'prazo-' + p.id },
        el('div', { class: 'prazo__corpo' },
          el('div', { class: 'prazo__topo' },
            el('span', { class: 'etiqueta etiqueta--' + (x.sit.nivel === 'inativo' ? 'atencao' : x.sit.nivel) }, x.sit.texto),
            admin && !p.ativo ? el('span', { class: 'nota' }, 'Só a Div Op vê') : null),
          el('h4', { class: 'prazo__titulo' }, p.titulo),
          el('p', { class: 'prazo__regra' }, p.regra ? C.descrever(p.regra) : 'Regra inválida: edite este prazo.'),
          proximo ? el('p', { class: 'prazo__quando' }, proximo) : null,
          p.complemento ? el('p', { class: 'nota' }, p.complemento) : null),
        el('div', { class: 'prazo__lado' },
          p.planilha_url
            ? el('a', { class: 'btn btn--primario btn--pequeno', href: p.planilha_url, target: '_blank', rel: 'noopener noreferrer' }, tipoLink(p.link_tipo).botao)
            : (admin ? el('span', { class: 'nota' }, tipoLink(p.link_tipo).vazio) : null),
          admin ? el('button', { type: 'button', class: 'btn btn--pequeno', 'aria-label': 'Editar ' + p.titulo, onclick: function () { janelaPrazo(p); } }, 'Editar') : null));
    }

    /* ---------- editor ---------- */
    function janelaPrazo(prazo) {
      var id = 'prazo-ed-' + (++contador);
      var novo = !prazo;
      var regra = (prazo && prazo.regra) || { tipo: 'DIA_FIXO', dia: 15, ajuste: 'NENHUM' };

      var f = {
        titulo: T.campoTexto(id + '-titulo', 'Nome do prazo', { valor: novo ? '' : prazo.titulo, max: 120 }),
        tipo: T.campoSelecao(id + '-tipo', 'Como se repete', TIPOS, regra.tipo),
        hora: el('input', { class: 'controle', id: id + '-hora', type: 'time', value: novo ? '' : prazo.hora }),
        compl: T.campoTexto(id + '-compl', 'Observação (opcional)', { valor: novo ? '' : prazo.complemento, max: 200, ajuda: 'Aparece no cartão. Ex.: "Div Op consolida até o dia 5".' }),
        linkTipo: T.campoSelecao(id + '-ltipo', 'O link abre', TIPOS_LINK, novo ? 'PLANILHA' : (prazo.link_tipo || 'PLANILHA')),
        url: T.campoTexto(id + '-url', 'Link (opcional)', { valor: novo ? '' : prazo.planilha_url, max: 1500, inputmode: 'url', ajuda: 'Endereço https:// da planilha, pasta, formulário ou documento. Fica sempre o mesmo; só o prazo muda de mês para mês.' })
      };

      var dia = el('input', { class: 'controle', id: id + '-dia', type: 'number', min: 1, max: 31, value: regra.dia || 15 });
      var ajuste = el('select', { class: 'controle', id: id + '-ajuste' },
        el('option', { value: 'NENHUM' }, 'Manter o dia, mesmo se não for dia útil'),
        el('option', { value: 'ANTERIOR' }, 'Se não for dia útil, usar o dia útil anterior'),
        el('option', { value: 'POSTERIOR' }, 'Se não for dia útil, usar o próximo dia útil'));
      ajuste.value = regra.ajuste || 'NENHUM';
      var utilN = el('input', { class: 'controle', id: id + '-utiln', type: 'number', min: 1, max: 20, value: regra.tipo === 'DIA_UTIL' ? regra.n : 3 });
      var fimN = el('select', { class: 'controle', id: id + '-fimn' }, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) {
        return el('option', { value: n }, n === 1 ? 'Último dia útil' : n === 2 ? 'Penúltimo dia útil' : n === 3 ? 'Antepenúltimo dia útil' : n + 'º dia útil antes do fim');
      }));
      fimN.value = String(regra.tipo === 'DIA_UTIL_FIM' ? regra.n : 3);
      var semana = el('select', { class: 'controle', id: id + '-semana' }, C.DIAS.map(function (nome, n) { return el('option', { value: n }, nome.charAt(0).toUpperCase() + nome.slice(1)); }));
      semana.value = String(regra.tipo === 'SEMANAL' ? regra.dia : 2);
      var unica = el('input', { class: 'controle', id: id + '-unica', type: 'date', value: regra.tipo === 'UNICA' ? regra.data : '' });

      function bloco(idc, rotulo, controle) { return el('div', { class: 'campo' }, el('label', { class: 'campo__rotulo', for: idc }, rotulo), controle); }
      var blocos = {
        DIA_FIXO: el('div', null, bloco(id + '-dia', 'Dia do mês', dia), bloco(id + '-ajuste', 'Quando cair em fim de semana ou feriado', ajuste)),
        DIA_UTIL: el('div', null, bloco(id + '-utiln', 'Qual dia útil do mês (1 = primeiro)', utilN)),
        DIA_UTIL_FIM: el('div', null, bloco(id + '-fimn', 'Qual dia útil, contando do fim do mês', fimN)),
        SEMANAL: el('div', null, bloco(id + '-semana', 'Dia da semana', semana)),
        UNICA: el('div', null, bloco(id + '-unica', 'Data', unica))
      };
      var oculto = el('input', { type: 'checkbox', id: id + '-oculto', checked: !novo && !prazo.ativo });
      var previa = el('p', { class: 'prazo__previa', 'aria-live': 'polite' });
      var alerta = el('p', { class: 'alerta alerta--erro', role: 'alert', hidden: true });
      var salvar = el('button', { type: 'submit', class: 'btn btn--primario' }, novo ? 'Cadastrar prazo' : 'Salvar alterações');
      var janela;
      function fechar() { janela.close(); janela.remove(); }

      function lerRegra() {
        var t = f.tipo.valor();
        if (t === 'DIA_FIXO') return { tipo: t, dia: dia.value, ajuste: ajuste.value };
        if (t === 'DIA_UTIL') return { tipo: t, n: utilN.value };
        if (t === 'DIA_UTIL_FIM') return { tipo: t, n: fimN.value };
        if (t === 'SEMANAL') return { tipo: t, dia: semana.value };
        return { tipo: t, data: unica.value };
      }
      function atualizarPrevia() {
        var t = f.tipo.valor();
        Object.keys(blocos).forEach(function (k) { blocos[k].hidden = k !== t; });
        var v = C.validar(lerRegra());
        if (v.erro) { previa.textContent = ''; return; }
        var p = C.proximo(v.regra, dadosAtuais.hoje, dadosAtuais.feriados);
        previa.textContent = (p.encerrado ? 'Esta data já passou: ' : 'Próximo vencimento: ') + quandoTexto(p.data, f.hora.value) + (p.encerrado ? '' : ' (' + C.situacao(p).texto.toLowerCase() + ')') + '.';
      }
      [f.tipo.controle, dia, ajuste, utilN, fimN, semana, unica, f.hora].forEach(function (c) {
        c.addEventListener('input', atualizarPrevia); c.addEventListener('change', atualizarPrevia);
      });

      var form = el('form', { novalidate: true, onsubmit: async function (e) {
        e.preventDefault();
        alerta.hidden = true; f.titulo.erro('');
        var titulo = f.titulo.valor();
        if (titulo.length < 3) { f.titulo.erro('Informe o nome do prazo (mínimo de 3 letras).'); f.titulo.controle.focus(); return; }
        var v = C.validar(lerRegra());
        if (v.erro) { alerta.textContent = v.erro; alerta.hidden = false; return; }
        salvar.disabled = true; salvar.textContent = 'Salvando...';
        var r = await window.Api.chamar('admin.savePrazo', {
          id: novo ? undefined : prazo.id, titulo: titulo, regra: v.regra, hora: f.hora.value,
          complemento: f.compl.valor(), planilha_url: f.url.valor(), link_tipo: f.linkTipo.valor(), ativo: !oculto.checked
        });
        salvar.disabled = false; salvar.textContent = novo ? 'Cadastrar prazo' : 'Salvar alterações';
        if (!r.ok) {
          if (ctx.falhou(r, true)) return;
          alerta.textContent = r.message; alerta.hidden = false; return;
        }
        limpar();
        fechar(); await atualizar(true);
        ctx.aviso(novo ? 'Prazo cadastrado.' : 'Prazo salvo.');
      } },
        el('div', { class: 'janela__corpo' },
          el('h3', { class: 'janela__titulo', id: id + '-t' }, novo ? 'Novo prazo' : 'Editar prazo'),
          alerta, f.titulo.wrap, f.tipo.wrap,
          el('div', { class: 'conjunto' }, blocos.DIA_FIXO, blocos.DIA_UTIL, blocos.DIA_UTIL_FIM, blocos.SEMANAL, blocos.UNICA),
          bloco(id + '-hora', 'Hora limite (opcional)', f.hora),
          previa, f.compl.wrap, f.linkTipo.wrap, f.url.wrap,
          el('div', { class: 'campo' },
            el('label', { class: 'opcao opcao--linha', for: id + '-oculto' }, oculto, 'Só a Div Op vê (rascunho)'),
            el('span', { class: 'campo__ajuda' }, 'Marcado, o prazo não aparece para os usuários.'))),
        el('div', { class: 'janela__rodape' }, salvar, el('button', { type: 'button', class: 'btn', onclick: fechar }, 'Cancelar')));

      var extra = novo ? null : el('div', { class: 'janela__extra' }, el('p', null, 'Outras ações'),
        el('button', { type: 'button', class: 'btn btn--pequeno btn--perigo', onclick: async function () {
          var sim = await T.confirmar({ titulo: 'Remover o prazo "' + prazo.titulo + '"?', texto: 'Ele some para todos. A planilha no Drive não é apagada.', confirmar: 'Remover prazo', perigo: true });
          if (!sim) return;
          var r = await window.Api.chamar('admin.deletePrazo', { id: prazo.id });
          if (!r.ok) { if (ctx.falhou(r, false)) return; alerta.textContent = r.message; alerta.hidden = false; return; }
          limpar(); fechar(); await atualizar(true);
          ctx.aviso('Prazo removido.');
        } }, 'Remover prazo'));

      janela = el('dialog', { class: 'janela janela--larga', 'aria-labelledby': id + '-t' }, form, extra);
      janela.addEventListener('cancel', function (e) { e.preventDefault(); fechar(); });
      document.body.appendChild(janela);
      atualizarPrevia();
      janela.showModal();
      f.titulo.controle.focus();
    }

    atualizar(false);
    return raiz;
  }

  /* ---------- Feriados (painel dentro de Controles Div Op) ---------- */
  function painelFeriados(ctx) {
    var contaId = 'fer-' + (++contador);
    var listaEl = el('div', null, T.carregando('Carregando os feriados...'));
    var dados = null;

    var data = el('input', { class: 'controle', id: contaId + '-data', type: 'date' });
    var nome = el('input', { class: 'controle', id: contaId + '-nome', type: 'text', maxlength: 60, autocomplete: 'off', placeholder: 'Ex.: Aniversário do município' });
    var erro = el('p', { class: 'campo__erro', role: 'alert', hidden: true });
    var botao = el('button', { type: 'submit', class: 'btn btn--primario' }, 'Adicionar feriado');

    var raiz = el('div', { class: 'ficha' },
      el('h3', null, 'Feriados e dias sem expediente'),
      el('p', { class: 'nota' }, 'Servem para contar os dias úteis dos prazos. Os nacionais, o de 9 de julho (SP) e os pontos facultativos de 2026 e 2027 já vêm cadastrados. Acrescente os municipais e os dos anos seguintes.'),
      el('form', { class: 'feriado-form', novalidate: true, onsubmit: async function (e) {
        e.preventDefault(); erro.hidden = true;
        if (!data.value) { erro.textContent = 'Informe a data.'; erro.hidden = false; data.focus(); return; }
        if (nome.value.trim().length < 2) { erro.textContent = 'Informe o nome do feriado.'; erro.hidden = false; nome.focus(); return; }
        botao.disabled = true;
        var r = await window.Api.chamar('admin.saveFeriado', { data: data.value, nome: nome.value });
        botao.disabled = false;
        if (!r.ok) { if (ctx.falhou(r, true)) return; erro.textContent = r.message; erro.hidden = false; return; }
        limpar(); dados.feriados = r.data.feriados; desenhar();
        data.value = ''; nome.value = ''; ctx.aviso('Feriado salvo.');
      } },
        el('div', { class: 'campo' }, el('label', { class: 'campo__rotulo', for: contaId + '-data' }, 'Data'), data),
        el('div', { class: 'campo' }, el('label', { class: 'campo__rotulo', for: contaId + '-nome' }, 'Nome'), nome),
        botao),
      erro, listaEl);

    function desenhar() {
      var porAno = {};
      dados.feriados.forEach(function (f) { (porAno[f.data.slice(0, 4)] = porAno[f.data.slice(0, 4)] || []).push(f); });
      var anos = Object.keys(porAno).sort();
      var proximoAno = String(+dados.hoje.slice(0, 4) + 1);
      var avisoAno = !porAno[proximoAno] ? el('p', { class: 'alerta alerta--aviso', role: 'status' }, 'Ainda não há feriados de ' + proximoAno + '. Cadastre antes de o ano virar para os dias úteis ficarem corretos.') : null;
      listaEl.replaceChildren(el('div', null, avisoAno, anos.map(function (ano) {
        return el('details', { class: 'feriados-ano', open: ano >= dados.hoje.slice(0, 4) },
          el('summary', null, ano + ' (' + porAno[ano].length + ')'),
          el('ul', { class: 'feriados' }, porAno[ano].map(function (f) {
            return el('li', { class: 'feriado' },
              el('span', { class: 'feriado__data' }, C.DIAS_CURTO[C.diaSemana(f.data)] + ', ' + C.dataCurta(f.data)),
              el('span', { class: 'feriado__nome' }, f.nome),
              el('button', { type: 'button', class: 'btn btn--pequeno btn--perigo', 'aria-label': 'Remover ' + f.nome + ' de ' + C.dataBr(f.data), onclick: async function () {
                var r = await window.Api.chamar('admin.deleteFeriado', { data: f.data });
                if (!r.ok) { if (ctx.falhou(r, true)) return; return; }
                limpar(); dados.feriados = r.data.feriados; desenhar(); ctx.aviso('Feriado removido.');
              } }, 'Remover'));
          })));
      })));
    }

    carregar(true).then(function (r) {
      if (!r.ok) { if (ctx.falhou(r, false)) return; listaEl.replaceChildren(el('p', { class: 'alerta alerta--erro', role: 'alert' }, r.message)); return; }
      dados = r.data; desenhar();
    });
    return raiz;
  }

  window.Prazos = { tela: tela, limpar: limpar, painelFeriados: painelFeriados, carregar: carregar, calcular: calcular, tipoLink: tipoLink };
})();
