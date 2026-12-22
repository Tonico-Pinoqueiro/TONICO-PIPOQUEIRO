/* Tonico Pipoqueiro – Clube Pipoca — Painel de gestão (/gestao).
   Dados reais do Supabase, pelas funções protegidas pela senha do painel.
   A senha fica só nesta aba do navegador (sessionStorage), como no painel de pedidos. */
"use strict";
(() => {
const $ = id => document.getElementById(id), qa = s => document.querySelectorAll(s);
const CFG = window.tonicoDeliveryConfig || {};
const brlF = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }), numF = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });
const f = {
  brl: v => brlF.format(Number(v) || 0),
  brl0: v => 'R$ ' + new Intl.NumberFormat('pt-BR').format(Math.round(Number(v) || 0)),
  mil: v => v >= 1000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : brlF.format(v || 0),
  n: v => numF.format(Number(v) || 0),
  pct: v => (Number.isFinite(v) ? v * 100 : 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + '%',
  esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  dec: (v, c = 2) => v == null ? '' : String(Math.round(Number(v) * 10 ** c) / 10 ** c)
};
const num = t => { const x = String(t ?? '').trim().replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); return x === '' ? null : Number(x); };
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIASEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DIV = { delivery: { nome: 'Clube Pipoca Delivery', curto: 'Delivery' }, store: { nome: 'Clube Pipoca Store', curto: 'Store' } };
const COR = { delivery: 'var(--redT)', store: 'var(--gold)' };
const ART = { delivery: 'o Delivery', store: 'a Store' };
const TIT = { painel: 'Painel', pedidos: 'Central de pedidos', financeiro: 'Financeiro', fiscal: 'Fiscal', produtos: 'Produtos e estoque', compras: 'Compras e entradas', relatorios: 'Relatórios' };
const COLS = [['Novos', ['recebido']], ['Em preparo', ['aceito', 'preparando']], ['Prontos', ['pronto']], ['A caminho', ['a_caminho']]];
const FLUXO = { entrega: ['recebido', 'aceito', 'preparando', 'pronto', 'a_caminho', 'entregue'], retirada: ['recebido', 'aceito', 'preparando', 'pronto', 'entregue'] };
const ROT = { recebido: 'Aguardando pagamento', aceito: 'Pagamento confirmado', preparando: 'Preparando', pronto: 'Pronto', a_caminho: 'A caminho', entregue: 'Entregue', cancelado: 'Cancelado' };
const PAGO = ['aceito', 'preparando', 'pronto', 'a_caminho', 'entregue'];
const rotulo = p => p.status === 'entregue' && p.modo === 'retirada' ? 'Retirado' : p.status === 'pronto' ? (p.modo === 'retirada' ? 'Pronto para retirar' : 'Pronto! Peça o Uber') : ROT[p.status] || p.status;
const ACAO = { recebido: 'Confirmar pagamento', aceito: 'Começar preparo', preparando: 'Marcar como pronto', a_caminho: 'Confirmar entrega' };
const acao = p => p.status === 'pronto' ? (p.modo === 'entrega' ? 'Uber retirou o pedido' : 'Cliente retirou') : ACAO[p.status] || '';
const proximo = p => { const fl = FLUXO[p.modo]; const i = fl.indexOf(p.status); return i >= 0 && i < fl.length - 1 ? fl[i + 1] : null; };
const fim = p => ['entregue', 'cancelado'].includes(p.status);
const S = { periodo: 'mes', div: 'todas', modo: 'todos', separa: true, col: 0, pct: false, cat: 'Todas', busca: '', rl: 'mes', recem: null, prep: {} };
const D = { pedidos: [], vendas: [], E: null, loja: null, agora: new Date(), conhecidos: null };
let senha = ''; try { senha = sessionStorage.getItem('tonico-admin-pass') || ''; } catch (e) {}
const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 3200); };

/* ---------- servidor ---------- */
class ErroSenha extends Error {}
async function rpc(nome, args = {}) {
  let r;
  try {
    r = await fetch(String(CFG.url || '').replace(/\/$/, '') + '/rest/v1/rpc/' + nome, { method: 'POST', headers: { apikey: CFG.publicKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_password: senha, ...args }) });
  } catch (e) { throw new Error('Sem conexão com o servidor. Confira a internet.'); }
  const d = await r.json().catch(() => null);
  if (!r.ok && /senha incorreta/i.test(d?.message || '')) throw new ErroSenha(d.message);
  if (!r.ok) throw new Error(/function|schema cache|Could not find/i.test(d?.message || '') ? 'Falta instalar uma parte no Supabase (veja o passo a passo).' : (d?.message || 'O servidor não respondeu.'));
  if (d && d.error) { if (/senha|tentativas/i.test(d.error)) throw new ErroSenha(d.error); throw new Error(d.error); }
  return d;
}
function sairPorSenha(msg) {
  clearTimeout(timerP); clearTimeout(timerG);
  try { sessionStorage.removeItem('tonico-admin-pass'); } catch (e) {}
  senha = ''; $('app').hidden = true; $('login').hidden = false; $('loginErr').textContent = msg || ''; document.title = 'Painel de gestão | Clube Pipoca';
}

