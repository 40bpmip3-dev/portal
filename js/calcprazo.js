/*
 * CÁLCULO DE VENCIMENTOS
 * Recebe a regra de um prazo, o dia de hoje e a lista de feriados e devolve o próximo vencimento.
 * Datas sempre como texto AAAA-MM-DD. Não depende de fuso: as contas usam UTC só para o calendário.
 */
(function (raiz) {
  var DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  var DIAS_CURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  var TIPOS = ['DIA_FIXO', 'DIA_UTIL', 'DIA_UTIL_FIM', 'SEMANAL', 'UNICA'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function paraIso(d) { return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function deIso(t) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t); return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); }
  function somarDias(t, n) { var d = deIso(t); d.setUTCDate(d.getUTCDate() + n); return paraIso(d); }
  function diasEntre(a, b) { return Math.round((deIso(b) - deIso(a)) / 86400000); }
  function diaSemana(t) { return deIso(t).getUTCDay(); }
  function ultimoDiaDoMes(ano, mes) { return new Date(Date.UTC(ano, mes, 0)).getUTCDate(); } // mes de 1 a 12
  function dataBr(t) { return t.slice(8, 10) + '/' + t.slice(5, 7) + '/' + t.slice(0, 4); }
  function dataCurta(t) { return t.slice(8, 10) + '/' + t.slice(5, 7); }

  function conjunto(feriados) {
    var s = {};
    (feriados || []).forEach(function (f) { s[typeof f === 'string' ? f : f.data] = true; });
    return s;
  }
  function ehUtil(t, feriados) { var w = diaSemana(t); return w !== 0 && w !== 6 && !feriados[t]; }

  function utilAnterior(t, f) { while (!ehUtil(t, f)) t = somarDias(t, -1); return t; }
  function utilPosterior(t, f) { while (!ehUtil(t, f)) t = somarDias(t, 1); return t; }

  /** n-ésimo dia útil do mês (n >= 1). */
  function enesimoUtil(ano, mes, n, f) {
    var t = ano + '-' + pad(mes) + '-01', achados = 0, fim = ultimoDiaDoMes(ano, mes);
    for (var i = 1; i <= fim; i++) {
      t = ano + '-' + pad(mes) + '-' + pad(i);
      if (ehUtil(t, f)) { achados++; if (achados === n) return t; }
    }
    return paraIso(new Date(Date.UTC(ano, mes - 1, fim))); // mês sem tantos dias úteis: usa o último dia
  }
  /** n-ésimo dia útil contando do fim do mês (1 = último). */
  function enesimoUtilDoFim(ano, mes, n, f) {
    var achados = 0;
    for (var i = ultimoDiaDoMes(ano, mes); i >= 1; i--) {
      var t = ano + '-' + pad(mes) + '-' + pad(i);
      if (ehUtil(t, f)) { achados++; if (achados === n) return t; }
    }
    return ano + '-' + pad(mes) + '-01';
  }

  function dataNoMes(regra, ano, mes, f) {
    if (regra.tipo === 'DIA_FIXO') {
      var dia = Math.min(regra.dia, ultimoDiaDoMes(ano, mes));
      var t = ano + '-' + pad(mes) + '-' + pad(dia);
      if (regra.ajuste === 'ANTERIOR') return utilAnterior(t, f);
      if (regra.ajuste === 'POSTERIOR') return utilPosterior(t, f);
      return t;
    }
    if (regra.tipo === 'DIA_UTIL') return enesimoUtil(ano, mes, regra.n, f);
    return enesimoUtilDoFim(ano, mes, regra.n, f);
  }

  /**
   * Próximo vencimento a partir de "hoje" (inclusive).
   * Devolve { data, dias, encerrado } ou { data: '', encerrado: true } para prazo único que já passou.
   */
  function proximo(regra, hoje, feriados) {
    var f = conjunto(feriados), data = '';
    if (regra.tipo === 'UNICA') {
      if (regra.data >= hoje) data = regra.data;
      else return { data: regra.data, dias: diasEntre(hoje, regra.data), encerrado: true };
    } else if (regra.tipo === 'SEMANAL') {
      data = hoje;
      while (diaSemana(data) !== regra.dia) data = somarDias(data, 1);
    } else {
      var ano = +hoje.slice(0, 4), mes = +hoje.slice(5, 7);
      for (var i = 0; i < 3 && !data; i++) {
        var cand = dataNoMes(regra, ano, mes, f);
        if (cand >= hoje) data = cand;
        mes++; if (mes > 12) { mes = 1; ano++; }
      }
    }
    return { data: data, dias: diasEntre(hoje, data), encerrado: false };
  }

  /** O ano da data calculada tem feriados cadastrados? (para avisar quando falta cadastrar) */
  function temFeriadosNoAno(data, feriados) {
    var ano = data.slice(0, 4);
    return (feriados || []).some(function (f) { return String(typeof f === 'string' ? f : f.data).slice(0, 4) === ano; });
  }

  function ordinal(n) { return n + 'º'; }
  function descrever(r) {
    if (r.tipo === 'DIA_FIXO') {
      var base = 'Todo dia ' + r.dia;
      if (r.ajuste === 'ANTERIOR') return base + ' (se não for dia útil, vale o dia útil anterior)';
      if (r.ajuste === 'POSTERIOR') return base + ' (se não for dia útil, vale o próximo dia útil)';
      return base;
    }
    if (r.tipo === 'DIA_UTIL') return ordinal(r.n) + ' dia útil do mês';
    if (r.tipo === 'DIA_UTIL_FIM') {
      if (r.n === 1) return 'Último dia útil do mês';
      if (r.n === 2) return 'Penúltimo dia útil do mês';
      if (r.n === 3) return 'Antepenúltimo dia útil do mês';
      return ordinal(r.n) + ' dia útil antes do fim do mês';
    }
    if (r.tipo === 'SEMANAL') return 'Toda ' + DIAS[r.dia];
    if (r.tipo === 'UNICA') return 'Em ' + dataBr(r.data);
    return '';
  }

  /** Texto e nível para o cartão: urgente (hoje), atencao (até 3 dias), ok, inativo (prazo único encerrado). */
  function situacao(p) {
    if (p.encerrado) return { nivel: 'inativo', texto: 'Encerrado' };
    if (p.dias === 0) return { nivel: 'urgente', texto: 'Vence hoje' };
    if (p.dias === 1) return { nivel: 'atencao', texto: 'Vence amanhã' };
    return { nivel: p.dias <= 3 ? 'atencao' : 'ok', texto: 'Vence em ' + p.dias + ' dias' };
  }

  /** Confere e normaliza uma regra. Devolve { regra } ou { erro }. */
  function validar(r) {
    r = r && typeof r === 'object' ? r : {};
    function inteiro(v, min, max) { var n = Number(v); return (typeof v !== 'object' && v !== '' && isFinite(n) && Math.floor(n) === n && n >= min && n <= max) ? n : null; }
    if (TIPOS.indexOf(r.tipo) < 0) return { erro: 'Escolha como o prazo se repete.' };
    if (r.tipo === 'DIA_FIXO') {
      var dia = inteiro(r.dia, 1, 31);
      if (dia === null) return { erro: 'Informe o dia do mês (de 1 a 31).' };
      var aj = r.ajuste || 'NENHUM';
      if (['NENHUM', 'ANTERIOR', 'POSTERIOR'].indexOf(aj) < 0) return { erro: 'Ajuste inválido.' };
      return { regra: { tipo: 'DIA_FIXO', dia: dia, ajuste: aj } };
    }
    if (r.tipo === 'DIA_UTIL') {
      var n = inteiro(r.n, 1, 20);
      if (n === null) return { erro: 'Informe o dia útil (de 1º a 20º).' };
      return { regra: { tipo: 'DIA_UTIL', n: n } };
    }
    if (r.tipo === 'DIA_UTIL_FIM') {
      var m = inteiro(r.n, 1, 10);
      if (m === null) return { erro: 'Informe quantos dias úteis antes do fim (de 1 a 10).' };
      return { regra: { tipo: 'DIA_UTIL_FIM', n: m } };
    }
    if (r.tipo === 'SEMANAL') {
      var s = inteiro(r.dia, 0, 6);
      if (s === null) return { erro: 'Escolha o dia da semana.' };
      return { regra: { tipo: 'SEMANAL', dia: s } };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(r.data || ''))) return { erro: 'Informe a data do prazo.' };
    var d = deIso(r.data);
    if (paraIso(d) !== r.data || d.getUTCFullYear() < 2020 || d.getUTCFullYear() > 2100) return { erro: 'A data do prazo é inválida.' };
    return { regra: { tipo: 'UNICA', data: r.data } };
  }

  var API = {
    TIPOS: TIPOS, DIAS: DIAS, DIAS_CURTO: DIAS_CURTO,
    proximo: proximo, descrever: descrever, situacao: situacao, validar: validar,
    temFeriadosNoAno: temFeriadosNoAno, ehUtil: function (t, f) { return ehUtil(t, conjunto(f)); },
    diaSemana: diaSemana, dataBr: dataBr, dataCurta: dataCurta
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else raiz.CalcPrazo = API;
})(typeof window !== 'undefined' ? window : this);
