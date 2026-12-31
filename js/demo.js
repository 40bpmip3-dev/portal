/*
 * MODO DEMONSTRAÇÃO
 * Simula o servidor com dados FICTÍCIOS guardados só neste navegador.
 * Serve para ver e testar o visual antes de configurar o Apps Script.
 * Nada daqui é usado quando o site está configurado de verdade.
 */
(function () {
  var CHAVE = 'divop_demo_v2';
  var FIXOS = ['rafael.alves@exemplo.com', 'fernanda.barreto@exemplo.com'];

  var PERSONAS = {
    admin: { rotulo: 'Administrador (Div Op)', email: 'rafael.alves@exemplo.com', nome: 'Rafael Monteiro Alves' },
    usuario: { rotulo: 'Usuário (aprovado)', email: 'marcos.teixeira@exemplo.com', nome: 'Marcos Vinícius Teixeira' },
    pendente: { rotulo: 'Cadastro aguardando aprovação', email: 'bruno.costa@exemplo.com', nome: 'Bruno Henrique Costa' },
    novo: { rotulo: 'Primeiro acesso (sem cadastro)', email: 'paulo.duarte@exemplo.com', nome: 'Paulo Henrique Duarte' }
  };

  var CHAVE_ITENS = 'divop_demo_itens_v2';
  var CHAVE_ABAS = 'divop_demo_abas_v1';
  var CHAVE_PRAZOS = 'divop_demo_prazos_v1';
  var CHAVE_AVISOS = 'divop_demo_avisos_v1';
  var memoriaAvisos = null;
  var memoriaAbas = null;
  var memoriaPrazos = null;
  var memoria = null;
  var memoriaItens = null;

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(diasAtras, hora, min) {
    var d = new Date(Date.now() - diasAtras * 86400000);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(hora) + ':' + pad(min) + ':00';
  }
  function u(email, nome, re, unidade, setor, perfil, status, criado, aprovadoPor, ultimo) {
    return {
      email: email, nome: nome, re: re, unidade: unidade, setor: setor, perfil: perfil, status: status,
      criado_em: criado, aprovado_por: aprovadoPor || '', aprovado_em: aprovadoPor ? criado : '', ultimo_acesso: ultimo || ''
    };
  }

  function semente() {
    var adm = 'rafael.alves@exemplo.com';
    return [
      u(adm, 'Rafael Monteiro Alves', '100001-1', '', '', 'DIVOP', 'APROVADO', iso(60, 9, 0), 'sistema', iso(0, 8, 40)),
      u('fernanda.barreto@exemplo.com', 'Fernanda Lopes Barreto', '100002-2', '', '', 'DIVOP', 'APROVADO', iso(60, 9, 5), 'sistema', iso(1, 17, 12)),
      Object.assign(u('marcos.teixeira@exemplo.com', 'Marcos Vinícius Teixeira', '123456-7', '', '', 'USUARIO', 'APROVADO', iso(30, 10, 20), adm, iso(0, 7, 55)), { email_secao: 'marcos.teixeira@policiamilitar.sp.gov.br' }),
      u('aline.moreira@exemplo.com', 'Aline Cristina Moreira', '234567-8', '', '', 'USUARIO', 'APROVADO', iso(28, 14, 2), adm, iso(2, 13, 30)),
      u('eduardo.rocha@exemplo.com', 'Eduardo Nascimento Rocha', '345678-9', '', '', 'USUARIO', 'APROVADO', iso(25, 11, 45), adm, iso(3, 9, 10)),
      u('tiago.prado@exemplo.com', 'Tiago Almeida Prado', '456789-0', '', '', 'USUARIO', 'APROVADO', iso(20, 8, 30), adm, iso(0, 6, 40)),
      u('luciana.freitas@exemplo.com', 'Luciana Barros Freitas', '567890-1', '', '', 'USUARIO', 'APROVADO', iso(15, 16, 5), adm, iso(6, 15, 0)),
      u('sergio.matos@exemplo.com', 'Sérgio Augusto Matos', '678901-2', '', '', 'USUARIO', 'APROVADO', iso(12, 9, 50), adm, iso(4, 10, 25)),
      u('bruno.costa@exemplo.com', 'Bruno Henrique Costa', '789012-3', '', '', 'USUARIO', 'PENDENTE', iso(1, 15, 20)),
      u('patricia.ribeiro@exemplo.com', 'Patrícia Gomes Ribeiro', '890123-4', '', '', 'USUARIO', 'PENDENTE', iso(0, 7, 15)),
      u('diego.leal@exemplo.com', 'Diego Fernandes Leal', '901234-5', '', '', 'USUARIO', 'PENDENTE', iso(0, 9, 5)),
      u('renato.dias@exemplo.com', 'Renato Carvalho Dias', '112233-4', '', '', 'USUARIO', 'BLOQUEADO', iso(40, 10, 0), adm, iso(20, 8, 0)),
      u('joana.andrade@exemplo.com', 'Joana Pires Andrade', '223344-5', '', '', 'USUARIO', 'RECUSADO', iso(10, 13, 40))
    ];
  }

  function ler() {
    try {
      var j = localStorage.getItem(CHAVE);
      if (j) return JSON.parse(j);
    } catch (e) { if (memoria) return memoria; }
    var s = semente();
    gravar(s);
    return s;
  }
  function gravar(db) {
    memoria = db;
    try { localStorage.setItem(CHAVE, JSON.stringify(db)); } catch (e) { /* guarda só na memória */ }
  }
  function reiniciar() {
    memoria = null; memoriaItens = null; memoriaAbas = null; memoriaPrazos = null; memoriaAvisos = null;
    try { localStorage.removeItem(CHAVE); localStorage.removeItem(CHAVE_ITENS); localStorage.removeItem(CHAVE_ABAS); localStorage.removeItem(CHAVE_PRAZOS); localStorage.removeItem(CHAVE_AVISOS); } catch (e) { /* ok */ }
  }

  /* ---------- itens (operações e treinamentos) de exemplo ---------- */
  function diaIso(n) {
    var d = new Date(Date.now() + n * 86400000);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function L(grupo, titulo, tipo) { return { grupo: grupo, titulo: titulo, url: 'https://exemplo.com/demonstracao', tipo: tipo }; }
  function item(id, secao, titulo, ini, fim, restrito, links) {
    return { id: id, secao: secao, titulo: titulo, inicio: diaIso(ini), fim: fim === null ? '' : diaIso(fim), restrito: !!restrito, links: links || [] };
  }
  function sementeItens() {
    return [
      item('pnd2026', 'operacoes', 'Operação PND 2026', -8, 12, false, [
        L('Documentos', 'Ordem de Serviço', 'PDF'), L('Documentos', 'Registro fotográfico (Anexo B)', 'Documento'),
        L('Para preencher', 'Dados de efetivo e viaturas', 'Planilha'), L('Para preencher', 'Rotas da 1ª Cia', 'Planilha'), L('Para preencher', 'Rotas da 2ª Cia', 'Planilha')]),
      item('eleicoes', 'operacoes', 'Eleições 2026', -3, 4, false, [
        L('Documentos', 'Ordem de Serviço', 'PDF'), L('Para preencher', 'Escala das escolas', 'Planilha'), L('Para preencher', 'Escala de ronda', 'Planilha')]),
      item('verao', 'operacoes', 'Operação Verão (rascunho)', -1, 40, true, [L('Documentos', 'Planejamento geral', 'PDF')]),
      item('natal', 'operacoes', 'Operação Natal', -20, -2, false, [L('Documentos', 'Ordem de Serviço', 'PDF')]),
      item('carnaval', 'operacoes', 'Operação Carnaval 2027', 40, 55, false, []),
      item('tci-tiro', 'treinamentos', 'TCI Tiro Defensivo', -30, null, false, [L('Material', 'Cronograma das turmas', 'Planilha'), L('Material', 'Inscrição', 'Formulário')]),
      item('tci-dp', 'treinamentos', 'TCI Defesa Pessoal', -30, null, false, [L('Material', 'Cronograma das turmas', 'Planilha')]),
      item('capac', 'treinamentos', 'Capacitação Proteção à Mulher e Violência Doméstica', -5, null, false, [L('Aplicativo', 'Abrir o aplicativo', 'Link')]),
      item('comp', 'controles', 'Compensação de horas', -5, null, false, [L('Aplicativos', 'Compensação de horas', 'Link')]),
      item('ead', 'treinamentos', 'Certificados EAD/EAP', -10, null, false, [L('Para preencher', 'Envio de certificados', 'Formulário'), L('Documentos', 'Orientações', 'PDF')])
    ];
  }
  function lerItens() {
    try {
      var j = localStorage.getItem(CHAVE_ITENS);
      if (j) return JSON.parse(j);
    } catch (e) { if (memoriaItens) return memoriaItens; }
    var s = sementeItens();
    gravarItens(s);
    return s;
  }
  function gravarItens(lista) {
    memoriaItens = lista;
    try { localStorage.setItem(CHAVE_ITENS, JSON.stringify(lista)); } catch (e) { /* só na memória */ }
  }
  function sementeAbas() {
    return [
      { id: 'operacoes', titulo: 'Operações', tipo: 'PERIODO', restrito: false },
      { id: 'treinamentos', titulo: 'Treinamentos', tipo: 'LISTA', restrito: false }
    ];
  }
  function lerAbas() {
    try {
      var j = localStorage.getItem(CHAVE_ABAS);
      if (j) return JSON.parse(j);
    } catch (e) { if (memoriaAbas) return memoriaAbas; }
    var a = sementeAbas();
    gravarAbas(a);
    return a;
  }
  function gravarAbas(lista) {
    memoriaAbas = lista;
    try { localStorage.setItem(CHAVE_ABAS, JSON.stringify(lista)); } catch (e) { /* só na memória */ }
  }
  function sementePrazos() {
    var X = 'https://docs.google.com/spreadsheets/d/exemplo-';
    function pz(id, titulo, regra, hora, compl, url) { return { id: id, titulo: titulo, regra: regra, hora: hora, complemento: compl, planilha_url: url, ativo: true }; }
    return {
      prazos: [
        pz('p1', 'Danos Colaterais', { tipo: 'DIA_FIXO', dia: 2, ajuste: 'NENHUM' }, '', 'Companhias até o dia 2. A Div Op consolida até o dia 5.', X + 'danos'),
        pz('p2', 'Violência Doméstica', { tipo: 'DIA_UTIL', n: 3 }, '', 'Companhias até o 3º dia útil. A Div Op consolida até o 5º.', X + 'vd'),
        pz('p3', 'Apoio Externo', { tipo: 'DIA_FIXO', dia: 15, ajuste: 'NENHUM' }, '', 'Companhias até o dia 15. A Div Op consolida até o dia 20.', X + 'apoio'),
        pz('p4', 'Qualidade das Cias', { tipo: 'DIA_UTIL', n: 3 }, '', '', X + 'qualidade'),
        pz('p5', 'CONSEG', { tipo: 'DIA_FIXO', dia: 15, ajuste: 'NENHUM' }, '', '', ''),
        pz('p6', 'Eventos e Operações das Cias', { tipo: 'SEMANAL', dia: 2 }, '', 'Companhias, toda terça-feira.', X + 'eventos'),
        pz('p7', 'Certificados EAD/EAP', { tipo: 'DIA_UTIL', n: 2 }, '', '', X + 'certificados'),
        pz('p8', 'Mulher Segura', { tipo: 'DIA_UTIL_FIM', n: 3 }, '', '', X + 'mulher'),
        pz('p9', 'Eventos e Operações CPI-7', { tipo: 'SEMANAL', dia: 3 }, '16:00', 'Envio ao CPI-7 toda quarta-feira, até as 16h.', X + 'cpi7'),
        pz('p10', 'DEJEM planejamento', { tipo: 'DIA_FIXO', dia: 22, ajuste: 'NENHUM' }, '', '', X + 'dejem'),
        pz('p11', 'Relatório extra (oculto)', { tipo: 'DIA_FIXO', dia: 10, ajuste: 'ANTERIOR' }, '', '', X + 'extra')
      ].map(function (x) { if (x.id === 'p11') x.ativo = false; return x; }),
      feriados: [
        ['2026-12-25', 'Natal'], ['2027-01-01', 'Confraternização Universal'], ['2027-02-08', 'Carnaval (ponto facultativo)'],
        ['2027-02-09', 'Carnaval (ponto facultativo)'], ['2027-03-26', 'Sexta-feira Santa'], ['2027-04-21', 'Tiradentes'],
        ['2027-05-01', 'Dia do Trabalho'], ['2027-05-27', 'Corpus Christi (ponto facultativo)'], ['2027-07-09', 'Revolução Constitucionalista (SP)']
      ].map(function (f) { return { data: f[0], nome: f[1] }; })
    };
  }
  function lerPrazos() {
    try {
      var j = localStorage.getItem(CHAVE_PRAZOS);
      if (j) return JSON.parse(j);
    } catch (e) { if (memoriaPrazos) return memoriaPrazos; }
    var sem = sementePrazos();
    gravarPrazos(sem);
    return sem;
  }
  function gravarPrazos(obj) {
    memoriaPrazos = obj;
    try { localStorage.setItem(CHAVE_PRAZOS, JSON.stringify(obj)); } catch (e) { /* só na memória */ }
  }
  function lerAvisos() {
    try { var j = localStorage.getItem(CHAVE_AVISOS); if (j) return JSON.parse(j); } catch (e) { if (memoriaAvisos) return memoriaAvisos; }
    return [];
  }
  function gravarAvisos(l) {
    memoriaAvisos = l;
    try { localStorage.setItem(CHAVE_AVISOS, JSON.stringify(l)); } catch (e) { /* só na memória */ }
  }
  function restanteAvisos(l) { return Math.max(0, 100 - l.reduce(function (t, a) { return t + a.qtd + 1; }, 0)); }
  var REGEX_EMAIL = /^[^\s@<>"',;()\[\]\\]+@[^\s@<>"',;()\[\]\\]+\.[^\s@<>"',;()\[\]\\]{2,}$/;
  function semAcento(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function estadoItem(i, hoje) {
    if (i.inicio > hoje) return 'AGENDADO';
    if (i.fim && i.fim < hoje) return 'ENCERRADO';
    return 'ATIVO';
  }
  function ordenarItens(l) {
    return l.sort(function (a, b) {
      var oa = a.ordem ? Number(a.ordem) : Infinity, ob = b.ordem ? Number(b.ordem) : Infinity;
      if (oa !== ob) return oa < ob ? -1 : 1;
      var fa = a.fim || '9999', fb = b.fim || '9999';
      return fa < fb ? -1 : fa > fb ? 1 : 0;
    });
  }
  function copiaItem(i, hoje) { var c = JSON.parse(JSON.stringify(i)); c.estado = estadoItem(i, hoje); return c; }


  function achar(db, email) { for (var i = 0; i < db.length; i++) if (db[i].email === email || (db[i].email_secao && db[i].email_secao === email)) return db[i]; return null; }
  function publico(x) { var c = {}; Object.keys(x).forEach(function (k) { c[k] = x[k]; }); return c; }
  function contar(db) {
    var c = { PENDENTE: 0, APROVADO: 0, RECUSADO: 0, BLOQUEADO: 0 };
    db.forEach(function (x) { c[x.status]++; });
    return c;
  }
  function ok(data) { return { ok: true, data: data }; }
  function erro(codigo, msg) { return { ok: false, error: codigo, message: msg }; }
  function agora() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':00';
  }

  function processar(action, p) {
    var id = window.Api.personaAtual();
    var pers = PERSONAS[id];
    if (!pers) return erro('AUTH', 'Sua sessão expirou. Entre novamente.');
    var db = ler();
    var eu = achar(db, pers.email);
    var admin = !!(eu && eu.perfil === 'DIVOP' && eu.status === 'APROVADO');

    if (action === 'me') {
      var saida = { email: pers.email, nomeGoogle: pers.nome, usuario: eu ? publico(eu) : null };
      if (eu && eu.status === 'APROVADO') { saida.abas = lerAbas().filter(function (a) { return admin || !a.restrito; }); if (admin) saida.resumo = contar(db); }
      return ok(saida);
    }

    if (action === 'register') {
      if (eu) return erro('JA_CADASTRADO', 'Este e-mail já tem cadastro. Recarregue a página.');
      var novo = u(pers.email, String(p.nome || '').trim(), String(p.re || '').trim(), '', '', 'USUARIO', 'PENDENTE', agora());
      db.push(novo);
      gravar(db);
      return ok({ usuario: publico(novo) });
    }

    if (action === 'prazos.list') {
      if (!eu || eu.status !== 'APROVADO') return erro('PROIBIDO', 'Seu acesso ainda não foi aprovado.');
      var dbP = lerPrazos();
      return ok({ prazos: dbP.prazos.filter(function (x) { return admin || x.ativo; }), feriados: dbP.feriados.slice().sort(function (a, b) { return a.data < b.data ? -1 : 1; }), hoje: diaIso(0) });
    }
    if (action === 'items.list') {
      if (!eu || eu.status !== 'APROVADO') return erro('PROIBIDO', 'Seu acesso ainda não foi aprovado.');
      var abaL = lerAbas().filter(function (a) { return a.id === p.secao && (admin || !a.restrito); })[0] || (admin && p.secao === 'controles' ? { id: 'controles', tipo: 'LISTA' } : null);
      if (!abaL) return erro('VALIDACAO', 'Aba não encontrada.');
      var hoje = diaIso(0);
      var itens = lerItens().filter(function (i) { return i.secao === abaL.id; })
        .filter(function (i) { return admin || (estadoItem(i, hoje) === 'ATIVO' && !i.restrito); })
        .map(function (i) { return copiaItem(i, hoje); });
      ordenarItens(itens);
      return ok({ itens: itens, hoje: hoje });
    }

    if (!admin) return erro('PROIBIDO', 'Só a Div Op pode fazer isso.');

    if (action === 'admin.saveItem') {
      var titulo = String(p.titulo || '').replace(/\s+/g, ' ').trim();
      var abaS = lerAbas().filter(function (a) { return a.id === p.secao; })[0] || (p.secao === 'controles' ? { id: 'controles', tipo: 'LISTA' } : null);
      if (!abaS) return erro('VALIDACAO', 'Aba não encontrada.');
      if (titulo.length < 3) return erro('VALIDACAO', 'Informe o nome (mínimo de 3 letras).');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(p.inicio || '')) return erro('VALIDACAO', 'Informe a data de início.');
      if (abaS.tipo === 'PERIODO' && !p.fim) return erro('VALIDACAO', 'Informe a data de fim.');
      if (p.fim && (!/^\d{4}-\d{2}-\d{2}$/.test(p.fim) || p.fim < p.inicio)) return erro('VALIDACAO', 'A data de fim não pode ser antes da data de início.');
      var links = p.links || [];
      for (var k = 0; k < links.length; k++) {
        if (!/^https:\/\/[^\s<>"']+$/i.test(String(links[k].url || ''))) return erro('VALIDACAO', 'O endereço (link ' + (k + 1) + ') precisa começar com https:// e não ter espaços.');
      }
      var todos = lerItens();
      var alvoItem = null;
      if (p.id) {
        todos.forEach(function (i) { if (i.id === p.id) alvoItem = i; });
        if (!alvoItem) return erro('NAO_ENCONTRADO', 'Este item não existe mais. Recarregue a página.');
      } else {
        alvoItem = { id: 'd' + Date.now().toString(36) };
        todos.push(alvoItem);
      }
      alvoItem.secao = p.secao; alvoItem.titulo = titulo; alvoItem.inicio = p.inicio; alvoItem.fim = p.fim || '';
      alvoItem.restrito = p.restrito === true;
      alvoItem.observacao = String(p.observacao || '').trim().slice(0, 1000);
      alvoItem.links = links.map(function (l) { return { grupo: String(l.grupo || '').trim() || 'Links', titulo: l.titulo, url: l.url, tipo: l.tipo }; });
      gravarItens(todos);
      return ok({ item: copiaItem(alvoItem, diaIso(0)) });
    }

    if (action === 'admin.moveItem') {
      var todosM = lerItens();
      var alvoM = todosM.filter(function (i) { return i.id === p.id; })[0];
      if (!alvoM) return erro('NAO_ENCONTRADO', 'Este item não existe mais. Recarregue a página.');
      if (p.direcao !== 'ANTES' && p.direcao !== 'DEPOIS') return erro('VALIDACAO', 'Direção inválida.');
      var grupoM = ordenarItens(todosM.filter(function (i) { return i.secao === alvoM.secao; }));
      var posM = grupoM.indexOf(alvoM), vizM = posM + (p.direcao === 'ANTES' ? -1 : 1);
      if (vizM >= 0 && vizM < grupoM.length) { grupoM.splice(posM, 1); grupoM.splice(vizM, 0, alvoM); }
      grupoM.forEach(function (i, n) { i.ordem = String(n + 1); });
      gravarItens(todosM);
      return ok({ movido: true });
    }

    if (action === 'admin.deleteItem') {
      var lista = lerItens();
      var pos = -1;
      lista.forEach(function (i, n) { if (i.id === p.id) pos = n; });
      if (pos < 0) return erro('NAO_ENCONTRADO', 'Este item não existe mais. Recarregue a página.');
      lista.splice(pos, 1);
      gravarItens(lista);
      return ok({ removido: true });
    }

    if (action === 'admin.sendAviso' || action === 'admin.listAvisos' || action === 'admin.shareDrive') {
      if (!admin) return erro('PROIBIDO', 'Só a Div Op pode fazer isso.');
      var logAv = lerAvisos();
      if (action === 'admin.listAvisos') return ok({ avisos: logAv.slice(-10).reverse(), restante: restanteAvisos(logAv) });
      function aprovadoDemo(em) { var x = achar(db, em); return !!(x && x.status === 'APROVADO'); }
      var lista = [], vistos = {};
      var origem = Array.isArray(p.usuarios) ? p.usuarios : [];
      for (var iu = 0; iu < origem.length; iu++) {
        var em = String(origem[iu]).trim().toLowerCase();
        if (!aprovadoDemo(em)) return erro('VALIDACAO', 'Esta pessoa não está aprovada no portal: ' + em);
        if (!vistos[em]) { vistos[em] = 1; lista.push(em); }
      }
      var extrasD = Array.isArray(p.extras) ? p.extras : [];
      if (action === 'admin.shareDrive' && extrasD.length) return erro('VALIDACAO', 'Só pessoas aprovadas no portal podem ser escolhidas.');
      for (var ie = 0; ie < extrasD.length; ie++) {
        var ex = String(extrasD[ie]).trim().toLowerCase();
        if (!REGEX_EMAIL.test(ex)) return erro('VALIDACAO', 'E-mail inválido: ' + ex);
        if (!vistos[ex]) { vistos[ex] = 1; lista.push(ex); }
      }
      if (!lista.length) return erro('VALIDACAO', 'Escolha pelo menos um destinatário.');
      if (lista.length > 50) return erro('LIMITE', 'No máximo 50 destinatários por vez.');
      if (action === 'admin.shareDrive') {
        if (!/^https:\/\/(docs|drive)\.google\.com\//i.test(String(p.url || '')) || !/(\/d\/|\/folders\/|[?&]id=)[A-Za-z0-9_-]{10,}/.test(String(p.url))) return erro('VALIDACAO', 'Informe um link do Google Drive que aponte para um arquivo ou pasta.');
        return ok({ acao: p.acao === 'RETIRAR' ? 'RETIRAR' : 'LIBERAR', feitos: lista.length, falhas: [], nome: /\/folders\//.test(p.url) ? 'Pasta de exemplo' : 'Planilha de exemplo', tipo: /\/folders\//.test(p.url) ? 'PASTA' : 'ARQUIVO', simulado: true });
      }
      var assuntoD = String(p.assunto || '').replace(/\s+/g, ' ').trim().slice(0, 150);
      if (assuntoD.length < 3) return erro('VALIDACAO', 'Informe o assunto do aviso.');
      var msgD = String(p.mensagem || '').trim();
      if (msgD.length < 5) return erro('VALIDACAO', 'Escreva a mensagem do aviso.');
      if (msgD.length > 2000) return erro('VALIDACAO', 'A mensagem passou de 2000 caracteres.');
      if (restanteAvisos(logAv) < lista.length + 1) return erro('LIMITE', 'A cota diária de e-mails da conta não comporta este envio.');
      var tituloAv = '';
      lerPrazos().prazos.forEach(function (x) { if (x.id === p.prazo_id) tituloAv = x.titulo; });
      logAv.push({ data_hora: agora().replace('T', ' '), enviado_por: pers.email, prazo: tituloAv, assunto: assuntoD, qtd: lista.length });
      gravarAvisos(logAv);
      return ok({ enviados: lista.length, restante: restanteAvisos(logAv), avisos: logAv.slice(-10).reverse() });
    }

    if (action === 'admin.savePrazo' || action === 'admin.deletePrazo' || action === 'admin.saveFeriado' || action === 'admin.deleteFeriado') {
      if (!admin) return erro('PROIBIDO', 'Só a Div Op pode fazer isso.');
      var dbZ = lerPrazos();
      if (action === 'admin.deletePrazo') {
        var antesN = dbZ.prazos.length;
        dbZ.prazos = dbZ.prazos.filter(function (x) { return x.id !== p.id; });
        if (dbZ.prazos.length === antesN) return erro('NAO_ENCONTRADO', 'Este prazo não existe mais. Recarregue a página.');
        gravarPrazos(dbZ);
        return ok({ removido: true });
      }
      if (action === 'admin.saveFeriado' || action === 'admin.deleteFeriado') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(p.data || ''))) return erro('VALIDACAO', 'A data do feriado é inválida.');
        var posF = -1;
        dbZ.feriados.forEach(function (f, n) { if (f.data === p.data) posF = n; });
        if (action === 'admin.deleteFeriado') {
          if (posF < 0) return erro('NAO_ENCONTRADO', 'Este feriado não existe mais. Recarregue a página.');
          dbZ.feriados.splice(posF, 1);
        } else {
          var nomeF = String(p.nome || '').replace(/\s+/g, ' ').trim().slice(0, 60);
          if (nomeF.length < 2) return erro('VALIDACAO', 'Informe o nome do feriado.');
          if (posF >= 0) dbZ.feriados[posF].nome = nomeF; else dbZ.feriados.push({ data: p.data, nome: nomeF });
        }
        gravarPrazos(dbZ);
        return ok({ feriados: dbZ.feriados.slice().sort(function (a, b) { return a.data < b.data ? -1 : 1; }) });
      }
      var tituloP = String(p.titulo || '').replace(/\s+/g, ' ').trim().slice(0, 120);
      if (tituloP.length < 3) return erro('VALIDACAO', 'Informe o nome (mínimo de 3 letras).');
      var vr = window.CalcPrazo.validar(p.regra);
      if (vr.erro) return erro('VALIDACAO', vr.erro);
      var horaP = String(p.hora || '').trim();
      if (horaP && !/^([01]\d|2[0-3]):[0-5]\d$/.test(horaP)) return erro('VALIDACAO', 'A hora precisa estar no formato HH:MM, por exemplo 16:00.');
      var urlP = String(p.planilha_url || '').trim();
      if (urlP && !/^https:\/\/[^\s<>"']+$/i.test(urlP)) return erro('VALIDACAO', 'O endereço da planilha precisa começar com https:// e não ter espaços.');
      var alvoP = null;
      if (p.id) {
        dbZ.prazos.forEach(function (x) { if (x.id === p.id) alvoP = x; });
        if (!alvoP) return erro('NAO_ENCONTRADO', 'Este prazo não existe mais. Recarregue a página.');
      } else {
        alvoP = { id: 'z' + Date.now().toString(36) };
        dbZ.prazos.push(alvoP);
      }
      alvoP.titulo = tituloP; alvoP.regra = vr.regra; alvoP.hora = horaP; alvoP.complemento = String(p.complemento || '').replace(/\s+/g, ' ').trim().slice(0, 200);
      alvoP.planilha_url = urlP; alvoP.ativo = p.ativo !== false;
      alvoP.link_tipo = ['PLANILHA', 'PASTA', 'FORMULARIO', 'DOCUMENTO', 'SITE'].indexOf(p.link_tipo) >= 0 ? p.link_tipo : 'PLANILHA';
      gravarPrazos(dbZ);
      return ok({ prazo: alvoP });
    }

    if (action === 'admin.saveTab' || action === 'admin.moveTab' || action === 'admin.deleteTab') {
      var abasD = lerAbas();
      if (action === 'admin.saveTab') {
        var tit = String(p.titulo || '').replace(/\s+/g, ' ').trim();
        if (tit.length < 2 || tit.length > 30 || !/^[A-Za-zÀ-ÖØ-öø-ÿ0-9][A-Za-zÀ-ÖØ-öø-ÿ0-9 \/.\-]*$/.test(tit)) return erro('VALIDACAO', 'Informe o nome da aba (2 a 30 caracteres, só letras, números, espaço, ponto, barra e hífen).');
        if (['inicio', 'prazos', 'controles div op', 'usuarios'].indexOf(semAcento(tit)) >= 0) return erro('VALIDACAO', 'Este nome já é de uma aba do portal. Escolha outro.');
        if (p.tipo !== 'PERIODO' && p.tipo !== 'LISTA') return erro('VALIDACAO', 'Escolha o tipo da aba.');
        var dup = abasD.filter(function (a) { return a.id !== p.id && semAcento(a.titulo) === semAcento(tit); })[0];
        if (dup) return erro('VALIDACAO', 'Já existe uma aba com este nome.');
        var alvoA = null;
        if (p.id) {
          alvoA = abasD.filter(function (a) { return a.id === p.id; })[0];
          if (!alvoA) return erro('NAO_ENCONTRADO', 'Esta aba não existe mais. Recarregue a página.');
        } else {
          if (abasD.length >= 12) return erro('LIMITE', 'O portal aceita no máximo 12 abas de conteúdo.');
          alvoA = { id: 'a' + Date.now().toString(36) };
          abasD.push(alvoA);
        }
        alvoA.titulo = tit; alvoA.tipo = p.tipo; alvoA.restrito = p.restrito === true;
        gravarAbas(abasD);
        return ok({ aba: alvoA, abas: abasD });
      }
      var posA = -1;
      abasD.forEach(function (a, n) { if (a.id === p.id) posA = n; });
      if (posA < 0) return erro('NAO_ENCONTRADO', 'Esta aba não existe mais. Recarregue a página.');
      if (action === 'admin.moveTab') {
        if (p.direcao !== 'sobe' && p.direcao !== 'desce') return erro('VALIDACAO', 'Direção inválida.');
        var outra = p.direcao === 'sobe' ? posA - 1 : posA + 1;
        if (outra >= 0 && outra < abasD.length) { var tmp = abasD[posA]; abasD[posA] = abasD[outra]; abasD[outra] = tmp; gravarAbas(abasD); }
        return ok({ abas: abasD });
      }
      var qtd = lerItens().filter(function (i) { return i.secao === p.id; }).length;
      if (qtd > 0) return erro('ESTADO', 'Esta aba ainda tem ' + qtd + (qtd === 1 ? ' item' : ' itens') + '. Remova os itens antes de remover a aba.');
      abasD.splice(posA, 1);
      gravarAbas(abasD);
      return ok({ abas: abasD });
    }

    if (action === 'admin.listUsers') {
      return ok({
        usuarios: db.map(function (x) { var c = publico(x); c.fixo = FIXOS.indexOf(x.email) >= 0; return c; })
      });
    }

    if (action === 'admin.createUser') {
      var nomeC = String(p.nome || '').trim(), reC = String(p.re || '').trim();
      var pes = String(p.email || '').trim().toLowerCase(), sec = String(p.email_secao || '').trim().toLowerCase();
      var DOM = '@policiamilitar.sp.gov.br';
      if (nomeC.split(/\s+/).length < 2) return erro('VALIDACAO', 'Informe o nome completo.');
      if (!/^\d{4,8}-?[0-9xX]$/.test(reC)) return erro('VALIDACAO', 'O RE parece inválido.');
      if (pes && !REGEX_EMAIL.test(pes)) return erro('VALIDACAO', 'O e-mail funcional ou pessoal é inválido.');
      if (sec && !REGEX_EMAIL.test(sec)) return erro('VALIDACAO', 'O e-mail da seção é inválido.');
      if (sec && sec.slice(-DOM.length) !== DOM) return erro('VALIDACAO', 'O e-mail da seção precisa terminar com ' + DOM + '.');
      if (!pes && !sec) return erro('VALIDACAO', 'Informe pelo menos um e-mail: o funcional/pessoal ou o da seção.');
      if (pes === sec) pes = '';
      var perfC = p.perfil === undefined ? 'USUARIO' : p.perfil;
      if (['DIVOP', 'USUARIO'].indexOf(perfC) < 0) return erro('VALIDACAO', 'Escolha o perfil.');
      var repetido = [pes, sec].filter(function (e) { return e && (achar(db, e) || FIXOS.indexOf(e) >= 0); })[0];
      if (repetido) return erro('JA_CADASTRADO', 'O e-mail ' + repetido + ' já pertence a outro usuário.');
      var criadoC = u(pes || sec, nomeC, reC, '', '', perfC, 'APROVADO', agora(), pers.email);
      criadoC.email_secao = sec;
      db.push(criadoC); gravar(db);
      return ok({ usuario: publico(criadoC), emailEnviado: true });
    }

    if (action === 'admin.setUser') {
      var alvo = achar(db, p.email);
      var fixo = FIXOS.indexOf(p.email) >= 0;
      if (!alvo) return erro('NAO_ENCONTRADO', 'Usuário não encontrado.');
      if (fixo && p.acao !== 'editar') return erro('PROTEGIDO', 'Administradores fixos só mudam na configuração do script.');
      if (p.email === pers.email && (p.acao === 'bloquear' || p.acao === 'remover' || p.acao === 'recusar')) {
        return erro('PROTEGIDO', 'Você não pode fazer isso com a sua própria conta.');
      }
      var aviso = false;
      if ((p.acao === 'aprovar' || (p.acao === 'editar' && p.perfil !== undefined)) && ['DIVOP', 'USUARIO'].indexOf(p.perfil) < 0) return erro('VALIDACAO', 'Escolha o perfil.');
      if (p.acao === 'aprovar') { alvo.perfil = p.perfil; alvo.status = 'APROVADO'; alvo.aprovado_por = pers.email; alvo.aprovado_em = agora(); aviso = true; }
      else if (p.acao === 'recusar') { alvo.status = 'RECUSADO'; aviso = true; }
      else if (p.acao === 'reabrir') alvo.status = 'PENDENTE';
      else if (p.acao === 'bloquear') alvo.status = 'BLOQUEADO';
      else if (p.acao === 'desbloquear') alvo.status = 'APROVADO';
      else if (p.acao === 'editar') {
        ['nome', 're', 'perfil'].forEach(function (k) { if (p[k] !== undefined) alvo[k] = p[k]; });
        if (p.email_secao !== undefined) {
          var nsec = String(p.email_secao).trim().toLowerCase();
          if (nsec && nsec.slice(-25) !== '@policiamilitar.sp.gov.br') return erro('VALIDACAO', 'O e-mail da seção precisa terminar com @policiamilitar.sp.gov.br.');
          var dono = nsec && achar(db, nsec);
          if (dono && dono !== alvo) return erro('VALIDACAO', 'Este e-mail já pertence a outro usuário.');
          if (alvo.email_secao === alvo.email && nsec !== alvo.email_secao) return erro('ESTADO', 'Este usuário só tem o e-mail da seção. Para trocá-lo, remova o cadastro e cadastre de novo.');
          alvo.email_secao = nsec;
        }
      } else if (p.acao === 'remover') {
        db.splice(db.indexOf(alvo), 1);
        gravar(db);
        return ok({ usuario: null, removido: true, emailEnviado: false });
      }
      gravar(db);
      var c = publico(alvo); c.fixo = fixo;
      return ok({ usuario: c, removido: false, emailEnviado: aviso });
    }

    return erro('ACAO', 'Ação desconhecida.');
  }

  window.Demo = {
    PERSONAS: PERSONAS,
    reiniciar: reiniciar,
    chamar: function (action, payload) {
      return new Promise(function (resolver) {
        setTimeout(function () { resolver(processar(action, payload || {})); }, 220);
      });
    }
  };
})();