/* ---------- pedidos reais → modelo da tela ---------- */
const hhmm = d => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
function detalhe(l) {
  const a = [];
  if (l.flavor && l.flavor.name) a.push(l.flavor.name.replace(/\s*\(.*\)$/, '').toLowerCase());
  if (l.with_cheese === true) a.push('com queijo frito' + (l.cheese_included_grams ? ' (' + l.cheese_included_grams + ' g)' : ''));
  else if (l.with_cheese === false) a.push('sem queijo');
  if (l.cheese && l.cheese.quantity > 0) a.push('+' + l.cheese.quantity + ' adicional de queijo');
  if (Array.isArray(l.choices) && l.choices.length) a.push(l.choices.map(c => c.name).join(', '));
  if (l.customer_note) a.push('obs.: ' + l.customer_note);
  if (!a.length && l.note) a.push(l.note);
  return a.join(', ');
}
const totalItens = items => (items || []).reduce((s, l) => s + (typeof l.price === 'number' ? l.price * (l.quantity || 0) : 0), 0);
function modelo(o) {
  const c = new Date(o.created_at);
  return { id: o.id, cod: o.code, codC: String(o.code).replace(/^TP-/, ''), token: o.token, status: o.status, modo: o.mode === 'Entrega' ? 'entrega' : 'retirada', criado: c, hora: hhmm(c),
    cliente: o.customer_name, fone: o.phone, endereco: o.address, bairro: o.district || '', compl: o.complement, obs: o.notes, pag: o.payment,
    pago: PAGO.includes(o.status), atualizado: o.status_updated_at ? new Date(o.status_updated_at) : c,
    itens: (o.items || []).map(l => ({ q: l.quantity, nome: l.name, sabor: detalhe(l), preco: l.price, pid: l.product_id })), total: o.total != null ? Number(o.total) : totalItens(o.items) };
}
const minutos = p => Math.max(0, Math.floor((D.agora - p.criado) / 60000));
const primeiro = n => String(n || '').trim().split(/\s+/)[0] || '';
const nomeCurto = n => { const p = String(n || '').trim().split(/\s+/); return p.length > 1 ? p[0] + ' ' + p[p.length - 1][0] + '.' : p[0] || ''; };
const linkAcomp = t => new URL('/acompanhar?pedido=' + t, CFG.siteUrl || 'https://clubepipoca.com.br/').href;
function msgCliente(p, st) {
  const n = primeiro(p.cliente), link = linkAcomp(p.token), c = p.cod;
  const T = {
    recebido: `Olá, ${n}! Recebemos seu pedido ${c} 🍿 Assim que o pagamento for confirmado, começamos a preparar. Acompanhe aqui: ${link}`,
    aceito: `Olá, ${n}! Pagamento do pedido ${c} confirmado ✅ Já vamos preparar. Acompanhe aqui: ${link}`,
    preparando: `Olá, ${n}! Seu pedido ${c} está sendo preparado 🍿 Acompanhe aqui: ${link}`,
    pronto: p.modo === 'entrega' ? `Olá, ${n}! Seu pedido ${c} está PRONTO 🍿\n\nAgora é só pedir a entrega pelo Uber (Uber Flash). A corrida é paga por você no app. Abra o link, ele mostra os endereços e o botão do Uber:\n${link}\n\nDepois de pedir, me mande o nome do motorista ou a placa 😉`
      : `Olá, ${n}! Seu pedido ${c} está PRONTO para retirar 🍿 Av. Cidade Jardim, 681, casa 1 — Jardim Satélite. Acompanhe: ${link}`,
    a_caminho: `Olá, ${n}! Seu pedido ${c} já saiu com o Uber 🛵 Acompanhe: ${link}`,
    entregue: `Olá, ${n}! Obrigado pelo pedido ${c}! Bom apetite 🍿 Se puder, deixe sua avaliação no Google 💛`,
    cancelado: `Olá, ${n}! Sobre o pedido ${c}: `
  };
  return 'https://wa.me/55' + String(p.fone || '').replace(/^55(?=\d{10,11}$)/, '') + '?text=' + encodeURIComponent(T[st] || T.recebido);
}
const fone = d => { const x = String(d || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return x.length === 11 ? `(${x.slice(0, 2)}) ${x.slice(2, 7)}-${x.slice(7)}` : x.length === 10 ? `(${x.slice(0, 2)}) ${x.slice(2, 6)}-${x.slice(6)}` : x; };

/* ---------- estoque, ficha e custo ---------- */
const UN = { kg: 'kg', g: 'g', L: 'L', ml: 'ml', un: 'un.', pacote: 'pacote', caixa: 'caixa', fardo: 'fardo', rolo: 'rolo' };
const UNL = { un: 'Unidade', kg: 'Quilograma', g: 'Grama', L: 'Litro', ml: 'Mililitro', pacote: 'Pacote', caixa: 'Caixa', fardo: 'Fardo', rolo: 'Rolo' };
const PACOTES = ['pacote', 'caixa', 'fardo', 'rolo'];
const KIND = { insumo: 'Insumos de preparo (custo dos produtos)', embalagem: 'Embalagens', consumo: 'Materiais de consumo' };
const E = () => D.E || { items: [], stock_categories: [], recipes: [], order_materials: [], targets: [], expenses: [], flavors: [], products: [], categories: [], purchases: [], moves: [], linked: [], sold_30d: {} };
const prod = id => E().products.find(p => p.id === id);
const imgDe = p => (D.cat && D.cat[p.id] && D.cat[p.id].image) || '';
const ordem = (a, b) => { const o = D.catOrd || [], ca = o.indexOf(a.category_id), cb = o.indexOf(b.category_id); return (ca - cb) || (((D.cat || {})[a.id]?.sort || 0) - ((D.cat || {})[b.id]?.sort || 0)); };
const sitem = id => E().items.find(i => i.id === id);
// quantas unidades de estoque do material existem em 1 "de" (null = não convertem)
function fator(de, it) {
  const b = it.unit; if (!de || de === b) return 1;
  if (de === 'g' && b === 'kg') return 0.001; if (de === 'kg' && b === 'g') return 1000;
  if (de === 'ml' && b === 'L') return 0.001; if (de === 'L' && b === 'ml') return 1000;
  if (de === it.pack_unit && Number(it.pack_qty) > 0) return Number(it.pack_qty);
  return null;
}
const unidadesDe = it => [...new Set([it.unit, ...(it.unit === 'kg' ? ['g'] : it.unit === 'g' ? ['kg'] : it.unit === 'L' ? ['ml'] : it.unit === 'ml' ? ['L'] : []), ...(it.pack_unit ? [it.pack_unit] : [])])];
const unFicha = it => it.unit === 'kg' ? 'g' : it.unit === 'L' ? 'ml' : it.unit;
const custoDe = it => it && it.avg_cost != null ? Number(it.avg_cost) : null;
// linhas da ficha: todas (flv undefined), só as de todos os sabores (flv null) ou todos + o sabor
const ficha = (pid, flv) => E().recipes.filter(r => r.product_id === pid && (flv === undefined || (r.flavor || '*') === '*' || r.flavor === flv));
const prontos = () => E().products.filter(p => p.active && p.kind !== 'combo' && !p.flavor_ok && !ficha(p.id).length);
const catS = id => (E().stock_categories || []).find(c => c.id === id);
const nomeP = p => p.name + (p.size ? ' ' + p.size : '');
const mat = (x, c) => ({ k: 'i:' + x.id, id: x.id, nome: x.name, un: x.unit, tipo: c.name, cat: c.id, est: Number(x.qty), min: x.min_qty == null ? null : Number(x.min_qty), custo: custoDe(x), ativo: x.active, x });
// lista única para estoque e compras: materiais por categoria + produtos prontos (bebidas e doces)
function ITENS(comInativos) {
  const cats = E().stock_categories || [], its = [];
  if (cats.length) { for (const c of cats.slice().sort((a, b) => a.sort - b.sort)) if (c.active || comInativos) for (const x of E().items.filter(i => i.category_id === c.id && (i.active || comInativos))) its.push(mat(x, c)); }
  else for (const x of E().items.filter(i => i.active || comInativos)) its.push(mat(x, { id: x.kind, name: x.kind === 'insumo' ? 'Insumos' : 'Embalagens' }));
  return [...its, ...prontos().map(x => ({ k: 'p:' + x.id, id: x.id, nome: nomeP(x), un: 'un', tipo: 'Bebidas e doces', est: x.stock, min: null, custo: x.cost == null ? null : Number(x.cost), prod: true, ativo: true }))];
}
const itemK = k => ITENS(true).find(i => i.k === k);
const baixos = () => ITENS().filter(i => !i.prod && ((i.min != null && i.est < i.min) || i.est < 0));
const grupoCusto = it => it.kind === 'insumo' ? 'prod' : 'emb';
// custo de uma unidade do produto: {prod, emb, pend[]}; flv = sabor (null = só a parte comum)
function custoUnit(pid, comQueijo, flv = null) {
  const p = prod(pid), r = { prod: 0, emb: 0, pend: [] };
  if (!p) return r;
  const fi = ficha(pid, flv);
  if (ficha(pid).length) {
    for (const l of fi) { const it = sitem(l.item_id); if (!it) continue; if (it.avg_cost == null) { r.pend.push(it.name); continue; } r[grupoCusto(it)] += Number(l.qty) * Number(it.avg_cost); }
  } else if (p.cost != null) r.prod += Number(p.cost); else r.pend.push(nomeP(p));
  if (comQueijo && p.cheese_free_grams) { const q = sitem('queijo'); if (q && q.avg_cost != null) r.prod += p.cheese_free_grams * (fator('g', q) || 0.001) * Number(q.avg_cost); else r.pend.push('Queijo'); }
  return r;
}
const custoTot = c => c.prod + c.emb;
// custo de uma linha de pedido (inclui o sabor, o queijo incluso e os adicionais da própria linha)
function custoLinha(l) {
  const q = Number(l.quantity) || 0, flv = l.flavor && typeof l.flavor === 'object' ? l.flavor.id : (l.flavor || null);
  const c = custoUnit(l.product_id, l.with_cheese === true, flv);
  if (l.cheese && l.cheese.quantity > 0) { const a = custoUnit('adicional-queijo', false); c.prod += a.prod * l.cheese.quantity; c.emb += a.emb * l.cheese.quantity; c.pend.push(...a.pend); }
  return { prod: c.prod * q, emb: c.emb * q, pend: c.pend };
}
// materiais usados uma vez por pedido (sacola, lacre…)
function custoPedido(modo) {
  const m = modo === 'Entrega' || modo === 'entrega' ? 'entrega' : 'retirada', r = { emb: 0, pend: [], itens: [] };
  for (const x of E().order_materials || []) if (x.mode === 'todos' || x.mode === m) {
    const it = sitem(x.item_id); if (!it) continue; r.itens.push(it.name);
    if (it.avg_cost == null) r.pend.push(it.name); else r.emb += Number(x.qty) * Number(it.avg_cost);
  }
  return r;
}

/* ---------- margens e preço sugerido ---------- */
const GRUPOS = [['pipoca-sem-queijo', 'Pipocas sem queijo'], ['pipoca-com-queijo', 'Pipocas com queijo'], ['algodao', 'Algodão-doce'], ['bebidas', 'Refrigerantes'], ['adicionais', 'Adicionais'], ['combos', 'Combos']];
function grupoDe(p, comQueijo) {
  if (p.kind === 'combo') return 'combos'; if (p.flavor_ok) return comQueijo ? 'pipoca-com-queijo' : 'pipoca-sem-queijo';
  if (p.category_id === 'bebidas') return 'bebidas'; if (p.category_id === 'adicionais' || p.kind === 'adicional') return 'adicionais';
  if (p.category_id === 'algodao-doce') return 'algodao'; return null;
}
const alvo = (scope, ref) => (E().targets || []).find(t => t.scope === scope && t.ref === ref);
function meta(p, comQueijo) {
  const ref = p.id + (p.flavor_ok && comQueijo ? ':queijo' : ''), pr = alvo('produto', ref), g = grupoDe(p, comQueijo), gr = g ? alvo('grupo', g) : null;
  const val = k => pr && pr[k] != null ? Number(pr[k]) : gr && gr[k] != null ? Number(gr[k]) : null;
  return { desejada: val('desired'), minima: val('minimum'), proprio: !!pr, grupo: g, gNome: (GRUPOS.find(x => x[0] === g) || [])[1], gr, ref };
}
// situação da rentabilidade: c = {total, pend[]}
function rentab(preco, c, mt) {
  preco = Number(preco) || 0;
  const sug = mt.desejada != null && mt.desejada < 100 ? c.total / (1 - mt.desejada / 100) : null;
  if (c.pend.length) return { cls: 'neutro', rot: 'Custo parcial — margem pendente de validação', parcial: true, sug: null, lucro: null, mg: null };
  const lucro = preco - c.total, mg = preco ? lucro / preco * 100 : 0;
  const cls = lucro < 0 ? 'alerta' : mt.desejada == null ? 'neutro' : mg >= mt.desejada ? 'ok' : mt.minima == null ? 'pendente' : mg >= mt.minima ? 'pendente' : 'alerta';
  const rot = lucro < 0 ? 'Prejuízo' : mt.desejada == null ? 'Sem meta' : cls === 'ok' ? 'Na meta' : cls === 'pendente' ? 'Abaixo da desejada' : 'Abaixo da mínima';
  return { cls, rot, lucro, mg, sug };
}
const pctF = v => v == null ? '—' : (Math.round(v * 10) / 10).toLocaleString('pt-BR') + '%';
const pct2 = v => v == null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';
// custo para precificar uma pipoca: o sabor de maior custo (conservador)
function custoPreco(p, comQueijo) {
  const sab = p.flavor_ok && (E().flavors || []).length ? E().flavors.map(x => x.id) : [null];
  let pior = null, nome = null;
  for (const s of sab) { const c = custoUnit(p.id, comQueijo, s), t = { total: custoTot(c), pend: c.pend }; if (!pior || t.total > pior.total) { pior = t; nome = s; } }
  return { ...pior, sabor: nome && sab.length > 1 && E().recipes.some(r => r.product_id === p.id && r.flavor && r.flavor !== '*') ? (E().flavors.find(x => x.id === nome) || {}).name : null };
}

/* ---------- períodos e resumo de vendas ---------- */
const dia0 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
function janela(per) {
  const hoje = dia0(D.agora), amanha = addD(hoje, 1);
  if (per === 'hoje') return { ini: hoje, fim: amanha, antIni: addD(hoje, -1), antFim: hoje };
  if (per === '7d') return { ini: addD(hoje, -6), fim: amanha, antIni: addD(hoje, -13), antFim: addD(hoje, -6) };
  const ini = new Date(hoje.getFullYear(), hoje.getMonth(), 1), dias = hoje.getDate();
  const aIni = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
  return { ini, fim: amanha, antIni: aIni, antFim: new Date(aIni.getFullYear(), aIni.getMonth(), dias + 1) };
}
const divDe = o => o.mode === 'Entrega' ? 'delivery' : 'store';
const valor = o => o.total != null ? Number(o.total) : totalItens(o.items);
const taxaDe = o => { const F = E().finance || {}, v = /pix/i.test(o.payment || '') ? F.fee_pix : F.fee_card; return v == null ? null : Number(v); };
function agrega(lista) {
  const r = { bruta: 0, canc: 0, liquida: 0, cprod: 0, cemb: 0, taxas: 0, taxaPend: false, qtd: 0, pend: new Set() };
  for (const o of lista) {
    if (o.status === 'cancelado') { r.canc += valor(o); continue; }
    if (!PAGO.includes(o.status)) continue;
    r.liquida += valor(o); r.qtd++;
    for (const l of o.items || []) { const c = custoLinha(l); r.cprod += c.prod; r.cemb += c.emb; c.pend.forEach(x => r.pend.add(x)); }
    const cp = custoPedido(o.mode); r.cemb += cp.emb; cp.pend.forEach(x => r.pend.add(x));
    const tx = taxaDe(o); if (tx == null) r.taxaPend = true; else r.taxas += valor(o) * tx / 100;
  }
  r.bruta = r.liquida + r.canc; r.margem = r.liquida - r.cprod - r.cemb; r.ticket = r.qtd ? r.liquida / r.qtd : 0;
  return r;
}
function resumo(per, div = 'todas') {
  const j = janela(per), dentro = (o, a, b) => { const t = new Date(o.created_at); return t >= a && t < b; };
  const divs = div === 'todas' ? ['delivery', 'store'] : [div], por = {};
  for (const k of divs) por[k] = agrega(D.vendas.filter(o => divDe(o) === k && dentro(o, j.ini, j.fim)));
  const t = agrega(D.vendas.filter(o => divs.includes(divDe(o)) && dentro(o, j.ini, j.fim)));
  const ant = agrega(D.vendas.filter(o => divs.includes(divDe(o)) && dentro(o, j.antIni, j.antFim)));
  t.taxa = t.liquida ? t.margem / t.liquida : 0; t.varia = ant.liquida ? t.liquida / ant.liquida - 1 : null;
  const dias = []; for (let d = j.ini; d < j.fim; d = addD(d, 1)) dias.push(d);
  return { por, t, dias, j };
}
const doDia = (d, k) => agrega(D.vendas.filter(o => divDe(o) === k && dia0(new Date(o.created_at)).getTime() === d.getTime())).liquida;
const nomeMes = () => MESES[D.agora.getMonth()];
const PER = () => ({ hoje: 'hoje', '7d': 'nos últimos 7 dias', mes: 'em ' + nomeMes() });

/* ---------- alertas ---------- */
function alertas() {
  const a = [];
  D.pedidos.filter(p => !fim(p) && p.status !== 'recebido' && minutos(p) > 20).forEach(p => a.push(['r', `Pedido ${p.codC} ${(p.status === 'pronto' ? (p.modo === 'retirada' ? 'pronto para retirar' : 'pronto') : rotulo(p).toLowerCase())} há ${minutos(p)} min`, p.modo === 'entrega' ? 'Delivery · ' + p.bairro : 'Store · retirada', '#pedidos']));
  const pg = D.pedidos.filter(p => p.status === 'recebido');
  if (pg.length) a.push(['g', `${pg.length} ${pg.length > 1 ? 'pagamentos' : 'pagamento'} a confirmar`, pg.map(p => p.codC).join(', '), '#pedidos']);
  baixos().forEach(i => a.push(['g', i.est < 0 ? `Conferir estoque de ${i.nome}` : `Repor ${i.nome}`, `${f.n(i.est)} ${UN[i.un]} em estoque${i.min != null ? ', mínimo ' + f.n(i.min) : ''}`, '#compras']));
  const sem = E().products.filter(p => p.active && p.kind !== 'combo' && (!p.available || p.stock === 0));
  if (sem.length) a.push(['b', `${sem.length} ${sem.length > 1 ? 'produtos fora' : 'produto fora'} do cardápio agora`, sem.map(nomeP).join(', '), '#produtos']);
  if (D.E) { const vermelhos = E().products.filter(p => p.active && p.kind !== 'combo' && [false, ...(p.flavor_ok && p.cheese_free_grams ? [true] : [])].some(cq => rentab(p.price, custoPreco(p, cq), meta(p, cq)).cls === 'alerta'));
    if (vermelhos.length) a.push(['r', `${vermelhos.length} ${vermelhos.length > 1 ? 'produtos abaixo' : 'produto abaixo'} da margem mínima`, vermelhos.map(nomeP).join(', '), '#produtos']); }
  const sc = E().items.filter(i => i.active && i.avg_cost == null);
  if (D.E && sc.length) a.push(['b', `${sc.length} ${sc.length > 1 ? 'itens' : 'item'} sem custo médio`, sc.map(i => i.name).join(', '), '#compras']);
  a.push(['b', 'Emissão de NFC-e desligada', 'aguarda certificado, credenciamento e contabilidade', '#fiscal']);
  return a;
}
const alHTML = a => a.map(([c, t, s, h]) => `<li><a href="${h}"><span class="sg ${c}" aria-hidden="true">${c === 'r' ? '!' : c === 'g' ? '•' : 'i'}</span><span><b>${f.esc(t)}</b><small>${f.esc(s)}</small></span></a></li>`).join('');
function cabecalho() {
  const a = alertas(); $('nAl').textContent = a.length; $('popL').innerHTML = alHTML(a);
  const nv = D.pedidos.filter(p => p.status === 'recebido').length;
  $('bNovos').textContent = nv || '';
  document.title = (nv ? `(${nv}) ` : '') + 'Painel de gestão | Clube Pipoca';
  $('hora').textContent = `${DIASEM[D.agora.getDay()]}, ${String(D.agora.getDate()).padStart(2, '0')}/${String(D.agora.getMonth() + 1).padStart(2, '0')} · ${hhmm(D.agora)}`;
  qa('.mesN').forEach(b => b.textContent = nomeMes()[0].toUpperCase() + nomeMes().slice(1));
  if (D.loja) { $('loja').innerHTML = `<i></i>${D.loja.open ? 'Loja aberta' : 'Loja fechada'}`; $('loja').classList.toggle('fechada', !D.loja.open); }
}

/* ---------- painel ---------- */
function painel() {
  const R = resumo(S.periodo, S.div), t = R.t, ks = Object.keys(R.por);
  const maior = ks.slice().sort((a, b) => R.por[b].liquida - R.por[a].liquida)[0];
  const varia = t.varia == null ? 'Sem vendas no período anterior para comparar.' : `${f.pct(Math.abs(t.varia))} ${t.varia >= 0 ? 'acima' : 'abaixo'} do período anterior equivalente.`;
  $('achado').innerHTML = `${f.mil(t.liquida)} de receita líquida ${PER()[S.periodo]}` + (ks.length > 1 && t.liquida ? `; ${ART[maior]} responde por ${f.pct(R.por[maior].liquida / t.liquida)}.` : '.') + `<small>${varia} Margem bruta de ${f.pct(t.taxa)}, que não é lucro: tributos e despesas ainda entram.${t.pend.size ? ' Custo pendente: ' + f.esc([...t.pend].join(', ')) + '.' : ''}</small>`;
  const dl = R.por.delivery;
  $('cifras').innerHTML = [['Receita líquida', f.brl0(t.liquida), t.varia == null ? 'sem comparação' : (t.varia >= 0 ? '+' : '−') + f.pct(Math.abs(t.varia)) + ' no período'], ['Margem bruta', f.brl0(t.margem), f.pct(t.taxa) + ' da receita líquida'], ['Pedidos', f.n(t.qtd), ks.map(k => R.por[k].qtd + ' ' + DIV[k].curto.toLowerCase()).join(', ')], [dl ? 'Ticket médio Delivery' : 'Ticket médio', f.brl((dl || R.por[ks[0]]).ticket), 'por pedido']]
    .map(([a, b, c]) => `<div><dt>${a}</dt><dd>${b}<em>${c}</em></dd></div>`).join('');
  const mo = k => S.div === 'todas' || S.div === k;
  const vals = R.dias.map(d => ({ d, dl: mo('delivery') ? doDia(d, 'delivery') : 0, st: mo('store') ? doDia(d, 'store') : 0 }));
  const max = Math.max(...vals.map(v => v.dl + v.st), 1);
  $('cols').innerHTML = vals.map(v => `<div class="d${v.d.getDay() === 1 && !v.dl && !v.st ? ' fec' : ''}" title="${v.d.getDate()}/${v.d.getMonth() + 1}: ${f.brl(v.dl + v.st)}">` + (v.dl ? `<i style="height:${v.dl / max * 86}%"></i>` : '') + (v.st ? `<i class="s" style="height:${v.st / max * 86}%"></i>` : '') + '</div>').join('');
  $('cols').setAttribute('aria-label', 'Receita por dia ' + PER()[S.periodo]);
  $('eixo').innerHTML = vals.map(v => `<span>${v.d.getDate()}</span>`).join('');
  const cnt = st => D.pedidos.filter(p => st.includes(p.status)).length;
  $('agora').innerHTML = COLS.map(([n, s], k) => `<a href="#pedidos" data-c="${k}" class="${k === 0 && cnt(s) ? 'q' : ''}"><b>${cnt(s)}</b><span>${n}</span></a>`).join('');
  const al = alertas(); $('alT').textContent = al.length; $('alertas').innerHTML = alHTML(al.slice(0, 5));
  $('perR').textContent = { hoje: 'hoje', '7d': '7 dias', mes: nomeMes() }[S.periodo];
  const all = resumo(S.periodo).t.liquida;
  $('divs').innerHTML = ['delivery', 'store'].map(k => { const r = resumo(S.periodo, k).por[k]; return `<li style="${mo(k) ? '' : 'opacity:.4'}"><div class="l1"><span><i class="mk ${k}"></i>${DIV[k].nome}</span><span>${f.brl0(r.liquida)}</span></div><div class="bar"><i style="width:${all ? r.liquida / all * 100 : 0}%;background:${COR[k]}"></i></div><small>${f.pct(all ? r.liquida / all : 0)} · ${r.qtd} pedidos · margem ${f.pct(r.liquida ? r.margem / r.liquida : 0)}</small></li>`; }).join('');
  $('prox').innerHTML = baixos().map(i => `<li><span>${f.esc(i.nome)}<small>${f.n(i.est)} ${UN[i.un]}${i.min != null ? ' · mínimo ' + f.n(i.min) : ''}</small></span><span class="st alerta">${i.est < 0 ? 'Conferir' : 'Repor'}</span></li>`).join('') || `<li><span>${D.E ? 'Tudo acima do mínimo.' : 'Carregando o estoque…'}<small>Defina o mínimo de cada item em Produtos e estoque.</small></span></li>`;
  const rec = D.pedidos.filter(p => p.status === 'recebido');
  $('recP').innerHTML = rec.length ? rec.slice(0, 6).map(p => `<li><span>Pedido ${p.codC} · ${f.esc(nomeCurto(p.cliente))}<small>${f.esc(p.pag)} · aguardando pagamento há ${minutos(p)} min</small></span><span>${f.brl(p.total)}</span></li>`).join('') : '<li><span>Nenhum pagamento pendente.</span></li>';
}

/* ---------- pedidos ---------- */
function botaoAvancar(p, cls) {
  const n = proximo(p); if (!n || p.status === 'cancelado') return '';
  if (n === 'pronto') return `<a class="btn ${cls}" data-a="av" data-c="${p.id}" href="${msgCliente(p, 'pronto')}" target="_blank" rel="noopener">${acao(p)}</a>`;
  return `<button class="btn ${cls}" data-a="av" data-c="${p.id}">${acao(p)}</button>`;
}
function cmd(p) {
  const m = minutos(p), nv = m > 20 ? 'alta' : m > 10 ? 'med' : '';
  return `<article class="cmd${p.id === S.recem ? ' novo' : ''}" aria-label="Pedido ${p.cod}"><div class="papel"><span class="bar ${nv}" style="width:${Math.min(100, m / 30 * 100)}%"></span>
    <div class="h"><span class="cod">${p.codC}</span><span class="t ${nv}">${nv === 'alta' ? 'atrasado · ' : ''}há ${m < 600 ? m + ' min' : Math.floor(m / 60) + ' h'}</span></div>
    <div class="who"><i class="mk ${p.modo === 'entrega' ? 'delivery' : 'store'}"></i><span>${p.modo === 'entrega' ? f.esc(p.bairro) : 'Retirada na Store'} · ${f.esc(nomeCurto(p.cliente))} · ${p.hora}</span></div>
    <ul>${p.itens.map(i => `<li><b>${i.q}×</b><span>${f.esc(String(i.nome).replace(/^Pipoca /, ''))}${i.sabor ? `<small>${f.esc(i.sabor)}</small>` : ''}</span></li>`).join('')}</ul>
    <div class="pg ${p.pago ? '' : 'falta'}"><span>${f.esc(p.pag)}${p.pago ? ' · pago' : ' · a confirmar'}</span><span>${f.brl(p.total)}</span></div>
    <div class="ac">${botaoAvancar(p, (p.status === 'recebido' ? 'pri' : 'lin') + ' sm')}<button class="qi" data-a="ver" data-c="${p.id}" aria-label="Abrir comanda ${p.cod}">Comanda</button></div>
  </div></article>`;
}
function pedidos() {
  qa('#modo button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === S.modo));
  const ok = p => S.modo === 'todos' || p.modo === S.modo;
  const at = D.pedidos.filter(p => !fim(p) && ok(p));
  const atras = at.filter(p => p.status !== 'recebido' && minutos(p) > 20), nov = at.filter(p => p.status === 'recebido');
  $('pedA').innerHTML = `${at.length} ${at.length === 1 ? 'pedido' : 'pedidos'} em andamento` + `<small>${at.filter(p => p.modo === 'entrega').length} no Clube Pipoca Delivery e ${at.filter(p => p.modo === 'retirada').length} para retirar na Clube Pipoca Store.</small>`;
  $('aviso').innerHTML = atras.length || nov.length ? `<div class="aviso">${atras.length ? `<b>${atras.length} ${atras.length > 1 ? 'pedidos passaram' : 'pedido passou'} de 20 min</b>` : ''}${nov.length ? `<span>${nov.length} ${nov.length > 1 ? 'novos esperam' : 'novo espera'} confirmação do pagamento</span>` : ''}</div>` : '<div class="aviso calmo">Nenhum pedido atrasado.</div>';
  $('etTabs').innerHTML = COLS.map(([n, s], k) => `<button data-c="${k}" aria-pressed="${S.col === k}">${n} ${at.filter(p => s.includes(p.status)).length}</button>`).join('');
  const faixa = modo => COLS.map(([n, s], k) => {
    if (modo === 'retirada' && k === 3) return `<div class="col na${S.col === k ? ' on' : ''}">Retirada na Store não tem etapa de entrega.</div>`;
    const ps = D.pedidos.filter(p => s.includes(p.status) && ok(p) && (!modo || p.modo === modo)).sort((a, b) => minutos(b) - minutos(a));
    return `<div class="col${S.col === k ? ' on' : ''}"><h3>${n}<b>${ps.length}</b></h3>${ps.length ? ps.map(cmd).join('') : `<p class="vazio">${k === 0 ? 'Nenhum pedido novo. Eles chegam aqui na hora.' : 'Nada nesta etapa.'}</p>`}</div>`;
  }).join('');
  if (S.separa) $('quadro').innerHTML = [['entrega', 'Clube Pipoca Delivery', 'entrega pelo app da Uber'], ['retirada', 'Clube Pipoca Store', 'retirada na Av. Cidade Jardim, 681']].filter(([m]) => S.modo === 'todos' || S.modo === m).map(([m, n, d]) => `<div class="faixaD"><i class="mk ${m === 'entrega' ? 'delivery' : 'store'}"></i>${n} <span>${d}</span></div>` + faixa(m)).join('');
  else $('quadro').innerHTML = faixa(null);
  const hoje = dia0(D.agora), fe = D.pedidos.filter(p => fim(p) && ok(p) && p.atualizado >= hoje);
  $('conclS').textContent = `Concluídos hoje (${fe.length})`;
  $('concl').innerHTML = `<thead><tr><th>Pedido</th><th>Hora</th><th>Cliente</th><th>Divisão</th><th>Situação</th><th class="r">Total</th><th></th></tr></thead><tbody>` + fe.map(p => `<tr><td>${p.cod}</td><td>${p.hora}</td><td>${f.esc(p.cliente)}</td><td>${p.modo === 'entrega' ? 'Delivery' : 'Store'}</td><td><span class="st ${p.status}">${rotulo(p)}</span></td><td class="r">${f.brl(p.total)}</td><td><button class="qi" data-a="ver" data-c="${p.id}">Comanda</button></td></tr>`).join('') + '</tbody>';
}
function comanda(id) {
  const p = D.pedidos.find(x => x.id === id); if (!p) return fechar();
  const fl = FLUXO[p.modo], i = fl.indexOf(p.status), ck = S.prep[id] || {};
  const end = p.modo === 'entrega' ? `${p.endereco || ''} — ${p.bairro}, São José dos Campos - SP` : '';
  abrir(`<button class="x" data-a="fechar" aria-label="Fechar">✕</button><span class="st ${p.status}">${rotulo(p)}</span>
   <h2>Comanda ${p.codC}</h2><p class="sim" style="margin:0">${p.modo === 'entrega' ? 'Clube Pipoca Delivery · ' + f.esc(p.bairro) : 'Clube Pipoca Store · retirada'} · ${f.esc(p.cliente)} · recebido às ${p.hora} de ${p.criado.toLocaleDateString('pt-BR')}</p>
   ${p.status === 'cancelado' ? '' : `<ol class="passos">${fl.map((s, j) => `<li class="${j < i ? 'f' : j === i ? 'a' : ''}">${s === 'entregue' && p.modo === 'retirada' ? 'Retirado' : s === 'recebido' ? 'Recebido' : s === 'aceito' ? 'Pago' : ROT[s]}</li>`).join('')}</ol>`}
   <ul class="prep">${p.itens.map((x, k) => `<li class="${ck[k] ? 'ok' : ''}"><label><input type="checkbox" data-k="${k}" data-c="${p.id}" ${ck[k] ? 'checked' : ''} aria-label="Item separado"><b>${x.q}×</b><span>${f.esc(x.nome)}${x.sabor ? `<small>${f.esc(x.sabor)}</small>` : ''}</span></label></li>`).join('')}</ul>
   <dl class="cdl"><dt>Cliente</dt><dd>${f.esc(p.cliente)}</dd><dt>WhatsApp</dt><dd><a href="https://wa.me/55${f.esc(String(p.fone).replace(/^55(?=\d{10,11}$)/, ''))}" target="_blank" rel="noopener">${fone(p.fone)}</a></dd>
   ${p.modo === 'entrega' ? `<dt>Endereço</dt><dd><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(end)}" target="_blank" rel="noopener">${f.esc(end)}</a>${p.compl ? '<br>' + f.esc(p.compl) : ''}<br><button class="qi" data-a="copia" data-t="${f.esc(end + (p.compl ? ' (' + p.compl + ')' : ''))}">Copiar endereço</button></dd>` : ''}
   <dt>Pagamento</dt><dd>${f.esc(p.pag)} · ${p.pago ? 'confirmado' : p.status === 'cancelado' ? 'cancelado' : 'a confirmar'}</dd><dt>Total</dt><dd>${f.brl(p.total)}</dd>${p.modo === 'entrega' ? '<dt>Entrega</dt><dd>paga pelo cliente no app da Uber</dd>' : ''}${p.obs ? `<dt>Observações</dt><dd>${f.esc(p.obs)}</dd>` : ''}</dl>
   <div class="ac">${botaoAvancar(p, 'pri')}<a class="btn lin" href="${msgCliente(p, p.status)}" target="_blank" rel="noopener">Avisar cliente: ${rotulo(p)}</a>${fim(p) ? '' : `<button class="btn" data-a="cx" data-c="${p.id}">Cancelar pedido</button>`}</div>
   <label class="sim" style="display:grid;gap:6px;margin-top:16px">Corrigir a situação<select data-a="st" data-c="${p.id}">${Object.keys(ROT).map(s => `<option value="${s}" ${s === p.status ? 'selected' : ''}>${rotulo({ ...p, status: s })}</option>`).join('')}</select></label>`);
}
async function mudar(id, st, el) {
  if (el) el.disabled = true;
  try { await rpc('admin_set_status', { p_order: id, p_status: st }); const p = D.pedidos.find(x => x.id === id); toast(`${p ? p.cod : 'Pedido'}: ${rotulo({ ...(p || {}), status: st }).toLowerCase()}`); await carregarPedidos(); carregarGestao(); }
  catch (e) { if (e instanceof ErroSenha) return sairPorSenha(e.message); toast(e.message); if (el) el.disabled = false; }
}
async function acaoPedido(b) {
  const id = b.dataset.c, a = b.dataset.a, p = D.pedidos.find(x => x.id === id);
  if (a === 'ver') { comanda(id); return; }
  if (a === 'copia') { try { await navigator.clipboard.writeText(b.dataset.t); toast('Endereço copiado'); } catch (e) { toast('Não foi possível copiar neste navegador'); } return; }
  if (!p) return;
  if (a === 'av') { const n = proximo(p); if (n) await mudar(id, n, b.tagName === 'BUTTON' ? b : null); }
  if (a === 'cx') { if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Confirmar cancelamento'; b.classList.add('pri'); return; } await mudar(id, 'cancelado', b); }
  if ($('gav').classList.contains('on')) comanda(id);
}

/* ---------- financeiro ---------- */
function financeiro() {
  const R = resumo('mes'), d = R.por.delivery, s = R.por.store, t = R.t, pc = S.pct;
  const hoje = D.agora.getDate(), mes = nomeMes(), Mes = mes[0].toUpperCase() + mes.slice(1);
  const mIni = `${D.agora.getFullYear()}-${String(D.agora.getMonth() + 1).padStart(2, '0')}-01`;
  const desp = (E().expenses || []).filter(e => String(e.month).slice(0, 10) === mIni), soma = k => desp.filter(e => e.kind === k).reduce((a, e) => a + Number(e.amount), 0);
  const dv = soma('variavel'), df = soma('fixa'), dt = soma('tributo'), F = E().finance || {};
  const taxasOk = !d.taxaPend && !s.taxaPend;
  const mc = t.margem - t.taxas - dv, liq = mc - df - dt;
  $('finA').innerHTML = `Lucro bruto de ${f.brl0(t.margem)} sobre ${f.brl0(t.liquida)} de receita líquida.${taxasOk ? ` Margem de contribuição de ${f.brl0(mc)} e lucro líquido de ${f.brl0(liq)}.` : ' Faltam as taxas dos meios de pagamento para fechar o resultado.'}<small>${Mes} de ${D.agora.getFullYear()}, dias 1 a ${hoje}. Pedidos com pagamento confirmado; custo pela ficha técnica e pelos materiais por pedido, com o custo médio atual.${t.pend.size ? ' Custo pendente: ' + f.esc([...t.pend].join(', ')) + '.' : ''} Compras não entram aqui como despesa: o custo já vem de cada pedido vendido, para não descontar duas vezes.</small>`;
  const L = [
    ['Receita bruta de vendas', 'base', d.bruta, s.bruta], ['Cancelamentos', 'menos', d.canc, s.canc], ['Receita líquida', 'sub', d.liquida, s.liquida],
    ['Custo dos produtos (insumos)', 'menos', d.cprod, s.cprod, 'Pela ficha técnica; bebidas e algodão-doce pelo custo médio de compra.'], ['Embalagens e materiais', 'menos', d.cemb, s.cemb, 'Por produto (ficha) e por pedido (sacola, lacre…).'], ['Lucro bruto', 'sub', d.margem, s.margem],
    ['Taxas dos meios de pagamento', 'menos', d.taxaPend ? 'a lançar' : d.taxas, s.taxaPend ? 'a lançar' : s.taxas, taxasOk ? `Pix ${pct2(F.fee_pix)} · cartão ${pct2(F.fee_card)}` : 'Informe as taxas abaixo.'],
    ['Despesas variáveis', 'menos', dv, null, null, true], ['Margem de contribuição', 'sub', taxasOk ? d.margem - d.taxas : 'a lançar', taxasOk ? s.margem - s.taxas : 'a lançar', null, false, taxasOk ? mc : 'a lançar'],
    ['Despesas fixas', 'menos', df, null, null, true], ['Tributos (DAS do MEI e outros)', 'menos', dt, null, null, true]];
  const base = [d.liquida, s.liquida], bt = t.liquida, fmt = v => (Math.round(v * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pf = (v, b) => b ? f.pct(v / b) : '—';
  $('dre').innerHTML = `<thead><tr><th>${Mes} (R$)</th><th><i class="mk delivery"></i>Delivery</th><th><i class="mk store"></i>Store</th><th>Total</th></tr></thead><tbody>` + L.map(([r, tipo, a, b, nota, unico, totX]) => {
    const si = tipo === 'menos' ? '(−) ' : tipo === 'mais' ? '(+) ' : tipo === 'sub' ? '= ' : '';
    if (unico) return `<tr><td>${si}${r}<small>${nota || 'da empresa, não rateadas entre as divisões'}</small></td><td colspan="2" class="q">—</td><td class="t">${pc ? pf(a, bt) : fmt(a)}</td></tr>`;
    const c = (v, j) => v === null ? '<td class="q">—</td>' : typeof v === 'string' ? `<td class="q">${v}</td>` : `<td>${pc ? pf(v, base[j]) : fmt(v)}</td>`;
    const tot = totX !== undefined ? totX : typeof a === 'string' || typeof b === 'string' ? 'a lançar' : (a || 0) + (b || 0);
    return `<tr class="${tipo === 'sub' ? 'sub' : ''}"><td>${si}${r}${nota ? `<small>${nota}</small>` : ''}</td>${c(a, 0)}${c(b, 1)}<td class="t">${typeof tot === 'string' ? tot : pc ? pf(tot, bt) : fmt(tot)}</td></tr>`;
  }).join('') + `<tr class="res"><td>= Lucro líquido<small>Receita líquida − custos − taxas − despesas − tributos.</small></td><td colspan="2" class="q"></td><td class="t" style="text-align:right">${taxasOk ? (pc ? pf(liq, bt) : fmt(liq)) : 'incompleto: faltam as taxas'}</td></tr></tbody>`;
  const hojeD = dia0(D.agora), sem = [3, 2, 1, 0].map(k => { const fimS = addD(hojeD, 1 - 7 * k), iniS = addD(fimS, -7); const e = agrega(D.vendas.filter(o => { const x = new Date(o.created_at); return x >= iniS && x < fimS; })).liquida; const sa = E().purchases.filter(c => { const x = new Date(c.purchased_on + 'T12:00:00'); return x >= iniS && x < fimS; }).reduce((a, c) => a + Number(c.total), 0); return { s: `${iniS.getDate()}/${iniS.getMonth() + 1}–${addD(fimS, -1).getDate()}/${addD(fimS, -1).getMonth() + 1}`, e, sa }; });
  const mx = Math.max(...sem.flatMap(x => [x.e, x.sa]), 1);
  $('fluxo').innerHTML = sem.map(x => `<div title="${x.s}: entradas ${f.brl0(x.e)}, saídas ${f.brl0(x.sa)}"><i style="height:${x.e / mx * 100}%"></i><i class="s" style="height:${x.sa / mx * 100}%"></i></div>`).join('');
  $('fluxoX').innerHTML = sem.map(x => `<span>${x.s}<b>saldo ${f.brl0(x.e - x.sa)}</b></span>`).join('');
  const rec = D.pedidos.filter(p => p.status === 'recebido');
  $('rec').innerHTML = rec.length ? rec.map(p => `<li class="sl"><span><i class="mk ${p.modo === 'entrega' ? 'delivery' : 'store'}"></i>Pedido ${p.codC} · ${f.esc(nomeCurto(p.cliente))}<small>${f.esc(p.pag)} · aguardando há ${minutos(p)} min</small></span><b>${f.brl(p.total)}</b></li>`).join('') : '<li class="sl"><span>Nenhum pedido aguardando pagamento.</span></li>';
  $('recT').textContent = f.brl0(rec.reduce((a, p) => a + p.total, 0));
  const ini = new Date(D.agora.getFullYear(), D.agora.getMonth(), 1), cm = E().purchases.filter(c => new Date(c.purchased_on + 'T12:00:00') >= ini);
  $('pag').innerHTML = cm.length ? cm.slice(0, 8).map(c => `<li class="sl"><span>${f.esc(c.supplier || 'Compra sem fornecedor')}<small>${new Date(c.purchased_on + 'T12:00:00').toLocaleDateString('pt-BR')} · ${(c.lines || []).length} ${(c.lines || []).length === 1 ? 'item' : 'itens'}</small></span><b>${f.brl(c.total)}</b></li>`).join('') : '<li class="sl"><span>Nenhuma compra registrada neste mês.<small>Registre em Compras e entradas.</small></span></li>';
  $('pagT').textContent = f.brl0(cm.reduce((a, c) => a + Number(c.total), 0));
  // meta e configurações
  if (!$('metaB').contains(document.activeElement)) {
    const ga = F.goal_amount == null ? null : Number(F.goal_amount), gp = F.goal_pct == null ? null : Number(F.goal_pct);
    const alvoR = Math.max(ga || 0, gp != null ? bt * gp / 100 : 0), prog = alvoR && taxasOk ? Math.max(0, Math.min(1, liq / alvoR)) : null;
    const val = v => v == null ? '' : f.dec(v, 2).replace('.', ',');
    $('metaB').innerHTML = `<h2>Meta de lucro líquido <span>${Mes}</span></h2>
      ${alvoR ? `<div class="metaV"><b>${taxasOk ? f.brl0(liq) : '—'}</b> de ${f.brl0(alvoR)}${prog != null ? ` · ${f.pct(prog)}` : ''}</div><div class="bar"><i style="width:${(prog || 0) * 100}%;background:${prog >= 1 ? 'var(--ok)' : 'var(--gold)'}"></i></div><p class="sim" style="margin:6px 0 12px">${ga != null ? 'Meta em reais: ' + f.brl0(ga) : ''}${ga != null && gp != null ? ' · ' : ''}${gp != null ? `Meta em %: ${pctF(gp)} da receita líquida (${f.brl0(bt * gp / 100)})` : ''}. Vale a maior.</p>` : '<p class="sim">Defina a meta em reais, em % da receita líquida, ou as duas.</p>'}
      <form id="finF" class="fxg">
        <label class="fxc">Meta mensal (R$)<input type="text" inputmode="decimal" name="goal_amount" value="${val(ga)}" placeholder="—"></label>
        <label class="fxc">Meta (% da receita líquida)<input type="text" inputmode="decimal" name="goal_pct" value="${val(gp)}" placeholder="—"></label>
        <label class="fxc">Taxa do Pix (%)<input type="text" inputmode="decimal" name="fee_pix" value="${val(F.fee_pix)}" placeholder="ex.: 0"><small>do seu banco ou maquininha</small></label>
        <label class="fxc">Taxa do cartão de débito (%)<input type="text" inputmode="decimal" name="fee_card" value="${val(F.fee_card)}" placeholder="ex.: 1,99"></label>
        <div class="ac" style="grid-column:1/-1;margin-top:0"><button class="btn pri" type="submit">Salvar meta e taxas</button></div>
      </form>`;
  }
  if (!$('despB').contains(document.activeElement)) {
    const K = { fixa: 'Fixa', variavel: 'Variável', tributo: 'Tributo' };
    $('despB').innerHTML = `<h2>Despesas de ${mes} <span>${f.brl0(df + dv + dt)}</span></h2>
      <ul class="lista conta">${desp.length ? desp.map(e => `<li class="sl"><span>${f.esc(e.description)}<small>${K[e.kind]}</small></span><span class="dsp"><b>${f.brl(e.amount)}</b><button class="qi" data-dx="${e.id}" aria-label="Excluir despesa ${f.esc(e.description)}">✕</button></span></li>`).join('') : '<li class="sl"><span>Nenhuma despesa lançada neste mês.<small>Ex.: aluguel, energia, gás, DAS do MEI, internet.</small></span></li>'}</ul>
      <form id="despF" class="fxg" style="margin-top:12px">
        <label class="fxc" style="grid-column:1/-1">Descrição<input type="text" name="description" maxlength="80" autocomplete="off" placeholder="ex.: Energia elétrica"></label>
        <label class="fxc">Valor (R$)<input type="text" inputmode="decimal" name="amount"></label>
        <label class="fxc">Tipo<select name="kind"><option value="fixa">Fixa (aluguel, internet…)</option><option value="variavel">Variável (gás, entregas…)</option><option value="tributo">Tributo (DAS do MEI…)</option></select></label>
        <p class="erroC" id="despErr" role="alert" style="grid-column:1/-1;margin:0"></p>
        <div class="ac" style="grid-column:1/-1;margin-top:0"><button class="btn" type="submit">Lançar despesa</button></div>
      </form>`;
  }
}
async function salvarFinanceiro(e) {
  e.preventDefault(); const F = e.target.elements, d = {};
  for (const k of ['goal_amount', 'goal_pct', 'fee_pix', 'fee_card']) { const v = num(F[k].value); if (v != null && !(v >= 0)) return toast('Use números iguais ou maiores que zero.'); if (k !== 'goal_amount' && v != null && v >= (k === 'goal_pct' ? 100 : 50)) return toast('Confira as porcentagens.'); d[k] = v; }
  try { await rpc('admin_finance_save', { p_data: d }); toast('Meta e taxas salvas'); document.activeElement.blur(); await carregarGestao(); }
  catch (x) { if (x instanceof ErroSenha) return sairPorSenha(x.message); toast(x.message); }
}
async function lancarDespesa(e) {
  e.preventDefault(); const F = e.target.elements, v = num(F.amount.value), ds = F.description.value.trim();
  if (ds.length < 2) return ($('despErr').textContent = 'Informe a descrição.');
  if (!(v >= 0) || v === null) return ($('despErr').textContent = 'Informe o valor.');
  const mIni = `${D.agora.getFullYear()}-${String(D.agora.getMonth() + 1).padStart(2, '0')}-01`;
  try { await rpc('admin_expense_add', { p_data: { month: mIni, description: ds, amount: v, kind: F.kind.value } }); toast('Despesa lançada'); document.activeElement.blur(); await carregarGestao(); }
  catch (x) { if (x instanceof ErroSenha) return sairPorSenha(x.message); $('despErr').textContent = x.message; }
}

/* ---------- fiscal ---------- */
const ORIGEM = { '0': '0 · Nacional', '1': '1 · Estrangeira, importação direta', '2': '2 · Estrangeira, mercado interno', '3': '3 · Nacional, importação 40–70%', '4': '4 · Nacional, processo básico', '5': '5 · Nacional, importação até 40%', '6': '6 · Estrangeira, importação direta sem similar', '7': '7 · Estrangeira, mercado interno sem similar', '8': '8 · Nacional, importação acima de 70%' };
const situacaoF = x => !x ? ['pendente', D.fiscalErro ? 'Cadastro fiscal não instalado' : 'Carregando…'] : x.revisado && x.completo ? ['ok', 'Revisado pela contabilidade'] : x.completo ? ['pendente', 'Preenchido · a validar'] : (x.ncm || x.cfop || x.csosn) ? ['pendente', 'Falta ' + ['ncm', 'cfop', 'csosn', 'origem', 'unidade'].filter(k => !x[k]).map(k => k === 'ncm' ? 'NCM' : k === 'cfop' ? 'CFOP' : k === 'csosn' ? 'CSOSN' : k).join(', ')] : ['pendente', 'Aguardando contabilidade'];
function fiscal() {
  const ps = E().products.filter(p => p.active && p.kind !== 'combo').sort(ordem);
  const fd = id => D.fiscal ? D.fiscal.find(x => x.product_id === id) : null;
  const okProd = D.fiscal && ps.length && ps.every(p => { const x = fd(p.id); return x && x.completo && x.revisado; });
  const P = [
    { t: 'Dados cadastrais conferidos com a contabilidade', d: 'Razão social, CNPJ, inscrição estadual e endereço', s: 'pendente' },
    { t: 'Certificado digital A1 no cofre do servidor', d: 'Arquivo .pfx e senha enviados só pelo canal seguro', s: 'pendente' },
    { t: 'Credenciamento para NFC-e na SEFAZ-SP', d: 'Feito pela contabilidade', s: 'pendente' },
    { t: 'CSC e identificador do CSC', d: 'Gerados no portal da SEFAZ após o credenciamento', s: 'pendente' },
    { t: `Dados fiscais dos ${ps.length} produtos`, d: 'NCM, CFOP, CSOSN, origem e unidade, informados pela contabilidade', s: okProd ? 'pronto' : 'pendente' },
    { t: 'Testes em homologação na SEFAZ', d: 'Notas de teste, sem valor fiscal · o módulo passou nos testes locais, mas a homologação na SEFAZ ainda não foi feita', s: 'pendente' },
    { t: 'Sua autorização para ligar a emissão', d: 'Só depois de todos os itens acima', s: 'pendente' }];
  const Dc = [
    { t: 'Momento da emissão', v: 'Ao marcar o pedido como entregue · sua decisão; confirmar com a contabilidade', s: 'decidido' },
    { t: 'Regime do emitente', v: 'MEI (SIMEI), CRT 4 · NFC-e modelo 65 · a confirmar com a contabilidade', s: 'pendente' },
    { t: 'Taxa de entrega da Uber na nota', v: 'A validar', s: 'pendente' },
    { t: 'Tratamento fiscal dos refrigerantes', v: 'Informado: CFOP 5102, CSOSN 102 · confirmar CSOSN 102 ou 500 (ST)', s: 'pendente' },
    { t: 'Caminho a partir de 2027 (MEI)', v: 'A validar', s: 'pendente' }];
  const pend = P.filter(p => p.s !== 'pronto').length;
  $('fxN').textContent = `${pend} de ${P.length} pendentes`;
  $('fxP').innerHTML = P.map(p => `<li class="${p.s}"><span><b>${p.t}</b><small>${p.d}</small></span><span class="st ${p.s === 'pronto' ? 'ok' : 'pendente'}">${p.s === 'pronto' ? 'Feito' : 'Pendente'}</span></li>`).join('');
  $('fxD').innerHTML = Dc.map(d => `<li><span>${d.t}<small>${d.v}</small></span><span class="st ${d.s}">${d.s === 'decidido' ? 'Decidido' : 'A validar'}</span></li>`).join('');
  const cel = v => v ? `<td>${f.esc(v)}</td>` : '<td class="sim">—</td>';
  $('fxT').innerHTML = `<thead><tr><th>Produto</th><th>NCM</th><th>CFOP</th><th>CSOSN</th><th>Origem</th><th>Situação</th><th><span class="sr-only">Editar</span></th></tr></thead><tbody>` + ps.map(p => { const x = fd(p.id), [c, t] = situacaoF(D.fiscal ? x || {} : null);
    return `<tr><td data-l="Produto">${f.esc(nomeP(p))}${x && x.cest ? `<small class="sim" style="display:block">CEST ${f.esc(x.cest)} · ${f.esc(x.unidade || '')}</small>` : ''}</td>${cel(x && x.ncm)}${cel(x && x.cfop)}${cel(x && x.csosn)}${cel(x && x.origem)}<td><span class="st ${c}">${t}</span></td><td>${D.fiscal ? `<button class="btn sm" data-fx="${p.id}" aria-label="Editar dados fiscais de ${f.esc(nomeP(p))}">Editar</button>` : ''}</td></tr>`; }).join('') + '</tbody>';
}
function fiscalProduto(id) {
  const p = prod(id), x = (D.fiscal || []).find(y => y.product_id === id) || {};
  const campo = (k, rot, ajuda, extra = '') => `<label class="fxc">${rot}<input type="text" name="${k}" value="${f.esc(x[k] || '')}" ${extra} autocomplete="off"><small>${ajuda}</small></label>`;
  abrir(`<button class="x" data-a="fechar" aria-label="Fechar">✕</button><span class="st info">Dados fiscais</span><h2>${f.esc(nomeP(p))}</h2>
    <p class="sim" style="margin:0">Preencha com o que a contabilidade informar. Nada é presumido. Isto não emite nota: a emissão continua desligada.</p>
    <form id="fxF" class="fxg">
      ${campo('ncm', 'NCM', '8 dígitos', 'inputmode="numeric" maxlength="10"')}
      ${campo('cest', 'CEST', '7 dígitos, com os zeros iniciais', 'inputmode="numeric" maxlength="9"')}
      ${campo('cfop', 'CFOP', '4 dígitos (MEI: 5102 nas vendas)', 'inputmode="numeric" maxlength="5"')}
      <label class="fxc">CSOSN<select name="csosn"><option value="">—</option>${['101', '102', '103', '201', '202', '203', '300', '400', '500', '900'].map(c => `<option ${x.csosn === c ? 'selected' : ''}>${c}</option>`).join('')}</select><small>código do Simples Nacional / MEI</small></label>
      <label class="fxc">Origem<select name="origem"><option value="">— não informada</option>${Object.entries(ORIGEM).map(([k, v]) => `<option value="${k}" ${x.origem === k ? 'selected' : ''}>${v}</option>`).join('')}</select><small>a contabilidade informa</small></label>
      ${campo('unidade', 'Unidade (comercial e tributável)', 'ex.: UN', 'maxlength="6"')}
      ${campo('gtin', 'GTIN/EAN', 'código de barras; deixe vazio se não tiver', 'inputmode="numeric" maxlength="14"')}
      <label class="fxc" style="grid-column:1/-1">Observação<input type="text" name="observacao" maxlength="300" value="${f.esc(x.observacao || '')}"></label>
      <label class="fxk"><input type="checkbox" name="revisado" ${x.revisado ? 'checked' : ''}> A contabilidade conferiu estes dados</label>
      <p class="erroC" id="fxErr" role="alert" style="grid-column:1/-1"></p>
      <div class="ac" style="grid-column:1/-1"><button class="btn pri" type="submit">Salvar dados fiscais</button><button class="btn" type="button" data-a="fechar">Cancelar</button></div>
    </form>`);
  $('fxF').onsubmit = async e => {
    e.preventDefault(); const F = e.target.elements, dg = n => F[n].value.replace(/\D/g, '');
    const d = { ncm: dg('ncm'), cest: dg('cest'), cfop: dg('cfop'), csosn: F.csosn.value, origem: F.origem.value, unidade: F.unidade.value.trim().toUpperCase(), gtin: dg('gtin'), observacao: F.observacao.value, revisado: F.revisado.checked };
    const erro = d.ncm && d.ncm.length !== 8 ? 'O NCM tem 8 dígitos.' : d.cest && d.cest.length !== 7 ? 'O CEST tem 7 dígitos (mantenha os zeros iniciais).' : d.cfop && !/^[1-7]\d{3}$/.test(d.cfop) ? 'O CFOP tem 4 dígitos.' : d.gtin && ![8, 12, 13, 14].includes(d.gtin.length) ? 'O GTIN tem 8, 12, 13 ou 14 dígitos.' : '';
    if (erro) return ($('fxErr').textContent = erro);
    const b = e.target.querySelector('[type=submit]'); b.disabled = true;
    try { await rpc('fiscal_admin_save_produto', { p_product: id, p_dados: d }); toast(`Dados fiscais de ${nomeP(p)} salvos`); fechar(); await carregarFiscal(); }
    catch (x) { if (x instanceof ErroSenha) return sairPorSenha(x.message); $('fxErr').textContent = x.message; b.disabled = false; }
  };
}
async function carregarFiscal() {
  try { const r = await rpc('fiscal_admin_produtos'); D.fiscal = Array.isArray(r) ? r : []; D.fiscalErro = null; }
  catch (e) { if (e instanceof ErroSenha) return sairPorSenha(e.message); D.fiscal = null; D.fiscalErro = e.message; }
  if (atual === 'fiscal') fiscal();
}

/* ---------- produtos e estoque ---------- */
const catNome = id => (E().categories.find(c => c.id === id) || {}).name || id;
const linhaEst = i => { const u = UN[i.un], b = (i.min != null && i.est < i.min) || i.est < 0;
  const pac = i.x && i.x.pack_unit ? ` · compra em ${i.x.pack_unit} de ${f.n(i.x.pack_qty)} ${u}` : '';
  return `<li class="le${i.ativo ? '' : ' inat'}"><span class="ln"><b>${f.esc(i.nome)}</b><small>${i.prod ? 'esgota na loja ao chegar a zero' : i.min != null ? 'mínimo ' + f.n(i.min) + ' ' + u : 'sem mínimo definido'} · custo por ${u}${pac}</small></span>
   <label>Estoque (${u})<input type="text" inputmode="decimal" data-est="${i.k}" value="${i.est == null ? '' : f.dec(i.est, 3).replace('.', ',')}" placeholder="${i.prod ? 'livre' : '0'}" aria-label="Estoque de ${f.esc(i.nome)}" ${i.ativo ? '' : 'disabled'}></label>
   ${i.prod ? '<label>Mínimo<input type="text" disabled value="—" aria-label="Mínimo não se aplica"></label>' : `<label>Mínimo<input type="text" inputmode="decimal" data-min="${i.k}" value="${i.min == null ? '' : f.dec(i.min, 3).replace('.', ',')}" placeholder="—" aria-label="Estoque mínimo de ${f.esc(i.nome)}" ${i.ativo ? '' : 'disabled'}></label>`}
   <label>Custo médio R$<input type="text" inputmode="decimal" data-cm="${i.k}" value="${i.custo == null ? '' : f.dec(i.custo, 4).replace('.', ',')}" placeholder="pendente" aria-label="Custo médio de ${f.esc(i.nome)}" ${i.ativo ? '' : 'disabled'}></label>
   ${!i.ativo ? '<span class="st neutro">Inativo</span>' : i.est === 0 && i.prod ? '<span class="st alerta">Esgotado</span>' : b ? `<span class="st alerta">${i.est < 0 ? 'Conferir' : 'Repor'}</span>` : i.custo == null ? '<span class="st pendente">Sem custo</span>' : '<span class="st ok">Ok</span>'}
   <span class="bts">${i.ativo ? `<button class="btn sm" data-entra="${i.k}" aria-label="Registrar compra de ${f.esc(i.nome)}">Compra</button>` : ''}${i.prod ? '' : `<button class="btn sm lin" data-mat="${i.id}" aria-label="Editar ${f.esc(i.nome)}, ver histórico">Editar</button>`}</span></li>`; };
function chipMargem(p, comQueijo) {
  const c = custoPreco(p, comQueijo), mt = meta(p, comQueijo), r = rentab(p.price, c, mt);
  return { c, mt, r, html: r.parcial ? `<span class="st neutro" title="${r.rot}">Custo parcial</span>` : `<span class="st ${r.cls}" title="${r.rot}">${pctF(r.mg)}</span>` };
}
function produtos() {
  const ps = E().products.filter(p => p.active && p.kind !== 'combo').sort(ordem);
  const cats = ['Todas', ...new Set(ps.map(p => catNome(p.category_id)))];
  if (!cats.includes(S.cat)) S.cat = 'Todas';
  $('cat').innerHTML = cats.map(c => `<button data-c="${f.esc(c)}" aria-pressed="${S.cat === c}">${f.esc(c.replace(/^Pipocas Premium$/, 'Pipocas'))}</button>`).join('');
  const q = S.busca.toLowerCase(), vis = ps.filter(p => (S.cat === 'Todas' || catNome(p.category_id) === S.cat) && (!q || nomeP(p).toLowerCase().includes(q)));
  const fora = ps.filter(p => !p.available || p.stock === 0).length, bx = baixos().length;
  const abaixo = ps.filter(p => [false, ...(p.flavor_ok && p.cheese_free_grams ? [true] : [])].some(cq => ['alerta', 'pendente'].includes(chipMargem(p, cq).r.cls))).length;
  $('prA').innerHTML = D.E ? `${ps.length - fora} de ${ps.length} produtos à venda agora<small>${fora} fora do cardápio, ${bx} ${bx === 1 ? 'material' : 'materiais'} abaixo do mínimo e ${abaixo} ${abaixo === 1 ? 'produto' : 'produtos'} abaixo da margem desejada.</small>` : 'Carregando…';
  $('prT').innerHTML = `<thead><tr><th>Produto</th><th class="r">Preço</th><th class="r">Custo</th><th class="r">Margem bruta un.</th><th>Rentabilidade</th><th class="r">Vendidos 30 dias</th><th>À venda</th><th>Ficha técnica</th></tr></thead><tbody>` + (vis.length ? vis.map(p => {
    const pip = !!p.flavor_ok && !!p.cheese_free_grams, sq = chipMargem(p, false), cq = pip ? chipMargem(p, true) : null, sem = p.stock === 0;
    const custoTxt = c => c.pend.length && !c.total ? '<span class="sim">pendente</span>' : f.brl(c.total) + (c.pend.length ? '<br><span class="sim">+ pendente</span>' : '');
    const mgTxt = x => x.r.parcial ? '<span class="sim">pendente</span>' : `${f.brl(x.r.lucro)}`;
    const meta1 = x => x.mt.desejada == null ? '<small class="sim">sem meta</small>' : `<small class="sim">meta ${pctF(x.mt.desejada)}${x.mt.minima != null ? ' · mín. ' + pctF(x.mt.minima) : ''}</small>`;
    return `<tr><td><span class="pt">${imgDe(p) ? `<img src="${f.esc(imgDe(p))}" alt="" width="44" height="44" loading="lazy">` : '<span></span>'}<span><b>${f.esc(nomeP(p))}</b><small>${f.esc(catNome(p.category_id).replace(/^Pipocas Premium$/, 'Pipocas'))}${p.stock != null ? ' · ' + p.stock + ' em estoque' : ''}</small></span></span></td><td class="r">${f.brl(p.price)}</td>
      <td class="r">${pip ? `${custoTxt(sq.c)} <span class="sim">sem queijo</span><br>${custoTxt(cq.c)} <span class="sim">com queijo</span>` : custoTxt(sq.c)}</td>
      <td class="r">${pip ? `${mgTxt(sq)}<br>${mgTxt(cq)}` : mgTxt(sq)}</td>
      <td><span class="rtb">${pip ? `<span>${sq.html} ${meta1(sq)}</span><span>${cq.html} ${meta1(cq)}</span>` : `<span>${sq.html} ${meta1(sq)}</span>`}</span>${(sq.r.parcial || (cq && cq.r.parcial)) ? '<small class="sim parc">Custo parcial — margem pendente de validação</small>' : ''}</td>
      <td class="r">${E().sold_30d[p.id] || 0}</td><td><label class="sw"><input type="checkbox" data-p="${p.id}" ${p.available && !sem ? 'checked' : ''} ${sem ? 'disabled' : ''} aria-label="${f.esc(nomeP(p))} à venda">${sem ? '<span class="st alerta">sem estoque</span>' : ''}</label></td><td>${ficha(p.id).length || p.flavor_ok ? `<button class="btn sm" data-fi="${p.id}" aria-label="Ficha técnica de ${f.esc(nomeP(p))}">Ver ficha</button>` : `<button class="btn sm" data-fi="${p.id}" aria-label="Precificação de ${f.esc(nomeP(p))}">Precificar</button>`}</td></tr>`;
  }).join('') : `<tr><td colspan="8"><p class="vazio">${D.E ? 'Nenhum produto com esse nome. Confira a busca ou escolha outra categoria.' : 'Carregando…'}</p></td></tr>`) + '</tbody>';
  // categorias de materiais
  const cats2 = (E().stock_categories || []).slice().sort((a, b) => a.sort - b.sort), todos = ITENS(true).filter(i => !i.prod);
  $('cats').innerHTML = cats2.length ? cats2.map((c, j) => {
    const its = todos.filter(i => i.cat === c.id), at = its.filter(i => i.ativo), ina = its.filter(i => !i.ativo);
    return `<div class="bloco cat${c.active ? '' : ' inat'}"><h2>${f.esc(c.name)} <span>${c.active ? KIND[c.kind] : 'categoria inativa'}</span></h2>
      <div class="catBts"><button class="btn sm" data-novomat="${c.id}" ${c.active ? '' : 'disabled'}>+ Adicionar item</button><button class="btn sm lin" data-cated="${c.id}">Editar categoria</button>
        <button class="qi" data-catmv="${c.id}" data-d="-1" ${j ? '' : 'disabled'} aria-label="Subir ${f.esc(c.name)}">↑</button><button class="qi" data-catmv="${c.id}" data-d="1" ${j < cats2.length - 1 ? '' : 'disabled'} aria-label="Descer ${f.esc(c.name)}">↓</button></div>
      <ul class="lista">${at.map(linhaEst).join('') || '<li><span class="sim">Nenhum material nesta categoria. Use "+ Adicionar item".</span></li>'}</ul>
      ${ina.length ? `<details class="inats"><summary>Inativos (${ina.length})</summary><ul class="lista">${ina.map(linhaEst).join('')}</ul></details>` : ''}</div>`;
  }).join('') : '<div class="bloco"><p class="vazio">Falta instalar a atualização de materiais no Supabase.</p></div>';
  porPedido(); margensGrupo();
}
/* materiais usados uma vez por pedido */
let ppEd = null, ppSujo = false;
function porPedido() {
  if (!D.E) return;
  if (!ppEd || !ppSujo) ppEd = (E().order_materials || []).map(m => { const it = sitem(m.item_id); const u = m.unit_used || (it ? unFicha(it) : 'un'); return { id: m.item_id, mode: m.mode, q: it ? String(Math.round(Number(m.qty) / (fator(u, it) || 1) * 1000) / 1000).replace('.', ',') : String(m.qty), u }; });
  const its = ITENS().filter(i => !i.prod), ce = custoPedido('Entrega'), cr = custoPedido('Retirada na loja');
  $('porPed').innerHTML = `<h2>Materiais por pedido <span>usados uma vez em cada pedido</span></h2>
    <p class="sim" style="margin:0 0 10px">Ex.: uma sacola para levar três pipocas conta uma vez só. Saem do estoque quando o pagamento é confirmado.</p>
    <div class="ppL">${ppEd.map((l, k) => { const it = sitem(l.id); return `<div class="ppR"><label>Material<select data-pp="${k}" data-c="id"><option value="">Escolha</option>${its.map(i => `<option value="${i.id}" ${i.id === l.id ? 'selected' : ''}>${f.esc(i.nome)}</option>`).join('')}</select></label>
      <label>Quando<select data-pp="${k}" data-c="mode">${[['todos', 'Todos os pedidos'], ['entrega', 'Só entrega'], ['retirada', 'Só retirada']].map(([v, t]) => `<option value="${v}" ${v === l.mode ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Quantidade<input type="text" inputmode="decimal" data-pp="${k}" data-c="q" value="${f.esc(l.q)}"></label>
      <label>Unidade<select data-pp="${k}" data-c="u">${(it ? unidadesDe(it) : ['un']).map(u => `<option value="${u}" ${u === l.u ? 'selected' : ''}>${UN[u]}</option>`).join('')}</select></label>
      <button type="button" class="qi" data-pprm="${k}" aria-label="Tirar material ${k + 1}">✕</button></div>`; }).join('') || '<p class="sim">Nenhum material por pedido.</p>'}</div>
    <div class="addF"><button type="button" class="btn sm lin" id="ppMais">+ Adicionar material</button><button type="button" class="btn sm pri" id="ppSalva">Salvar materiais por pedido</button></div>
    <p class="sim" style="margin:6px 0 0">Custo por pedido: entrega ${f.brl(ce.emb)}${ce.pend.length ? ' + pendente' : ''} · retirada ${f.brl(cr.emb)}${cr.pend.length ? ' + pendente' : ''}.</p>`;
}
async function salvarPorPedido(b) {
  const out = [];
  for (const [k, l] of ppEd.entries()) {
    if (!l.id && !l.q) continue; const it = sitem(l.id), q = num(l.q);
    if (!it) return toast(`Escolha o material da linha ${k + 1}.`);
    if (!(q > 0)) return toast(`Informe a quantidade da linha ${k + 1}.`);
    const fa = fator(l.u, it); if (fa == null) return toast(`A unidade da linha ${k + 1} não converte para ${UN[it.unit]}.`);
    out.push({ item_id: it.id, mode: l.mode, qty: String(Math.round(q * fa * 10000) / 10000), unit_used: l.u });
  }
  b.disabled = true;
  try { await rpc('admin_order_materials_save', { p_lines: out }); ppEd = null; ppSujo = false; toast('Materiais por pedido salvos'); await carregarGestao(); }
  catch (e) { if (e instanceof ErroSenha) return sairPorSenha(e.message); toast(e.message); b.disabled = false; }
}
/* margens desejada e mínima por grupo */
function margensGrupo() {
  if (!D.E || $('margG').contains(document.activeElement)) return;
  $('margG').innerHTML = `<h2>Margens por grupo <span>sugestões iniciais, editáveis</span></h2>
    <div class="scroll" tabindex="0" role="region" aria-label="Margens por grupo"><table class="tab mgT"><thead><tr><th>Grupo</th><th class="r">Desejada (%)</th><th class="r">Mínima (%)</th></tr></thead><tbody>${GRUPOS.map(([g, n]) => { const a = alvo('grupo', g) || {};
      return `<tr><td>${n}</td><td class="r"><input type="text" inputmode="decimal" data-mg="${g}" data-c="desired" value="${a.desired == null ? '' : f.dec(a.desired, 2).replace('.', ',')}" placeholder="—" aria-label="Margem desejada de ${n}"></td><td class="r"><input type="text" inputmode="decimal" data-mg="${g}" data-c="minimum" value="${a.minimum == null ? '' : f.dec(a.minimum, 2).replace('.', ',')}" placeholder="—" aria-label="Margem mínima de ${n}"></td></tr>`; }).join('')}</tbody></table></div>
    <p class="sim" style="margin:8px 0 0">Margem bruta (%) = (preço − custo direto) ÷ preço × 100. Cada produto pode ter a sua na ficha técnica. Nenhum preço muda sozinho.</p>`;
}
async function salvarMargemGrupo(t) {
  const g = t.dataset.mg, a = alvo('grupo', g) || {}, linha = t.closest('tr');
  const d = num(linha.querySelector('[data-c=desired]').value), m = num(linha.querySelector('[data-c=minimum]').value);
  if ((d != null && !(d >= 0 && d < 100)) || (m != null && !(m >= 0 && m < 100))) { toast('Use margens entre 0% e 99%.'); return margensGrupo(); }
  try { await rpc('admin_price_target_save', { p_scope: 'grupo', p_ref: g, p_desired: d, p_minimum: m }); toast('Margens do grupo salvas; indicadores recalculados'); await carregarGestao(); }
  catch (e) { if (e instanceof ErroSenha) return sairPorSenha(e.message); toast(e.message); }
}

/* ---------- gaveta: categoria ---------- */
function categoriaEd(id) {
  const c = id ? catS(id) : null, n = c ? ITENS(true).filter(i => i.cat === id && !i.prod).length : 0;
  abrir(`<button class="x" data-a="fechar" aria-label="Fechar">✕</button><span class="st info">${c ? 'Categoria' : 'Nova categoria'}</span><h2>${c ? f.esc(c.name) : 'Nova categoria de materiais'}</h2>
    <form id="catF" class="fxg">
      <label class="fxc" style="grid-column:1/-1">Nome<input type="text" name="name" maxlength="40" value="${c ? f.esc(c.name) : ''}" required autocomplete="off"><small>Ex.: Materiais de entrega, Etiquetas, Ingredientes do caramelo</small></label>
      <label class="fxc" style="grid-column:1/-1">Tipo de custo<select name="kind">${Object.entries(KIND).map(([k, v]) => `<option value="${k}" ${(c ? c.kind : 'consumo') === k ? 'selected' : ''}>${v}</option>`).join('')}</select><small>Insumos entram no custo dos produtos; embalagens e materiais de consumo, no custo das embalagens e materiais.</small></label>
      ${c ? `<label class="fxk"><input type="checkbox" name="active" ${c.active ? 'checked' : ''}> Categoria ativa</label>` : ''}
      <p class="erroC" id="catErr" role="alert" style="grid-column:1/-1"></p>
      <div class="ac" style="grid-column:1/-1"><button class="btn pri" type="submit">${c ? 'Salvar categoria' : 'Criar categoria'}</button><button class="btn" type="button" data-a="fechar">Cancelar</button>
      ${c ? (n ? `<span class="sim">${n} ${n === 1 ? 'material' : 'materiais'} nesta categoria: para excluir, transfira ou exclua os materiais antes, ou inative a categoria.</span>` : `<button class="btn" type="button" data-a="catdel" data-c="${c.id}">Excluir categoria</button>`) : ''}</div>
    </form>`);
  $('catF').onsubmit = async e => {
    e.preventDefault(); const F = e.target.elements, d = { name: F.name.value.trim(), kind: F.kind.value }; if (c) d.active = F.active.checked;
    if (d.name.length < 2) return ($('catErr').textContent = 'Informe o nome da categoria.');
    try { const r = await rpc('admin_stock_category_save', { p_id: c ? c.id : null, p_data: d }); toast(c ? 'Categoria salva' : 'Categoria criada'); fechar(); await carregarGestao(); }
    catch (x) { if (x instanceof ErroSenha) return sairPorSenha(x.message); $('catErr').textContent = x.message; }
  };
}
/* ---------- gaveta: material ---------- */
function materialEd(id, catPadrao) {
  const it = id ? sitem(id) : null, ligado = it && (E().linked || []).includes(it.id), cats = (E().stock_categories || []).slice().sort((a, b) => a.sort - b.sort);
  abrir(`<button class="x" data-a="fechar" aria-label="Fechar">✕</button><span class="st info">${it ? 'Material' : 'Novo material'}</span><h2>${it ? f.esc(it.name) : 'Adicionar item'}</h2>
    ${it ? `<p class="sim" style="margin:0">Em estoque: ${f.n(it.qty)} ${UN[it.unit]} · custo médio ${it.avg_cost == null ? 'pendente' : f.brl(it.avg_cost) + ' por ' + UN[it.unit]}. Quantidade e custo se ajustam na lista ou por uma compra.</p>` : '<p class="sim" style="margin:0">O material entra com estoque zero e custo pendente. Registre a primeira compra ou digite a contagem e o custo na lista.</p>'}
    <form id="matF" class="fxg">
      <label class="fxc" style="grid-column:1/-1">Nome<input type="text" name="name" maxlength="60" value="${it ? f.esc(it.name) : ''}" required autocomplete="off"><small>Ex.: Sacolinha, Etiqueta adesiva, Lacre de segurança, Guardanapo, Açúcar</small></label>
      <label class="fxc">Categoria<select name="category_id">${cats.filter(c => c.active || (it && c.id === it.category_id)).map(c => `<option value="${c.id}" ${(it ? it.category_id : catPadrao) === c.id ? 'selected' : ''}>${f.esc(c.name)}</option>`).join('')}</select><small>${it ? 'Trocar aqui transfere o material de categoria.' : '&nbsp;'}</small></label>
      <label class="fxc">Unidade de estoque e custo<select name="unit" ${ligado ? 'disabled' : ''}>${Object.keys(UNL).map(u => `<option value="${u}" ${(it ? it.unit : 'un') === u ? 'selected' : ''}>${UNL[u]}</option>`).join('')}</select><small>${ligado ? 'Não muda depois de ter histórico ou estar numa ficha.' : 'Como o material é contado e usado.'}</small></label>
      <label class="fxc">Embalagem de compra<select name="pack_unit"><option value="">Nenhuma (compra na própria unidade)</option>${PACOTES.map(u => `<option value="${u}" ${it && it.pack_unit === u ? 'selected' : ''}>${UNL[u]}</option>`).join('')}</select><small>Ex.: pacote com 100 sacolinhas</small></label>
      <label class="fxc">Unidades por embalagem<input type="text" inputmode="decimal" name="pack_qty" value="${it && it.pack_qty != null ? f.dec(it.pack_qty, 3).replace('.', ',') : ''}" placeholder="—"><small>quantas unidades de estoque vêm em cada uma</small></label>
      <label class="fxc">Estoque mínimo<input type="text" inputmode="decimal" name="min_qty" value="${it && it.min_qty != null ? f.dec(it.min_qty, 3).replace('.', ',') : ''}" placeholder="sem alerta"><small>abaixo disso aparece "Repor"</small></label>
      ${it ? `<label class="fxk"><input type="checkbox" name="active" ${it.active ? 'checked' : ''}> Material ativo (inativo não aparece nas compras, fichas e alertas)</label>` : ''}
      <p class="erroC" id="matErr" role="alert" style="grid-column:1/-1"></p>
      <div class="ac" style="grid-column:1/-1"><button class="btn pri" type="submit">${it ? 'Salvar material' : 'Adicionar item'}</button><button class="btn" type="button" data-a="fechar">Cancelar</button>
        ${it ? (ligado ? '<span class="sim">Tem histórico ou está numa ficha: pode ser inativado, não excluído.</span>' : `<button class="btn" type="button" data-a="matdel" data-c="${it.id}">Excluir material</button>`) : ''}</div>
    </form>${it ? `<h3 style="margin:24px 0 8px;font-size:16px">Histórico</h3><div id="matH" class="sim">Carregando…</div>` : ''}`);
  $('matF').onsubmit = async e => {
    e.preventDefault(); const F = e.target.elements, pu = F.pack_unit.value, pq = num(F.pack_qty.value), mn = num(F.min_qty.value);
    const d = { name: F.name.value.trim(), category_id: F.category_id.value, pack_unit: pu || null, pack_qty: pu ? pq : null, min_qty: mn };
    if (!ligado) d.unit = F.unit.value;
    if (d.name.length < 2) return ($('matErr').textContent = 'Informe o nome do material.');
    if (pu && !(pq > 0)) return ($('matErr').textContent = `Informe quantas unidades vêm em cada ${pu}.`);
    if (pu && PACOTES.includes(d.unit || it.unit)) return ($('matErr').textContent = 'Com unidade de estoque em pacote, caixa, fardo ou rolo, deixe a embalagem de compra em "Nenhuma".');
    if (mn != null && !(mn >= 0)) return ($('matErr').textContent = 'O mínimo é um número igual ou maior que zero.');
    try {
      if (it) { d.active = F.active.checked; await rpc('admin_stock_item_save', { p_id: it.id, p_changes: d }); toast('Material salvo'); }
      else { await rpc('admin_stock_item_create', { p_data: d }); toast('Material adicionado: já aparece nas compras e nas fichas técnicas'); }
      fechar(); await carregarGestao();
    } catch (x) { if (x instanceof ErroSenha) return sairPorSenha(x.message); $('matErr').textContent = x.message; }
  };
  if (it) rpc('admin_stock_item_history', { p_id: it.id }).then(r => {
    const MOT = { compra: 'Compra', pedido: 'Pedido pago', cancelamento: 'Pedido cancelado', ajuste: 'Ajuste manual' }, ms = r.moves || [];
    if (!$('matH')) return;
    $('matH').innerHTML = ms.length ? `<div class="scroll" tabindex="0" role="region" aria-label="Histórico do material"><table class="tab"><thead><tr><th>Quando</th><th>Motivo</th><th class="r">Quantidade</th><th class="r">Fica</th><th class="r">Custo médio</th></tr></thead><tbody>${ms.map(m => `<tr><td>${new Date(m.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</td><td>${MOT[m.reason] || m.reason}${m.supplier ? ' · ' + f.esc(m.supplier) : ''}${m.note ? ' · ' + f.esc(m.note) : ''}${m.qty_entered != null && m.unit_used && m.unit_used !== it.unit ? `<br><small>${f.n(m.qty_entered)} ${UN[m.unit_used] || m.unit_used} por ${f.brl(m.paid)}</small>` : ''}</td><td class="r">${Number(m.delta) > 0 ? '+' : ''}${f.n(m.delta)} ${UN[it.unit]}</td><td class="r">${m.qty_after == null ? '' : f.n(m.qty_after)}</td><td class="r">${m.cost_after == null ? '' : f.brl(m.cost_after)}</td></tr>`).join('')}</tbody></table></div>` : 'Nenhuma movimentação ainda.';
  }).catch(x => { if ($('matH')) $('matH').textContent = x.message; });
}
async function excluirAlgo(b, nome, args, msg) {
  if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Confirmar exclusão'; b.classList.add('pri'); return; }
  b.disabled = true;
  try { await rpc(nome, args); toast(msg); fechar(); await carregarGestao(); }
  catch (x) { if (x instanceof ErroSenha) return sairPorSenha(x.message); toast(x.message); b.disabled = false; }
}

/* ---------- gaveta: ficha técnica, precificação e rentabilidade ---------- */
let fichaEd = null;
function fichaTec(pid, manter) {
  const p = prod(pid); if (!p) return;
  const sabores = p.flavor_ok ? (E().flavors || []) : [];
  if (!manter) fichaEd = { pid, custos: {}, mg: {}, linhas: ficha(pid).sort((a, b) => E().items.findIndex(i => i.id === a.item_id) - E().items.findIndex(i => i.id === b.item_id)).map(r => { const it = sitem(r.item_id), u = r.unit_used && fator(r.unit_used, it) ? r.unit_used : unFicha(it); return { id: r.item_id, flv: r.flavor || '*', u, q: Math.round(Number(r.qty) / fator(u, it) * 10000) / 10000 }; }) };
  const qj = sitem('queijo'), qc = qj ? custoFicha('queijo') : null, temFicha = fichaEd.linhas.length || p.flavor_ok;
  const ln = (l, k) => { const it = sitem(l.id), cu = custoFicha(l.id), fa = fator(l.u, it) || 0;
    return `<tr><td>${f.esc(it.name)}${sabores.length ? `<br><select data-fl="${k}" aria-label="Sabor de ${f.esc(it.name)}"><option value="*">Todos os sabores</option>${sabores.map(s => `<option value="${s.id}" ${l.flv === s.id ? 'selected' : ''}>Só ${f.esc(s.name.replace(/\s*\(.*\)$/, '').toLowerCase())}</option>`).join('')}</select>` : ''}</td>
      <td class="r"><input type="text" inputmode="decimal" data-fq="${k}" value="${String(l.q).replace('.', ',')}" aria-label="Quantidade de ${f.esc(it.name)}"><select data-fu="${k}" aria-label="Unidade de ${f.esc(it.name)}">${unidadesDe(it).map(u => `<option value="${u}" ${u === l.u ? 'selected' : ''}>${UN[u]}</option>`).join('')}</select><button class="tira" data-a="ftira" data-k="${k}" aria-label="Tirar ${f.esc(it.name)} da ficha">✕</button></td>
      <td class="r"><input type="text" inputmode="decimal" data-fc="${l.id}" value="${cu == null ? '' : f.dec(cu, 4).replace('.', ',')}" placeholder="pendente" aria-label="Custo médio de ${f.esc(it.name)}, em reais por ${UN[it.unit]}"><small class="ro">/${UN[it.unit]}</small></td>
      <td class="r" data-fv="${k}">${cu == null ? '—' : f.brl(l.q * fa * cu)}</td></tr>`; };
  const cats = (E().stock_categories || []).slice().sort((a, b) => a.sort - b.sort).filter(c => c.active);
  const usados = new Set(fichaEd.linhas.map(l => l.id + '|' + l.flv));
  const opts = cats.map(c => { const its = E().items.filter(i => i.active && i.category_id === c.id && !usados.has(i.id + '|*')); return its.length ? `<optgroup label="${f.esc(c.name)}">${its.map(i => `<option value="${i.id}">${f.esc(i.name)} (${UN[i.unit]})</option>`).join('')}</optgroup>` : ''; }).join('');
  abrir(`<button class="x" data-a="fechar" aria-label="Fechar">✕</button><span class="st info">Ficha técnica</span><h2>${f.esc(nomeP(p))}</h2><p class="sim" style="margin:0">Preço ${f.brl(p.price)}. Quantidade em qualquer unidade compatível (g ou kg, ml ou L, unidade ou embalagem). O custo médio vale para o material em todo o painel.</p>
    ${temFicha ? `<div class="scroll" style="margin-top:14px"><table class="tab ficha"><thead><tr><th>Material</th><th class="r">Quantidade usada</th><th class="r">Custo médio</th><th class="r">Custo</th></tr></thead><tbody>${fichaEd.linhas.map(ln).join('')}
    ${p.flavor_ok && p.cheese_free_grams ? `<tr><td>Queijo frito incluso<br><small class="sim">só quando o cliente escolhe "com queijo"</small></td><td class="r ro">${p.cheese_free_grams} g<br><small>gramatura do cardápio</small></td><td class="r">${qj ? `<input type="text" inputmode="decimal" data-fc="queijo" data-g="${p.cheese_free_grams}" value="${qc == null ? '' : f.dec(qc, 4).replace('.', ',')}" placeholder="pendente" aria-label="Custo médio do queijo, em reais por ${UN[qj.unit]}"><small class="ro">/${UN[qj.unit]}</small>` : '—'}</td><td class="r" data-fvq>${qc == null ? '—' : f.brl(p.cheese_free_grams * (fator('g', qj) || 0.001) * qc)}</td></tr>` : ''}</tbody></table></div>
    <div class="addF"><select id="fAdd" aria-label="Material para adicionar à ficha"><option value="">+ Adicionar material à ficha…</option>${opts}</select></div>` : `<p class="sim" style="margin:14px 0 0">Produto comprado pronto: o custo vem do custo médio das compras (${p.cost == null ? 'pendente' : f.brl(p.cost)}).</p>`}
    <div id="fVar">${varFicha()}</div>
    <h3 style="margin:22px 0 4px;font-size:16px">Precificação e rentabilidade</h3>
    <div id="fPre">${precoFicha()}</div>
    <div class="ac"><button class="btn pri" data-a="fsalva" data-p="${pid}">Salvar ficha e margens</button><button class="btn" data-a="fechar">Cancelar</button></div>`);
  $('gav').classList.add('larga');
}
const custoFicha = k => fichaEd && fichaEd.custos[k] !== undefined ? fichaEd.custos[k] : custoDe(sitem(k));
// custo pela ficha em edição: sabor flv (null = só comum)
function custoEd(flv, comQueijo) {
  const p = prod(fichaEd.pid); let c = 0, pend = [];
  if (!fichaEd.linhas.length && !p.flavor_ok) return { total: p.cost == null ? 0 : Number(p.cost), pend: p.cost == null ? [nomeP(p)] : [] };
  for (const l of fichaEd.linhas) { if (l.flv !== '*' && l.flv !== flv) continue; const it = sitem(l.id), v = custoFicha(l.id), fa = fator(l.u, it); if (v == null) pend.push(it.name); else c += (Number(l.q) || 0) * (fa || 0) * v; }
  if (comQueijo && p.cheese_free_grams) { const qj = sitem('queijo'), v = custoFicha('queijo'); if (v == null || !qj) pend.push('Queijo'); else c += p.cheese_free_grams * (fator('g', qj) || 0.001) * v; }
  return { total: c, pend: [...new Set(pend)] };
}
function varFicha() {
  const p = prod(fichaEd.pid), adic = prod('adicional-queijo');
  let ad = 0; if (adic) for (const r of ficha('adicional-queijo', null)) { const v = custoFicha(r.item_id); if (v != null) ad += Number(r.qty) * v; }
  const ped = custoPedido('Entrega'), pedR = custoPedido('Retirada na loja');
  const nota = (ped.itens.length || pedR.itens.length) ? `<p class="sim">Por pedido (fora desta ficha, contam uma vez em cada pedido): entrega ${f.brl(ped.emb)}, retirada ${f.brl(pedR.emb)}.</p>` : '';
  if (!p.flavor_ok) { const c = custoEd(null, false); return `<div class="var"><div>Custo direto por unidade<b>${f.brl(c.total)}</b>${c.pend.length ? 'custo parcial' : 'margem ' + f.pct((p.price - c.total) / p.price)}</div></div>` + nota; }
  const sab = (E().flavors || []);
  const cel = c => `<td class="r">${f.brl(c.total)}${c.pend.length ? '<br><small class="sim">+ pendente</small>' : ''}</td>`;
  return `<div class="scroll" style="margin-top:12px" tabindex="0" role="region" aria-label="Custo por sabor"><table class="tab"><thead><tr><th>Sabor</th><th class="r">Sem queijo</th><th class="r">Com queijo incluso</th><th class="r">Com queijo + adicional 100 g</th></tr></thead><tbody>${sab.map(s => { const a = custoEd(s.id, false), b = custoEd(s.id, true); return `<tr><td>${f.esc(s.name.replace(/\s*\(.*\)$/, ''))}</td>${cel(a)}${cel(b)}${cel({ total: b.total + ad, pend: b.pend })}</tr>`; }).join('')}</tbody></table></div>
    <p class="sim" style="margin:4px 0 0">Preço igual em todos os sabores; com o adicional a venda passa a ${f.brl(Number(p.price) + (adic ? Number(adic.price) : 0))}.</p>` + nota;
}
function precoFicha() {
  const p = prod(fichaEd.pid), linhas = p.flavor_ok && p.cheese_free_grams ? [[false, 'Sem queijo'], [true, 'Com queijo']] : [[false, nomeP(p)]];
  const sab = p.flavor_ok ? (E().flavors || []).map(s => s.id) : [null], porSabor = E().recipes.some(x => x.product_id === p.id && x.flavor && x.flavor !== '*') || fichaEd.linhas.some(l => l.flv !== '*');
  return linhas.map(([cq, rot]) => {
    let pior = null, ps = null; for (const s of sab) { const c = custoEd(s, cq); if (!pior || c.total > pior.total) { pior = c; ps = s; } }
    const mt0 = meta(p, cq), ed = fichaEd.mg[mt0.ref] || {}, mt = { ...mt0, desejada: ed.d !== undefined ? ed.d : mt0.desejada, minima: ed.m !== undefined ? ed.m : mt0.minima };
    const r = rentab(p.price, pior, mt), sug = pior.pend.length || mt.desejada == null || mt.desejada >= 100 ? null : pior.total / (1 - mt.desejada / 100);
    const gtx = k => mt0.gr && mt0.gr[k] != null ? `grupo ${mt0.gNome}: ${pctF(mt0.gr[k])}` : mt0.gNome ? `grupo ${mt0.gNome}: sem valor` : 'sem grupo';
    const vale = k => { const v = ed[k === 'desired' ? 'd' : 'm']; if (v !== undefined) return v == null ? '' : String(v).replace('.', ','); const pr = alvo('produto', mt0.ref); return pr && pr[k] != null ? f.dec(pr[k], 2).replace('.', ',') : ''; };
    const nomeS = ps && porSabor ? (E().flavors.find(x => x.id === ps) || {}).name : null;
    return `<div class="preC"><div class="preH"><b>${f.esc(rot)}</b>${nomeS ? `<small>custo do sabor mais caro: ${f.esc(nomeS.replace(/\s*\(.*\)$/, ''))}</small>` : ''}<span class="st ${r.cls}">${r.parcial ? 'Custo parcial' : r.rot}</span></div>
      <dl class="preN"><div><dt>Preço atual</dt><dd>${f.brl(p.price)}</dd></div><div><dt>Custo direto</dt><dd>${f.brl(pior.total)}${pior.pend.length ? ' <small>parcial</small>' : ''}</dd></div><div><dt>Lucro bruto</dt><dd>${r.parcial ? '—' : f.brl(r.lucro)}</dd></div><div><dt>Margem atual</dt><dd>${r.parcial ? 'pendente' : pctF(r.mg)}</dd></div></dl>
      <div class="preI"><label>Margem desejada (%)<input type="text" inputmode="decimal" data-pm="${mt0.ref}" data-k="d" value="${vale('desired')}" placeholder="${mt0.gr && mt0.gr.desired != null ? f.dec(mt0.gr.desired, 2).replace('.', ',') : '—'}"><small>${gtx('desired')}</small></label>
        <label>Margem mínima (%)<input type="text" inputmode="decimal" data-pm="${mt0.ref}" data-k="m" value="${vale('minimum')}" placeholder="${mt0.gr && mt0.gr.minimum != null ? f.dec(mt0.gr.minimum, 2).replace('.', ',') : '—'}"><small>${gtx('minimum')}</small></label>
        <div class="preS"><span>Preço sugerido</span><b>${sug == null ? '—' : f.brl(sug)}</b>${sug == null ? '' : sug < p.price - 0.005 ? '<small>o preço atual já passa da meta</small>' : sug > p.price + 0.005 ? '<small>acima do preço atual</small>' : '<small>igual ao preço atual</small>'}</div>
        ${sug != null && Math.abs(sug - p.price) >= 0.01 ? `<button class="btn sm" data-a="aplica" data-v="${Math.round(sug * 100) / 100}">Aplicar preço sugerido</button>` : '<span></span>'}</div></div>`;
  }).join('') + `${linhas.some(([cq]) => custoEd(null, cq).pend.length) || fichaEd.linhas.some(l => custoFicha(l.id) == null) ? '<p class="sim parc">Custo parcial — margem pendente de validação. Informe o custo médio dos materiais pendentes.</p>' : ''}
    <p class="sim">Lucro bruto = preço − custo direto. Margem = lucro bruto ÷ preço. Preço sugerido = custo direto ÷ (1 − margem desejada ÷ 100). Campos vazios seguem o grupo. Aplicar o preço sugerido muda o preço da loja e só acontece depois da sua confirmação.</p>`;
}
async function salvarFicha(b) {
  const pid = b.dataset.p, p = prod(pid), out = [];
  for (const l of fichaEd.linhas) { const it = sitem(l.id), fa = fator(l.u, it), q = Number(l.q); if (!Number.isFinite(q) || q < 0 || fa == null) return toast('Confira as quantidades e unidades da ficha.'); if (q > 0) out.push({ item_id: l.id, flavor: l.flv, qty: String(Math.round(q * fa * 1e6) / 1e6), unit_used: l.u }); }
  for (const [k, v] of Object.entries(fichaEd.custos)) if (v != null && (!Number.isFinite(v) || v < 0)) return toast('Confira os custos médios.');
  for (const [ref, x] of Object.entries(fichaEd.mg)) { const d = x.d !== undefined ? x.d : null, m = x.m !== undefined ? x.m : null; if ((d != null && !(d >= 0 && d < 100)) || (m != null && !(m >= 0 && m < 100))) return toast('Use margens entre 0% e 99%.'); }
  b.disabled = true;
  try {
    if (fichaEd.linhas.length || ficha(pid).length) await rpc('admin_recipe_save', { p_product: pid, p_lines: out });
    for (const [k, v] of Object.entries(fichaEd.custos)) { const it = sitem(k); if (it && (it.avg_cost == null ? v != null : v == null || Math.abs(Number(it.avg_cost) - v) >= 0.00005)) await rpc('admin_stock_item_save', { p_id: k, p_changes: { avg_cost: v } }); }
    for (const [ref, x] of Object.entries(fichaEd.mg)) { const pr = alvo('produto', ref) || {}; const d = x.d !== undefined ? x.d : (pr.desired ?? null), m = x.m !== undefined ? x.m : (pr.minimum ?? null); await rpc('admin_price_target_save', { p_scope: 'produto', p_ref: ref, p_desired: d, p_minimum: m }); }
    toast('Ficha técnica e margens salvas; custos e indicadores recalculados'); fechar(); await carregarGestao();
  } catch (e) { if (e instanceof ErroSenha) return sairPorSenha(e.message); toast(e.message); b.disabled = false; }
}
async function aplicarPreco(b) {
  const p = prod(fichaEd.pid), v = Number(b.dataset.v);
  if (!b.dataset.ok) { b.dataset.ok = 1; b.classList.add('pri'); b.textContent = `Confirmar: preço na loja de ${f.brl(p.price)} para ${f.brl(v)}`; return; }
  b.disabled = true;
  try { await rpc('admin_update_product', { p_id: p.id, p_changes: { price: v } }); toast(`Preço de ${nomeP(p)} na loja: ${f.brl(v)}`); await carregarGestao(); fichaTec(p.id, true); }
  catch (e) { if (e instanceof ErroSenha) return sairPorSenha(e.message); toast(e.message); b.disabled = false; }
}

/* ---------- compras e entradas ---------- */
let cLin = [{ id: '', q: '', v: '', u: '' }];
const hojeISO = () => { const d = D.agora; return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const brl4 = v => v == null ? '—' : Math.abs(v) < 1 && v !== 0 ? 'R$ ' + (Math.round(v * 10000) / 10000).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : f.brl(v);
function compras() {
  const ini = new Date(D.agora.getFullYear(), D.agora.getMonth(), 1), cm = E().purchases.filter(c => new Date(c.purchased_on + 'T12:00:00') >= ini);
  const tot = cm.reduce((a, c) => a + Number(c.total), 0), valorEst = ITENS().reduce((a, i) => a + Math.max(Number(i.est) || 0, 0) * (i.custo || 0), 0);
  $('coA').innerHTML = `${cm.length} ${cm.length === 1 ? 'compra registrada' : 'compras registradas'} em ${nomeMes()}, ${f.brl0(tot)} pagos` + `<small>Valor parado em estoque, pelo custo médio: ${f.brl0(valorEst)}. Cada compra atualiza a quantidade e o custo médio do item.</small>`;
  if (!$('cD').value) $('cD').value = hojeISO();
  const L = ITENS(), grupos = [...new Set(L.map(i => i.tipo))];
  const opt = sel => '<option value="">Escolha o item</option>' + grupos.map(g => `<optgroup label="${f.esc(g)}">${L.filter(i => i.tipo === g).map(i => `<option value="${i.k}" ${i.k === sel ? 'selected' : ''}>${f.esc(i.nome)} (${UN[i.un]})</option>`).join('')}</optgroup>`).join('');
  $('cLinhas').innerHTML = cLin.map((l, k) => {
    const it = l.id && itemK(l.id), us = it ? (it.prod ? ['un'] : unidadesDe(it.x)) : [], u = it ? (us.includes(l.u) ? l.u : (it.x && it.x.pack_unit) || it.un) : '';
    if (it) l.u = u;
    const fa = it ? (it.prod ? 1 : fator(u, it.x)) : null, q = num(l.q), v = num(l.v), qb = q > 0 && fa ? q * fa : null;
    const cu = qb && v != null && v >= 0 ? v / qb : null, base = it ? Math.max(Number(it.est) || 0, 0) : 0, nm = it && cu != null ? (it.custo == null || !base ? cu : (base * it.custo + v) / (base + qb)) : null;
    const conv = it && u !== it.un && fa ? ` · 1 ${UN[u]} = ${f.n(fa)} ${UN[it.un]}` : '';
    return `<div class="linhaC lc4"><label>Item<select id="cI${k}" data-k="${k}" data-c="id">${opt(l.id)}</select></label><label>Quantidade<input id="cQ${k}" type="text" inputmode="decimal" data-k="${k}" data-c="q" value="${f.esc(l.q)}"></label><label>Unidade<select id="cU${k}" data-k="${k}" data-c="u" ${it ? '' : 'disabled'}>${(us.length ? us : ['un']).map(x => `<option value="${x}" ${x === u ? 'selected' : ''}>${UNL[x]}</option>`).join('')}</select></label><label>Valor pago (R$)<input id="cV${k}" type="text" inputmode="decimal" data-k="${k}" data-c="v" value="${f.esc(l.v)}"></label><button type="button" class="rm" data-rm="${k}" aria-label="Remover item" ${cLin.length < 2 ? 'disabled' : ''}>✕</button>
      <span class="cu">${it ? `Em estoque: ${it.est == null ? 'não controlado' : f.n(it.est) + ' ' + UN[it.un]} · custo médio atual ${it.custo == null ? 'pendente' : brl4(it.custo) + ' por ' + UN[it.un]}${conv}` : 'Escolha o item, a quantidade, a unidade e o valor total pago.'}${cu != null ? ` · nesta compra <b>${brl4(cu)}</b> por ${UN[it.un]} · novo custo médio <b>${brl4(nm)}</b>` : ''}</span></div>`; }).join('');
  $('cTot').textContent = f.brl(cLin.reduce((a, l) => a + (num(l.v) || 0), 0));
  $('cEst').innerHTML = L.map(linhaEst).join('');
  const nome = l => l.item_id ? (sitem(l.item_id) || {}).name || l.item_id : prod(l.product_id) ? nomeP(prod(l.product_id)) : l.product_id;
  const un = l => l.item_id ? UN[(sitem(l.item_id) || {}).unit] || '' : 'un.';
  const linhas = E().purchases.flatMap(c => (c.lines || []).map(l => ({ c, l })));
  $('cHist').innerHTML = `<thead><tr><th>Data</th><th>Fornecedor</th><th>Item</th><th class="r">Quantidade</th><th class="r">Valor pago</th><th class="r">Custo unitário</th></tr></thead><tbody>` + (linhas.length ? linhas.map(({ c, l }) => `<tr><td>${new Date(c.purchased_on + 'T12:00:00').toLocaleDateString('pt-BR')}</td><td>${f.esc(c.supplier || '—')}</td><td>${f.esc(nome(l))}</td><td class="r">${l.unit_used && l.qty_entered != null && UN[l.unit_used] !== un(l) ? `${f.n(l.qty_entered)} ${UN[l.unit_used]} <span class="sim">(${f.n(l.qty)} ${un(l)})</span>` : `${f.n(l.qty)} ${un(l)}`}</td><td class="r">${f.brl(l.paid)}</td><td class="r">${brl4(Number(l.paid) / Number(l.qty))} <span class="sim">/${un(l)}</span></td></tr>`).join('') : '<tr><td colspan="6"><p class="vazio">Nenhuma compra registrada ainda. Use o formulário acima.</p></td></tr>') + '</tbody>';
}
async function salvarCompra() {
  const forn = $('cF').value.trim(), d = $('cD').value, ok = [];
  for (const [k, l] of cLin.entries()) {
    const q = num(l.q), v = num(l.v), it = l.id && itemK(l.id);
    if (!it) return ($('cErr').textContent = `Escolha o item da linha ${k + 1}.`);
    if (!(q > 0)) return ($('cErr').textContent = `Informe a quantidade da linha ${k + 1}.`);
    if (v == null || !(v >= 0)) return ($('cErr').textContent = `Informe o valor pago na linha ${k + 1}.`);
    if (it.prod && !Number.isInteger(q)) return ($('cErr').textContent = `Bebidas e doces entram em unidades inteiras (linha ${k + 1}).`);
    ok.push(it.prod ? { product_id: it.id, qty: q, paid: v } : { item_id: it.id, qty: q, paid: v, unit: l.u || it.un });
  }
  if (!forn) return ($('cErr').textContent = 'Informe o fornecedor.');
  if (!d) return ($('cErr').textContent = 'Informe a data da compra.');
  $('cErr').textContent = ''; const bt = $('cForm').querySelector('button[type=submit]'); bt.disabled = true;
  try { await rpc('admin_purchase_add', { p_data: { supplier: forn, date: d, lines: ok } }); toast(`Compra salva: ${ok.length} ${ok.length > 1 ? 'itens' : 'item'} no estoque, custo médio e margens atualizados`); cLin = [{ id: '', q: '', v: '', u: '' }]; $('cF').value = ''; await carregarGestao(); }
  catch (e) { if (e instanceof ErroSenha) return sairPorSenha(e.message); $('cErr').textContent = e.message; }
  bt.disabled = false;
}
async function salvarEstoque(t) {
  const k = t.dataset.est || t.dataset.cm || t.dataset.min, it = itemK(k); if (!it) return;
  const v = num(t.value), campo = t.dataset.est ? 'est' : t.dataset.cm ? 'custo' : 'min';
  const volta = () => { const o = it[campo]; t.value = o == null ? '' : f.dec(o, campo === 'custo' ? 4 : 3).replace('.', ','); };
  if (t.value.trim() === '' && (campo === 'est' && !it.prod)) return volta();
  if (v != null && (!Number.isFinite(v) || v < 0)) { toast('Use um número igual ou maior que zero.'); return volta(); }
  if (campo === 'est' && it.prod && v != null && !Number.isInteger(v)) { toast('Bebidas e doces são contados em unidades inteiras.'); return volta(); }
  try {
    if (it.prod) await rpc('admin_update_product', { p_id: it.id, p_changes: campo === 'est' ? { stock: v } : { cost: v } });
    else await rpc('admin_stock_item_save', { p_id: it.id, p_changes: campo === 'est' ? { qty: v } : campo === 'custo' ? { avg_cost: v } : { min_qty: v } });
    toast(campo === 'est' ? `Estoque de ${it.nome} ajustado para ${v == null ? 'não controlado' : f.n(v) + ' ' + UN[it.un]}` : campo === 'custo' ? `Custo médio de ${it.nome}: ${v == null ? 'pendente' : brl4(v) + ' por ' + UN[it.un]}` : `Mínimo de ${it.nome}: ${v == null ? 'sem alerta' : f.n(v) + ' ' + UN[it.un]}`);
    const sel = `[data-${t.dataset.est ? 'est' : t.dataset.cm ? 'cm' : 'min'}="${k}"]`;
    await carregarGestao(); const n = document.querySelector('.tela.on ' + sel); n && n.focus();
  } catch (e) { if (e instanceof ErroSenha) return sairPorSenha(e.message); toast(e.message); volta(); }
}

/* ---------- relatórios ---------- */
function relatorios() {
  qa('#rlP button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === S.rl));
  const R = resumo(S.rl), ks = ['delivery', 'store'];
  $('rlA').innerHTML = `Ticket médio de ${f.brl(R.por.delivery.ticket)} no Delivery e ${f.brl(R.por.store.ticket)} na Store ${PER()[S.rl]}<small>Indicadores por divisão, com os pedidos reais. Delivery = entrega; Store = retirada na loja.</small>`;
  const linhas = [['Receita líquida', k => f.brl0(R.por[k].liquida), f.brl0(R.t.liquida)], ['Pedidos pagos', k => R.por[k].qtd, R.t.qtd], ['Ticket médio', k => f.brl(R.por[k].ticket), f.brl(R.t.ticket)], ['Margem bruta', k => f.pct(R.por[k].liquida ? R.por[k].margem / R.por[k].liquida : 0), f.pct(R.t.taxa)], ['Cancelamentos', k => R.por[k].canc ? f.brl0(R.por[k].canc) : '—', R.t.canc ? f.brl0(R.t.canc) : '—'], ['Parte da receita', k => f.pct(R.t.liquida ? R.por[k].liquida / R.t.liquida : 0), '100%']];
  $('rlT').innerHTML = `<thead><tr><th>Indicador</th>${ks.map(k => `<th class="r"><i class="mk ${k}"></i>${DIV[k].curto}</th>`).join('')}<th class="r">Total</th></tr></thead><tbody>` + linhas.map(([n, fn, t]) => `<tr><td>${n}</td>${ks.map(k => `<td class="r">${fn(k)}</td>`).join('')}<td class="r"><b>${t}</b></td></tr>`).join('') + '</tbody>';
  // semanas: blocos de 7 dias a partir do início do período
  const sem = []; for (let a = R.j.ini; a < R.j.fim; a = addD(a, 7)) { const b = addD(a, 7) < R.j.fim ? addD(a, 7) : R.j.fim; sem.push({ a, b, s: `${a.getDate()}–${addD(b, -1).getDate()}/${b.getMonth() + 1}` }); }
  const sm = sem.map(w => { const r = {}; ks.forEach(k => r[k] = agrega(D.vendas.filter(o => divDe(o) === k && new Date(o.created_at) >= w.a && new Date(o.created_at) < w.b)).liquida); return r; });
  const mx = Math.max(...sm.flatMap(r => ks.map(k => r[k])), 1);
  $('gb').style.gridTemplateColumns = $('gbX').style.gridTemplateColumns = `repeat(${sem.length},minmax(0,1fr))`;
  $('gb').innerHTML = sm.map((r, j) => `<div title="${sem[j].s}">${ks.map(k => `<i style="height:${r[k] / mx * 100}%;background:${COR[k]}" title="${DIV[k].curto}: ${f.brl0(r[k])}"></i>`).join('')}</div>`).join('');
  $('gbX').innerHTML = sem.map((w, j) => `<span>${w.s}<br><b style="color:var(--ink);font-weight:500">${f.brl0(ks.reduce((a, k) => a + sm[j][k], 0))}</b></span>`).join('');
  const pagos = D.vendas.filter(o => PAGO.includes(o.status) && new Date(o.created_at) >= R.j.ini && new Date(o.created_at) < R.j.fim);
  const hs = [14, 15, 16, 17, 18, 19, 20, 21, 22], cnt = hs.map(h => pagos.filter(o => { const x = new Date(o.created_at).getHours(); return h === 14 ? x <= 14 : h === 22 ? x >= 22 : x === h; }).length);
  const tot = pagos.length || 1, pm = Math.max(...cnt, 1);
  $('pc').innerHTML = hs.map((h, j) => `<div><span>${Math.round(cnt[j] / tot * 100)}%</span><i class="${cnt[j] === pm && cnt[j] ? 'pk' : ''}" style="height:${cnt[j] / pm * 80}%"></i></div>`).join('');
  $('pcX').innerHTML = hs.map(h => `<span>${h}h</span>`).join('');
  const un = {}; for (const o of pagos) for (const l of o.items || []) { const k = l.product_id || l.name; un[k] = (un[k] || 0) + (Number(l.quantity) || 0); }
  const tp = Object.entries(un).sort((a, b) => b[1] - a[1]).slice(0, 6), tm = tp.length ? tp[0][1] : 1;
  $('top').innerHTML = tp.length ? tp.map(([k, q]) => `<div class="hb"><span>${f.esc(prod(k) ? nomeP(prod(k)) : k)}</span><i style="width:${q / tm * 100}%"></i><b>${q}</b></div>`).join('') : '<p class="vazio">Nenhuma venda no período.</p>';
  const mp = {}; pagos.forEach(o => mp[o.payment] = (mp[o.payment] || 0) + 1);
  $('conv').innerHTML = Object.keys(mp).length ? Object.entries(mp).map(([m, q]) => `<li><span>${f.esc(m)}<small>${q} ${q === 1 ? 'pedido' : 'pedidos'}</small></span><span>${f.pct(q / tot)}</span></li>`).join('') : '<li><span>Nenhum pedido pago no período.</span></li>';
}

/* ---------- gaveta ---------- */
let foco = null;
function abrir(html) { $('gav').classList.remove('larga'); const ab = $('gav').classList.contains('on'); if (!ab) foco = document.activeElement; $('gavC').innerHTML = html; $('gav').inert = false; $('gav').classList.add('on'); $('veu').classList.add('on'); $('gav').setAttribute('aria-hidden', 'false'); if (!ab) { const x = $('gav').querySelector('.x'); x && x.focus(); } }
function fechar() { if (!$('gav').classList.contains('on')) return; $('gav').inert = true; $('gav').classList.remove('on'); $('veu').classList.remove('on'); $('gav').setAttribute('aria-hidden', 'true'); fichaEd = null; foco && foco.focus && foco.focus(); }
$('veu').onclick = fechar; addEventListener('keydown', e => { if (e.key === 'Escape') { fechar(); $('pop').classList.remove('on'); } });
$('gav').addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'SELECT') return; const a = b.dataset.a;
  if (a === 'fechar') return fechar();
  if (a === 'fsalva') return salvarFicha(b);
  if (a === 'ftira') { fichaEd.linhas.splice(+b.dataset.k, 1); return fichaTec(fichaEd.pid, true); }
  if (a === 'aplica') return aplicarPreco(b);
  if (a === 'catdel') return excluirAlgo(b, 'admin_stock_category_delete', { p_id: b.dataset.c }, 'Categoria excluída');
  if (a === 'matdel') return excluirAlgo(b, 'admin_stock_item_delete', { p_id: b.dataset.c }, 'Material excluído');
  acaoPedido(b);
});
$('gav').addEventListener('input', e => {
  const i = e.target; if (!fichaEd) return;
  if (i.dataset.fq !== undefined) { const l = fichaEd.linhas[+i.dataset.fq], v = num(i.value); l.q = v == null ? 0 : v; }
  else if (i.dataset.fc) fichaEd.custos[i.dataset.fc] = num(i.value);
  else if (i.dataset.pm) { const v = num(i.value); (fichaEd.mg[i.dataset.pm] ||= {})[i.dataset.k] = v; }
  else return;
  qa('#gav [data-fv]').forEach(td => { const l = fichaEd.linhas[+td.dataset.fv], it = sitem(l.id), cu = custoFicha(l.id), fa = fator(l.u, it); td.textContent = cu == null || fa == null ? '—' : f.brl(l.q * fa * cu); });
  const tq = $('gav').querySelector('[data-fvq]'), p = prod(fichaEd.pid); if (tq) { const cu = custoFicha('queijo'); tq.textContent = cu == null ? '—' : f.brl(p.cheese_free_grams * (fator('g', sitem('queijo')) || 0.001) * cu); }
  $('fVar').innerHTML = varFicha();
  if (!i.dataset.pm) $('fPre').innerHTML = precoFicha(); else { const pos = i.dataset.pm + i.dataset.k; $('fPre').innerHTML = precoFicha(); const n = $('fPre').querySelector(`[data-pm="${i.dataset.pm}"][data-k="${i.dataset.k}"]`); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }
});
$('gav').addEventListener('change', e => {
  const i = e.target;
  if (i.id === 'fAdd' && i.value) { const it = sitem(i.value); fichaEd.linhas.push({ id: it.id, flv: '*', u: unFicha(it), q: 0 }); fichaTec(fichaEd.pid, true); const n = $('gav').querySelector(`[data-fq="${fichaEd.linhas.length - 1}"]`); n && n.focus(); return; }
  if (fichaEd && i.dataset.fu !== undefined) { const l = fichaEd.linhas[+i.dataset.fu], it = sitem(l.id), a = fator(l.u, it), b = fator(i.value, it); if (a && b) l.q = Math.round(l.q * a / b * 1e6) / 1e6; l.u = i.value; return fichaTec(fichaEd.pid, true); }
  if (fichaEd && i.dataset.fl !== undefined) { fichaEd.linhas[+i.dataset.fl].flv = i.value; $('fVar').innerHTML = varFicha(); $('fPre').innerHTML = precoFicha(); return; }
  if (i.dataset.a === 'st') { if (i.value !== D.pedidos.find(x => x.id === i.dataset.c)?.status) mudar(i.dataset.c, i.value, i).then(() => comanda(i.dataset.c)); return; }
  if (i.dataset.k !== undefined && i.dataset.c) { (S.prep[i.dataset.c] ||= {})[i.dataset.k] = i.checked; i.closest('li').classList.toggle('ok', i.checked); }
});

/* ---------- navegação ---------- */
const R = { painel, pedidos, financeiro, fiscal, produtos, compras, relatorios };
document.querySelector('#t-fiscal').addEventListener('click', e => { const b = e.target.closest('button[data-fx]'); if (b) fiscalProduto(b.dataset.fx); });
let atual = 'painel';
function render() { if ($('app').hidden) return; R[atual](); cabecalho(); }
function ir(t) {
  atual = t; qa('.tela').forEach(s => s.classList.toggle('on', s.id === 't-' + t)); qa('.side nav a').forEach(a => a.toggleAttribute('aria-current', a.dataset.t === t));
  $('titulo').textContent = TIT[t]; $('app').classList.remove('aberto'); $('menuBtn').setAttribute('aria-expanded', 'false'); $('pop').classList.remove('on'); fechar(); render(); scrollTo(0, 0);
}
// re-render sem perder o campo em edição
function renderSeguro() { const a = document.activeElement; if (a && a.matches && a.matches('.tela.on input, .tela.on select, .tela.on textarea') && !['checkbox'].includes(a.type)) { cabecalho(); if (atual === 'pedidos' || atual === 'painel') R[atual](); return; } render(); }

function tema(t) {
  const h = document.documentElement;
  if (t === 'auto') delete h.dataset.tema; else h.dataset.tema = t;
  try { t === 'auto' ? localStorage.removeItem('cp-tema') : localStorage.setItem('cp-tema', t); } catch (e) {}
  qa('.tema button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tema === t));
}
tema(document.documentElement.dataset.tema || 'auto');
qa('.tema button').forEach(b => b.onclick = () => { tema(b.dataset.tema); toast('Tema ' + b.textContent.toLowerCase() + ' guardado neste navegador'); });
$('menuBtn').onclick = () => { const o = $('app').classList.toggle('aberto'); $('menuBtn').setAttribute('aria-expanded', o); };
$('side').addEventListener('click', e => { if (e.target === $('side')) $('app').classList.remove('aberto'); });
$('sino').onclick = e => { e.stopPropagation(); const o = $('pop').classList.toggle('on'); $('sino').setAttribute('aria-expanded', o); };
document.addEventListener('click', e => { if (!e.target.closest('#pop')) { $('pop').classList.remove('on'); $('sino').setAttribute('aria-expanded', 'false'); } });
qa('#periodo button').forEach(b => b.onclick = () => { S.periodo = b.dataset.p; qa('#periodo button').forEach(x => x.setAttribute('aria-pressed', x === b)); painel(); });
$('div').onchange = e => { S.div = e.target.value; painel(); };
$('agora').addEventListener('click', e => { const a = e.target.closest('a'); if (a) S.col = +a.dataset.c; });
$('modo').onclick = e => { const b = e.target.closest('button'); if (b) { S.modo = b.dataset.m; pedidos(); } };
$('separa').onchange = e => { S.separa = e.target.checked; pedidos(); };
$('etTabs').onclick = e => { const b = e.target.closest('button'); if (b) { S.col = +b.dataset.c; pedidos(); } };
$('quadro').onclick = e => { const b = e.target.closest('[data-a]'); if (b) acaoPedido(b); };
$('concl').onclick = e => { const b = e.target.closest('[data-a]'); if (b) acaoPedido(b); };
$('novo').onclick = async () => { await carregarPedidos(); toast('Pedidos atualizados'); };
$('pct').onchange = e => { S.pct = e.target.checked; financeiro(); };
$('copiar').onclick = async () => { const t = [...$('dre').rows].map(r => [...r.cells].map(c => (c.childNodes[0]?.textContent || c.textContent).trim()).join(';')).join('\n'); try { await navigator.clipboard.writeText(t); toast('Tabela copiada; cole na planilha do contador'); } catch (e) { toast('Não foi possível copiar neste navegador'); } };
$('cat').onclick = e => { const b = e.target.closest('button'); if (b) { S.cat = b.dataset.c; produtos(); } };
$('prB').oninput = e => { S.busca = e.target.value; produtos(); };
$('prT').onchange = async e => {
  const p = prod(e.target.dataset.p); if (!p) return; const v = e.target.checked; e.target.disabled = true;
  try { await rpc('admin_update_product', { p_id: p.id, p_changes: { available: v } }); toast(`${nomeP(p)}: ${v ? 'de volta ao cardápio' : 'fora do cardápio'}`); await carregarGestao(); }
  catch (x) { if (x instanceof ErroSenha) return sairPorSenha(x.message); toast(x.message); e.target.checked = !v; e.target.disabled = false; }
};
document.querySelector('#t-produtos').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const ds = b.dataset;
  if (ds.fi) return fichaTec(ds.fi);
  if (ds.entra) { cLin = [{ id: ds.entra, q: '', v: '', u: '' }]; location.hash = '#compras'; return; }
  if (ds.mat) return materialEd(ds.mat);
  if (ds.novomat) return materialEd(null, ds.novomat);
  if (ds.cated) return categoriaEd(ds.cated);
  if (b.id === 'novaCat') return categoriaEd(null);
  if (ds.catmv) { b.disabled = true; try { await rpc('admin_stock_category_move', { p_id: ds.catmv, p_dir: +ds.d }); await carregarGestao(); } catch (x) { if (x instanceof ErroSenha) return sairPorSenha(x.message); toast(x.message); } return; }
  if (b.id === 'ppMais') { ppSujo = true; ppEd.push({ id: '', mode: 'todos', q: '1', u: 'un' }); return porPedido(); }
  if (ds.pprm !== undefined) { ppSujo = true; ppEd.splice(+ds.pprm, 1); return porPedido(); }
  if (b.id === 'ppSalva') return salvarPorPedido(b);
});
$('porPed').addEventListener('input', e => { const t = e.target; if (t.dataset.pp === undefined || t.tagName === 'SELECT') return; ppSujo = true; ppEd[+t.dataset.pp][t.dataset.c] = t.value; });
$('porPed').addEventListener('change', e => { const t = e.target; if (t.dataset.pp === undefined || t.tagName !== 'SELECT') return; ppSujo = true; const l = ppEd[+t.dataset.pp]; l[t.dataset.c] = t.value; if (t.dataset.c === 'id') { const it = sitem(t.value); l.u = it ? it.unit : 'un'; } const foco = `[data-pp="${t.dataset.pp}"][data-c="${t.dataset.c}"]`; t.blur(); porPedido(); const n = $('porPed').querySelector(foco); n && n.focus(); });
$('margG').addEventListener('change', e => { if (e.target.dataset.mg) salvarMargemGrupo(e.target); });
document.querySelector('#t-financeiro').addEventListener('submit', e => { if (e.target.id === 'finF') salvarFinanceiro(e); if (e.target.id === 'despF') lancarDespesa(e); });
document.querySelector('#t-financeiro').addEventListener('click', async e => { const b = e.target.closest('button[data-dx]'); if (!b) return; if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Excluir?'; b.classList.add('conf'); return; } try { await rpc('admin_expense_delete', { p_id: +b.dataset.dx }); toast('Despesa excluída'); await carregarGestao(); } catch (x) { if (x instanceof ErroSenha) return sairPorSenha(x.message); toast(x.message); } });
document.querySelector('#t-compras').addEventListener('click', e => { const b = e.target.closest('button[data-entra],button[data-mat]'); if (!b) return; if (b.dataset.mat) return materialEd(b.dataset.mat); cLin = [{ id: b.dataset.entra, q: '', v: '', u: '' }]; compras(); $('cQ0').focus(); });
document.addEventListener('change', e => { const t = e.target; if ((t.dataset.est || t.dataset.cm || t.dataset.min) && t.closest('.le')) salvarEstoque(t); });
$('cLinhas').addEventListener('input', e => { const t = e.target, k = t.dataset.k; if (k === undefined || t.tagName === 'SELECT') return; cLin[k][t.dataset.c] = t.value; const pos = t.id, ss = t.selectionStart; compras(); const n = $(pos); if (n) { n.focus(); try { n.setSelectionRange(ss, ss); } catch (x) {} } });
$('cLinhas').addEventListener('change', e => { const t = e.target; if (t.tagName === 'SELECT') { const l = cLin[t.dataset.k]; l[t.dataset.c] = t.value; if (t.dataset.c === 'id') l.u = ''; const id = t.id; compras(); const n = $(id); n && n.focus(); } });
$('cLinhas').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { cLin.splice(+b.dataset.rm, 1); compras(); } });
$('cMais').onclick = () => { cLin.push({ id: '', q: '', v: '', u: '' }); compras(); $('cI' + (cLin.length - 1)).focus(); };
$('cForm').onsubmit = e => { e.preventDefault(); salvarCompra(); };
$('rlP').onclick = e => { const b = e.target.closest('button'); if (b) { S.rl = b.dataset.p; relatorios(); } };
$('rlC').onclick = async () => { const t = [...$('rlT').rows].map(r => [...r.cells].map(c => c.textContent.trim()).join(';')).join('\n'); try { await navigator.clipboard.writeText(t); toast('Tabela copiada'); } catch (e) { toast('Não foi possível copiar neste navegador'); } };
$('sair').onclick = () => { try { sessionStorage.removeItem('tonico-admin-pass'); } catch (e) {} location.reload(); };

/* ---------- carga e atualização automática ---------- */
function beep() { try { const a = new AudioContext(); [0, .25].forEach(d => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.25, a.currentTime + d); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + d + .2); o.connect(g).connect(a.destination); o.start(a.currentTime + d); o.stop(a.currentTime + d + .22); }); } catch (e) {} }
let timerP, timerG;
function status(ok, msg) { const t = $('atz'); t.textContent = msg; t.classList.toggle('off', !ok); }
async function carregarPedidos() {
  clearTimeout(timerP);
  try {
    const r = await rpc('admin_list_orders', { p_scope: 'todos' });
    D.agora = new Date();
    const lista = (r.orders || []).map(modelo);
    const novos = D.conhecidos ? lista.filter(p => !D.conhecidos.has(p.id) && p.status === 'recebido') : [];
    if (novos.length) { beep(); S.recem = novos[0].id; S.col = 0; toast(`Novo pedido ${novos[0].cod} recebido`); setTimeout(() => { S.recem = null; }, 1500); }
    D.conhecidos = new Set([...(D.conhecidos || []), ...lista.map(p => p.id)]);
    D.pedidos = lista; status(true, 'Atualizado às ' + D.agora.toLocaleTimeString('pt-BR'));
    renderSeguro();
    if ($('gav').classList.contains('on') && !fichaEd) { const id = $('gav').querySelector('[data-c]')?.dataset.c; if (id && D.pedidos.some(p => p.id === id) && !$('gav').contains(document.activeElement)) comanda(id); }
  } catch (e) { if (e instanceof ErroSenha) return sairPorSenha(e.message); status(false, 'Sem conexão · tentando de novo'); }
  timerP = setTimeout(carregarPedidos, 15000);
}
async function carregarGestao() {
  clearTimeout(timerG);
  const [s, v, c] = await Promise.allSettled([rpc('admin_stock'), rpc('admin_sales', { p_days: 62 }), rpc('admin_catalog')]);
  for (const x of [s, v, c]) if (x.status === 'rejected' && x.reason instanceof ErroSenha) return sairPorSenha(x.reason.message);
  if (s.status === 'fulfilled') D.E = s.value; else toast('Estoque: ' + s.reason.message);
  if (v.status === 'fulfilled') D.vendas = v.value.orders || []; else toast('Vendas: ' + v.reason.message);
  if (c.status === 'fulfilled') { D.loja = { open: c.value.open }; D.cat = {}; for (const p of c.value.products || []) D.cat[p.id] = p; D.catOrd = (c.value.categories || []).map(x => x.id); }
  renderSeguro();
  timerG = setTimeout(carregarGestao, 60000);
}
async function entrar() {
  $('login').hidden = true; $('app').hidden = false; status(true, 'Conectando…');
  C_rotas(); await carregarPedidos(); if (senha) { carregarGestao(); carregarFiscal(); }
}
let rotasOk = false;
function C_rotas() { if (rotasOk) return; rotasOk = true; const vai = () => { const h = location.hash.slice(1); ir(R[h] ? h : 'painel'); }; addEventListener('hashchange', vai); vai(); }
$('login').onsubmit = async e => {
  e.preventDefault(); senha = e.target.elements.password.value; $('loginErr').textContent = 'Entrando…';
  try { await rpc('admin_list_orders', { p_scope: 'ativos' }); try { sessionStorage.setItem('tonico-admin-pass', senha); } catch (x) {} $('loginErr').textContent = ''; e.target.reset(); entrar(); }
  catch (x) { senha = ''; $('loginErr').textContent = x.message; }
};
setInterval(() => { D.agora = new Date(); if (!$('app').hidden) cabecalho(); }, 30000);
qa('#periodo button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === 'mes'));
if (senha) entrar(); else $('login').hidden = false;
})();
