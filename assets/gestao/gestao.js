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
  if (!p) { r.pend.push('produto sem cadastro'); return r; }
  const fi = ficha(pid, flv);
  if (ficha(pid).length) {
    for (const l of fi) { const it = sitem(l.item_id); if (!it) continue; if (!(Number(l.qty) > 0)) { r.pend.push(it.name + ' sem quantidade'); continue; } if (it.avg_cost == null) { r.pend.push(it.name); continue; } r[grupoCusto(it)] += Number(l.qty) * Number(it.avg_cost); }
    if (p.flavor_ok && !ficha(pid).some(l => sitem(l.item_id)?.kind === 'insumo')) r.pend.push('ficha sem ingredientes');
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
  a.push(...alertasFin());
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
   ${p.pago ? `<button class="btn sm lin" data-a="rentPed" data-c="${f.esc(p.cod)}" style="margin-top:12px">Ver rentabilidade do pedido</button>` : ''}<div class="ac">${botaoAvancar(p, 'pri')}<a class="btn lin" href="${msgCliente(p, p.status)}" target="_blank" rel="noopener">Avisar cliente: ${rotulo(p)}</a>${fim(p) ? '' : `<button class="btn" data-a="cx" data-c="${p.id}">Cancelar pedido</button>`}</div>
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
/* ---------- financeiro: cálculos puros (testados à parte) ---------- */
const CALC = {
  r2: v => Math.round((Number(v) + Number.EPSILON) * 100) / 100,
  div: (a, b) => (b && Number.isFinite(a / b)) ? a / b : null, // nunca divide por zero
  // preço sugerido pela margem bruta desejada (margem, não markup)
  sugerido(custo, margem) { if (custo == null || margem == null || !(margem >= 0) || margem >= 100) return null; return custo / (1 - margem / 100); },
  // demonstrativo de uma venda: preço, custo direto, taxa (% e R$ fixo), outras variáveis (%), rateio (R$)
  demo({ preco, custo, taxaPct = 0, taxaFixa = 0, outrasPct = 0, rateio = 0, parcial = false }) {
    preco = Number(preco) || 0; custo = Number(custo) || 0;
    const taxa = preco * (taxaPct || 0) / 100 + (taxaFixa || 0), outras = preco * (outrasPct || 0) / 100, variaveis = taxa + outras;
    const lucroBruto = preco - custo, mc = lucroBruto - variaveis, liquido = mc - (rateio || 0);
    const p = v => CALC.div(v, preco);
    const desp = variaveis + (rateio || 0), gasto = custo + desp;
    const barra = liquido >= 0 && preco > 0
      ? { prejuizo: false, prod: custo / preco, desp: desp / preco, lucro: liquido / preco }
      : { prejuizo: true, prod: gasto ? custo / gasto : 0, desp: gasto ? desp / gasto : 0, lucro: 0, falta: -liquido };
    return { preco, custo, lucroBruto, mb: p(lucroBruto), taxa, outras, variaveis, mc, mcPct: p(mc), rateio: rateio || 0, liquido, ml: p(liquido), barra, parcial };
  },
  // índice de margem de contribuição, ponto de equilíbrio e faturamento para a meta
  imc: (mc, receita) => CALC.div(mc, receita),
  pe: (fixas, imc) => imc > 0 ? fixas / imc : null,
  fatMeta: (fixas, lucro, imc) => imc > 0 ? (fixas + (lucro || 0)) / imc : null,
  // simulador: tudo é estimativa
  simular({ fat = 0, pedidos = 0, custoPct = 0, varPct = 0, fixas = 0, metaLucro = 0 }) {
    const custos = fat * custoPct / 100, variaveis = fat * varPct / 100, mc = fat - custos - variaveis, imc = CALC.div(mc, fat);
    const liquido = mc - fixas, ticket = CALC.div(fat, pedidos);
    const pe = CALC.pe(fixas, imc), meta = CALC.fatMeta(fixas, metaLucro, imc);
    return { custos, variaveis, despesas: variaveis + fixas, mc, imc, liquido, ml: CALC.div(liquido, fat), ticket, rateioPedido: CALC.div(fixas, pedidos), pe, fatMeta: meta, pedidosMeta: meta != null && ticket ? Math.ceil(meta / ticket) : null };
  },
  // rateio manual: a soma nunca passa de 100%
  rateioOk: pct => { const s = Object.values(pct || {}).reduce((a, v) => a + (Number(v) || 0), 0); return { soma: s, ok: s <= 100.0001 && Object.values(pct || {}).every(v => (Number(v) || 0) >= 0) }; },
  // situação de uma conta
  situacao(e, hoje) {
    if (e.cancelada) return 'cancelada';
    const pago = (e.pagamentos || []).reduce((a, x) => a + Number(x.valor || 0), 0), prev = Number(e.prev) || 0;
    if (prev > 0 && pago >= prev - 0.005) return 'paga';
    if (pago > 0) return 'parcial';
    if (e.venc && e.venc < hoje) return 'vencida';
    if (e.virtual) return 'prevista';
    return 'pendente';
  },
  pago: e => (e.pagamentos || []).reduce((a, x) => a + Number(x.valor || 0), 0),
  // meses entre as recorrências
  passo: e => ({ mensal: 1, trimestral: 3, semestral: 6, anual: 12 })[e.rec] || (e.rec === 'personalizada' ? Math.max(1, Number(e.recN) || 1) : 0),
  // parte de um valor mensal que cai no período [ini, fim) (datas ISO); proporcional aos dias
  proporcao(comp, ini, fim) {
    const [y, m] = comp.split('-').map(Number), a = new Date(y, m - 1, 1), b = new Date(y, m, 1);
    const i = new Date(Math.max(a, CALC.d(ini))), f = new Date(Math.min(b, CALC.d(fim)));
    if (f <= i) return 0; return Math.round((f - i) / 864e5) / Math.round((b - a) / 864e5);
  },
  d: s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d || 1); },
  iso: d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
  addM(comp, n) { const [y, m] = comp.split('-').map(Number), d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
};

/* ---------- financeiro integrado ----------
   Nesta prévia, despesas, categorias, taxas, tributos, metas e caixa ficam na memória da página (dados simulados).
   Vendas, custos e compras vêm do banco (de teste). Etapa 2: as mesmas estruturas passam para tabelas protegidas no Supabase. */
const PREVIA_FIN = false;
const hojeS = () => CALC.iso(D.agora);
const compDe = d => d.slice(0, 7);
const fmtD = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '—';
const fmtM = c => { const [y, m] = c.split('-'); return MESES[+m - 1].replace(/^./, x => x.toUpperCase()) + ' ' + y; };
const brlS = v => v == null ? '—' : Math.abs(v) < 0.005 ? f.brl(0) : v < 0 ? '−' + f.brl(-v) : f.brl(v);
const pc1 = v => v == null || !Number.isFinite(v) ? '—' : (v <= -0.0005 ? '−' : '') + Math.abs(v * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
const QUEM = 'Painel (senha única)';
const DIVS = { delivery: 'Clube Pipoca Delivery', store: 'Clube Pipoca Store', eventos: 'Tonico Pipoqueiro — Eventos' };
const FORMAS = { pix: 'Pix', debito: 'Cartão de débito', credito: 'Cartão de crédito', dinheiro: 'Dinheiro', boleto: 'Boleto', transferencia: 'Transferência', outro: 'Outra' };
const formaDe = s => /pix/i.test(s || '') ? 'pix' : /d[ée]bito/i.test(s || '') ? 'debito' : /cr[ée]dito/i.test(s || '') ? 'credito' : /dinheiro/i.test(s || '') ? 'dinheiro' : 'outro';
const NAT = { resultado: 'Afeta o resultado', retirada: 'Retirada do proprietário', imobilizado: 'Compra de equipamento (imobilizado)', caixa: 'Só movimentação de caixa' };
const TIPO = { fixa: 'Fixa e operacional', variavel: 'Variável de venda', tributo: 'Tributo', deducao: 'Dedução da receita', financeira: 'Resultado financeiro' };
const REC = { eventual: 'Eventual', mensal: 'Mensal', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual', personalizada: 'Personalizada' };
const SIT = { prevista: ['neutro', 'Prevista'], pendente: ['pendente', 'Pendente'], parcial: ['pendente', 'Parcialmente paga'], paga: ['ok', 'Paga'], vencida: ['alerta', 'Vencida'], cancelada: ['neutro', 'Cancelada'] };
const ICS = { ok: '<path d="M5 12l5 5L20 7"/>', pendente: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', alerta: '<path d="M12 9v4M12 17h.01M10.3 3.9 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>', neutro: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>' };
const ic = (k, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICS[k]}</svg>`;
const chipS = s => { const [c, t] = SIT[s]; return `<span class="fs ${c}">${ic(c, 14)}${t}</span>`; };

// ----- estado (prévia: simulado) -----
const FN = (() => {
  const g = (id, nome, tipo, subs) => [{ id, nome, tipo, pai: null, ativo: true }, ...subs.map(([sid, sn, st]) => ({ id: sid, nome: sn, tipo: st || null, pai: id, ativo: true }))];
  const cats = [
    ...g('estrutura', 'Estrutura e funcionamento', 'fixa', [['aluguel', 'Aluguel'], ['energia', 'Energia elétrica'], ['agua', 'Água'], ['gas', 'Gás'], ['internet', 'Internet'], ['telefone', 'Telefone'], ['iptu', 'IPTU'], ['condominio', 'Condomínio'], ['seguros', 'Seguros']]),
    ...g('rh', 'Recursos humanos', 'fixa', [['salarios', 'Salários'], ['encargos', 'Encargos trabalhistas'], ['fgts', 'FGTS'], ['inss', 'INSS patronal'], ['ferias', 'Provisão de férias'], ['decimo', 'Provisão de 13º salário'], ['beneficios', 'Benefícios'], ['prolabore', 'Remuneração do proprietário'], ['terceiros', 'Serviços de terceiros']]),
    ...g('adm', 'Administração', 'fixa', [['contabilidade', 'Contabilidade'], ['das-mei', 'DAS-MEI', 'tributo'], ['bancarios', 'Serviços bancários'], ['escritorio', 'Material de escritório'], ['licencas', 'Licenças e autorizações'], ['adm-outras', 'Despesas administrativas']]),
    ...g('tec', 'Tecnologia', 'fixa', [['dominio', 'Domínio do site'], ['hospedagem', 'Hospedagem'], ['sistemas', 'Sistemas de gestão'], ['assinaturas', 'Assinaturas de ferramentas'], ['certificado', 'Certificado digital'], ['tec-servicos', 'Serviços tecnológicos']]),
    ...g('mkt', 'Marketing', 'fixa', [['publicidade', 'Publicidade'], ['trafego', 'Tráfego pago'], ['conteudo', 'Produção de conteúdo'], ['graficos', 'Materiais gráficos'], ['campanhas', 'Campanhas promocionais']]),
    ...g('conserv', 'Conservação e manutenção', 'fixa', [['limpeza', 'Materiais de limpeza'], ['higiene', 'Higiene e conservação'], ['manut-equip', 'Manutenção dos equipamentos'], ['manut-inst', 'Manutenção das instalações'], ['depreciacao', 'Depreciação dos equipamentos']]),
    ...g('vendas', 'Despesas variáveis de venda', 'variavel', [['antecipacao', 'Taxas de antecipação'], ['entrega-custo', 'Custo efetivo de entrega'], ['uber-direct', 'Uber Direct'], ['comissoes', 'Comissões comerciais'], ['trib-var', 'Tributos variáveis'], ['vendas-outras', 'Outras despesas de venda']]),
    ...g('deducoes', 'Deduções da receita', 'deducao', [['descontos', 'Descontos promocionais'], ['cupons', 'Cupons de desconto'], ['estornos', 'Estornos']]),
    ...g('tributos', 'Tributos e obrigações', 'tributo', [['trib-outros', 'Outros recolhimentos']]),
    ...g('financeiro', 'Resultado financeiro', 'financeira', [['juros', 'Juros e multas'], ['rendimentos', 'Rendimentos (receita financeira)']])
  ].map((c, i) => ({ ...c, ordem: i }));
  return { cats, desp: [], receitas: [], log: [], seq: 1,
    regras: [], // taxas e percentuais sobre a venda
    regimes: [], caixa: { saldoIni: null, data: null }, metas: {}, metasDiv: {}, rateio: { crit: 'faturamento', pct: { delivery: 50, store: 50, eventos: 0 } }, sim: null };
})();
const reg = (obj, campo, de, para) => FN.log.unshift({ em: new Date().toISOString(), quem: QUEM, obj, campo, de: de == null ? '—' : String(de), para: para == null ? '—' : String(para) });
const catF = id => FN.cats.find(c => c.id === id);
const tipoCat = id => { const c = catF(id); if (!c) return 'fixa'; return c.tipo || (c.pai ? catF(c.pai)?.tipo : null) || 'fixa'; };
const nomeCat = id => { const c = catF(id); if (!c) return '—'; return c.pai ? catF(c.pai).nome + ' · ' + c.nome : c.nome; };
const catCurta = id => catF(id)?.nome || '—';
const usada = id => FN.desp.some(e => e.cat === id || catF(e.cat)?.pai === id);

// ----- leitura do banco: converte as tabelas fin_* para o formato da tela -----
let finErro = null;
function montarFN(d) {
  FN.cats = (d.categories || []).map(c => ({ id: c.id, nome: c.name, tipo: c.kind, pai: c.parent_id, ativo: c.active, ordem: c.sort }));
  FN.desp = (d.expenses || []).map(e => ({ id: e.id, nome: e.name, cat: e.category_id, desc: e.description || '', forn: e.supplier || '', prev: Number(e.amount_planned), comp: e.competence, venc: e.due_date, forma: e.payment_method, div: e.division, rat: e.allocation, rec: e.recurrence, recN: e.recurrence_months, serie: e.series_id, parc: e.installment_total ? { i: e.installment_no, n: e.installment_total } : null, nat: e.nature, semCaixa: e.no_cash, obs: e.notes || '', anexo: e.receipt_name, cancelada: !!e.canceled_at,
    pagamentos: (e.payments || []).map(x => ({ valor: Number(x.amount), data: x.paid_on, forma: x.method })), hist: (e.history || []).map(h => ({ em: h.at, quem: h.actor, campo: h.field, de: h.old ?? '', para: h.new ?? '' })) }));
  FN.regras = (d.fee_rules || []).map(r => ({ id: r.id, nome: r.name, base: r.applies_to, pct: r.pct == null ? null : Number(r.pct), fixo: r.fixed == null ? null : Number(r.fixed), ativo: r.active, desde: r.valid_from }));
  FN.regimes = (d.regimes || []).map(r => ({ id: r.id, desde: r.valid_from, regime: r.regime, crt: r.crt || '', das: Number(r.das_amount), limite: r.annual_limit == null ? null : Number(r.annual_limit) }));
  FN.receitas = (d.revenues || []).map(r => ({ id: r.id, desc: r.description, div: r.division, valor: Number(r.amount), data: r.occurred_on, comp: r.occurred_on.slice(0, 7), recebido: r.received_on, forma: r.method }));
  const g = d.goals || {}, m = x => x == null ? null : Number(x), em = g.empresa || {};
  FN.metas = { fat: m(em.revenue), lucro: m(em.profit), ml: m(em.net_margin), mc: m(em.contribution_margin), mmin: m(em.min_margin), pedidos: m(em.orders), ticket: m(em.ticket) };
  FN.metasDiv = {}; for (const k of ['delivery', 'store', 'eventos']) FN.metasDiv[k] = { fat: m(g[k]?.revenue), lucro: m(g[k]?.profit) };
  const s = d.settings || {}; FN.rateio = { crit: s.allocation_crit || 'faturamento', pct: s.allocation_pct || { delivery: 50, store: 50, eventos: 0 } };
  FN.caixa = { saldoIni: s.cash_opening == null ? null : Number(s.cash_opening), data: s.cash_opening_on || null };
  FN.log = d.audit || []; FN.semeado = true;
}
async function carregarFin() {
  try { montarFN(await rpc('admin_fin')); finErro = null; }
  catch (e) { if (e instanceof ErroSenha) throw e; finErro = e.message; }
}
// grava no banco, recarrega e redesenha
async function finRpc(nome, args, ok, depois) {
  try { const r = await rpc(nome, args); await carregarFin(); if (ok) toast(typeof ok === 'function' ? ok(r) : ok); if (depois) depois(r); financeiro(); return r; }
  catch (e) { if (e instanceof ErroSenha) return sairPorSenha(e.message); toast(e.message); return null; }
}
// ----- período e divisão -----
if (!S.fp) Object.assign(S, { fp: 'mes', fd: 'todas', ft: 'geral', fdf: 'fixa', fcmp: false, fci: '', fcf: '', fcf2: 'abertas' });
function perFin(k = S.fp) {
  const h = dia0(D.agora), a = (y, m, d = 1) => new Date(y, m, d), y = h.getFullYear(), mo = h.getMonth();
  let ini, fim, rot;
  if (k === 'hoje') { ini = h; fim = addD(h, 1); rot = 'Hoje'; }
  else if (k === 'semana') { ini = addD(h, -6); fim = addD(h, 1); rot = 'Últimos 7 dias'; }
  else if (k === 'mesAnt') { ini = a(y, mo - 1); fim = a(y, mo); rot = fmtM(CALC.iso(ini).slice(0, 7)); }
  else if (k === 'tri') { ini = a(y, mo - 2); fim = a(y, mo + 1); rot = 'Últimos 3 meses'; }
  else if (k === 'sem') { ini = a(y, mo - 5); fim = a(y, mo + 1); rot = 'Últimos 6 meses'; }
  else if (k === 'ano') { ini = a(y, 0); fim = a(y + 1, 0); rot = 'Ano de ' + y; }
  else if (k === 'custom' && S.fci && S.fcf && S.fci <= S.fcf) { ini = CALC.d(S.fci); fim = addD(CALC.d(S.fcf), 1); rot = fmtD(S.fci) + ' a ' + fmtD(S.fcf); }
  else { ini = a(y, mo); fim = a(y, mo + 1); rot = fmtM(CALC.iso(ini).slice(0, 7)); }
  const dias = Math.round((fim - ini) / 864e5), mesCheio = ini.getDate() === 1 && fim.getDate() === 1;
  const antFim = ini, antIni = mesCheio ? new Date(ini.getFullYear(), ini.getMonth() - Math.round(dias / 30.4), 1) : addD(ini, -dias);
  return { ini, fim, rot, iniS: CALC.iso(ini), fimS: CALC.iso(fim), antIni, antFim, dias };
}
const noPer = (s, P) => { const t = new Date(s); return t >= P.ini && t < P.fim; };
const divDeO = o => o.mode === 'Entrega' ? 'delivery' : 'store';
// regras de taxa que valem para um pedido
function taxasPedido(o) {
  const fm = formaDe(o.payment), dt = String(o.created_at).slice(0, 10), v = valor(o);
  const rs = FN.regras.filter(r => r.ativo && (!r.desde || r.desde <= dt) && (r.base === 'todas' || r.base === fm || (r.base === 'entrega' && o.mode === 'Entrega') || (r.base === 'retirada' && o.mode !== 'Entrega')));
  const temForma = rs.some(r => r.base === fm);
  return { v: rs.reduce((a, r) => a + v * (Number(r.pct) || 0) / 100 + (Number(r.fixo) || 0), 0), pend: !temForma, fm };
}
// fatia de uma despesa que cabe à divisão (consolidado = 1)
function fatia(e, div, ctx) {
  if (div === 'todas') return { k: 1, est: false };
  if (['delivery', 'store', 'eventos'].includes(e.div)) return { k: e.div === div ? 1 : 0, est: false };
  const r = e.div === 'compartilhada' ? (e.rat || { crit: 'faturamento' }) : FN.rateio;
  if (r.crit === 'manual') return { k: (Number((r.pct || {})[div]) || 0) / 100, est: true };
  const base = r.crit === 'pedidos' ? ctx.ped : ctx.rec, tot = Object.values(base).reduce((a, b) => a + b, 0);
  return { k: tot ? (base[div] || 0) / tot : 0, est: true };
}
// resultado gerencial por competência
function dreFin(P, div = S.fd) {
  const vendas = D.vendas.filter(o => noPer(o.created_at, P)), ctx = { rec: { delivery: 0, store: 0, eventos: 0 }, ped: { delivery: 0, store: 0, eventos: 0 } };
  for (const o of vendas) if (PAGO.includes(o.status)) { ctx.rec[divDeO(o)] += valor(o); ctx.ped[divDeO(o)]++; }
  const avul = FN.receitas.filter(r => noPer(r.data + 'T12:00', P));
  for (const r of avul) { ctx.rec[r.div] += Number(r.valor); ctx.ped[r.div]++; }
  const minhas = vendas.filter(o => div === 'todas' || divDeO(o) === div), ag = agrega(minhas);
  let taxas = 0, taxaPend = new Set(); for (const o of minhas) if (PAGO.includes(o.status)) { const t = taxasPedido(o); taxas += t.v; if (t.pend) taxaPend.add(FORMAS[t.fm]); }
  const avM = avul.filter(r => div === 'todas' || r.div === div), recAv = avM.reduce((a, r) => a + Number(r.valor), 0);
  const soma = { fixa: 0, variavel: 0, tributo: 0, deducao: 0, financeira: 0 }, itens = { fixa: [], variavel: [], tributo: [], deducao: [], financeira: [] }; let estimado = false, proporcional = false;
  for (const e of FN.desp) {
    if (e.cancelada || e.nat !== 'resultado') continue;
    const k = CALC.proporcao(e.comp, P.iniS, P.fimS); if (!k) continue; if (k < 1) proporcional = true;
    const fa = fatia(e, div, ctx); if (!fa.k) continue; if (fa.est) estimado = true;
    const t = tipoCat(e.cat), sinal = e.cat === 'rendimentos' ? -1 : 1, v = Number(e.prev) * k * fa.k * sinal;
    soma[t] += v; itens[t].push({ e, v });
  }
  const bruta = ag.bruta + recAv, deducoes = ag.canc + soma.deducao, liquida = bruta - deducoes, cpv = ag.cprod + ag.cemb;
  const lucroBruto = liquida - cpv, variaveis = taxas + soma.variavel, mc = lucroBruto - variaveis, operacional = mc - soma.fixa - soma.tributo, resultado = operacional - soma.financeira;
  const cIni = compDe(P.iniS), cFim = compDe(CALC.iso(addD(P.fim, -1))), das = !regimeEm(cFim) || FN.desp.some(e => e.cat === 'das-mei' && !e.cancelada && e.comp >= cIni && e.comp <= cFim);
  const pend = []; if (ag.pend.size) pend.push('custos sem valor: ' + [...ag.pend].join(', ')); if (taxaPend.size) pend.push('sem regra de taxa para ' + [...taxaPend].join(', ')); if (!das && FN.regimes.length) pend.push('DAS da competência não lançado');
  return { P, div, ctx, bruta, canc: ag.canc, deducoes, ded: soma.deducao, liquida, cprod: ag.cprod, cemb: ag.cemb, cpv, lucroBruto, mb: CALC.div(lucroBruto, liquida), taxas, varRec: soma.variavel, variaveis, mc, mcPct: CALC.div(mc, liquida), fixas: soma.fixa, tributos: soma.tributo, financeiro: soma.financeira, operacional, resultado, ml: CALC.div(resultado, liquida), qtd: ag.qtd + avM.length, ticket: CALC.div(liquida, ag.qtd + avM.length), recAv, pend, estimado, proporcional, itens, imc: CALC.imc(mc, liquida), pe: CALC.pe(soma.fixa + soma.tributo + soma.financeira, CALC.imc(mc, liquida)) };
}
// contas: registros + previsões de recorrência (sem marcar nada como pago)
function contas(horizonte = 90) {
  const lim = CALC.iso(addD(D.agora, horizonte)), out = FN.desp.map(e => ({ ...e, sit: CALC.situacao(e, hojeS()) }));
  const series = {}; for (const e of FN.desp) if (!e.cancelada && CALC.passo(e) && !e.parc) { const s = series[e.serie]; if (!s || e.comp > s.comp) series[e.serie] = e; }
  for (const e of Object.values(series)) {
    const p = CALC.passo(e); let c = CALC.addM(e.comp, p), v = CALC.addM(e.venc.slice(0, 7), p) + e.venc.slice(7);
    while (v <= lim) { if (!FN.desp.some(x => x.serie === e.serie && x.comp === c)) out.push({ ...e, id: 'v:' + e.serie + ':' + c, virtual: true, comp: c, venc: v, pagamentos: [], hist: [], sit: 'prevista' }); c = CALC.addM(c, p); v = CALC.addM(v.slice(0, 7), p) + v.slice(7); }
  }
  return out.sort((a, b) => a.venc.localeCompare(b.venc));
}

// ----- tela -----
const FT = [['geral', 'Visão geral'], ['receitas', 'Receitas'], ['custos', 'Custos de produção'], ['despesas', 'Despesas'], ['contas', 'Contas a pagar'], ['tributos', 'Tributos'], ['caixa', 'Fluxo de caixa'], ['dre', 'DRE'], ['metas', 'Metas e simulador']];
function financeiro() {
  const el = $('finApp'); if (!el) return;
  if (el.contains(document.activeElement) && document.activeElement.matches('input:not([data-fsel]),textarea,select:not([data-fsel])')) return;
  const P = perFin();
  el.innerHTML = `<div class="fTop"><div class="fCtl">
      <label class="fSel"><span class="vh">Período</span><select data-fsel="fp">${[['hoje', 'Hoje'], ['semana', 'Últimos 7 dias'], ['mes', fmtM(compDe(hojeS()))], ['mesAnt', fmtM(CALC.addM(compDe(hojeS()), -1))], ['tri', 'Últimos 3 meses'], ['sem', 'Últimos 6 meses'], ['ano', 'Ano de ' + D.agora.getFullYear()], ['custom', 'Personalizado…']].map(([k, t]) => `<option value="${k}" ${S.fp === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      ${S.fp === 'custom' ? `<label class="fSel"><span class="vh">De</span><input type="date" data-fsel="fci" value="${S.fci}"></label><label class="fSel"><span class="vh">Até</span><input type="date" data-fsel="fcf" value="${S.fcf}"></label>` : ''}
      <label class="fSel"><span class="vh">Divisão</span><select data-fsel="fd"><option value="todas">Todas as divisões</option>${Object.entries(DIVS).map(([k, n]) => `<option value="${k}" ${S.fd === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      ${PREVIA_FIN ? '<span class="fSimu">Dados simulados</span>' : ''}</div>
    <div class="fTabs scroll" role="tablist" aria-label="Seções do Financeiro">${FT.map(([k, t]) => `<button role="tab" data-ft="${k}" aria-selected="${S.ft === k}">${t}</button>`).join('')}</div>
    ${finErro ? `<p class="fPar">${ic('alerta', 16)}<span><b>Banco do Financeiro não encontrado.</b> ${f.esc(finErro)} Despesas, contas, tributos e metas aparecem depois que o arquivo financeiro-2026-12-22.sql for rodado no Supabase.</span></p>` : ''}
    <div id="fBody" role="tabpanel">${(FTR[S.ft] || fGeral)(P)}</div>`;
}
const card = (rot, val, cls = '', sub = '', icone = '') => `<div class="fk ${cls}">${icone ? `<span class="fki ${cls}">${ic(icone, 22)}</span>` : ''}<div><span>${rot}</span><b>${val}</b>${sub ? `<small>${sub}</small>` : ''}</div></div>`;
const parcial = R => R.pend.length ? `<p class="fPar">${ic('neutro', 16)}<span><b>Resultado parcial.</b> ${f.esc(R.pend.join('; '))}.</span></p>` : '';
const notaDiv = R => R.div !== 'todas' && R.estimado ? '<p class="sim">Despesas gerais e compartilhadas entram nesta divisão por rateio: são estimativas gerenciais.</p>' : '';
function fGeral(P) {
  const R = dreFin(P), m0 = compDe(hojeS());
  const meses = [-2, -1, 0].map(n => { const c = CALC.addM(m0, n), ini = CALC.d(c + '-01'), fim = CALC.d(CALC.addM(c, 1) + '-01'), r = dreFin({ ini, fim, iniS: CALC.iso(ini), fimS: CALC.iso(fim) }); return { c, rec: r.liquida, desp: r.cpv + r.variaveis + r.fixas + r.tributos + r.financeiro }; });
  const mx = Math.max(1, ...meses.flatMap(x => [x.rec, x.desp])), ct = contas(30).filter(e => !['paga', 'cancelada'].includes(e.sit)).slice(0, 6), al = alertasFin();
  return `${parcial(R)}<div class="fks">${card('Receita líquida', f.brl(R.liquida))}${card('Custos variáveis', f.brl(R.cpv + R.variaveis), '', 'produtos, embalagens e taxas')}${card('Despesas fixas', f.brl(R.fixas + R.tributos + R.financeiro), '', 'com tributos')}${card('Resultado líquido', brlS(R.resultado), R.resultado < 0 ? 'neg' : 'pos', pc1(R.ml) + ' da receita líquida')}</div>
    <div class="fG2"><div class="bloco fCard"><h2>Receita e despesas <span>últimos 3 meses</span></h2>
      <div class="fBars" role="img" aria-label="${meses.map(x => `${fmtM(x.c)}: receita ${f.brl(x.rec)}, despesas ${f.brl(x.desp)}`).join('; ')}">${meses.map(x => `<div class="fBg"><div class="fBc"><i class="r" style="height:${x.rec / mx * 100}%"><em>${f.brl0(x.rec)}</em></i><i class="d" style="height:${x.desp / mx * 100}%"><em>${f.brl0(x.desp)}</em></i></div><span>${fmtM(x.c)}</span></div>`).join('')}</div>
      <p class="fLeg"><span><i class="r"></i>Receita líquida</span><span><i class="d"></i>Despesas (total)</span></p></div>
      <div class="fCol"><div class="fNavy"><span>Ponto de equilíbrio</span><b>${R.pe == null ? '—' : f.brl(R.pe)}</b><small>${R.pe == null ? 'Sem margem de contribuição positiva no período.' : 'Receita líquida mínima no período para cobrir custos, despesas e tributos.'}</small></div>
        <div class="bloco fCard fMeta"><span>Meta mensal</span><b>${FN.metas.fat ? f.brl(FN.metas.fat) : '—'}</b><small>Receita líquida prevista para o mês${FN.metas.fat ? ` · ${pc1(CALC.div(dreFin(perFin('mes')).liquida, FN.metas.fat))} atingido` : ''}.</small></div></div></div>
    <div class="fG2 b"><div class="bloco fCard"><h2>Contas a pagar <span><button class="lk" data-ft="contas">ver todas</button></span></h2>${tabContas(ct, false)}</div>
      <div class="bloco fCard"><h2>Alertas do financeiro <span>${al.length}</span></h2><ul class="alst">${al.length ? alHTML(al) : '<li><span>Nenhum alerta agora.</span></li>'}</ul></div></div>${notaDiv(R)}`;
}
function tabContas(lista, acoes = true) {
  if (!lista.length) return '<p class="vazio">Nenhuma conta neste filtro.</p>';
  return `<div class="scroll" tabindex="0" role="region" aria-label="Contas"><table class="tab fT stack"><thead><tr><th>Despesa</th>${acoes ? '<th>Categoria</th>' : ''}<th>Vencimento</th><th class="r">Valor</th><th>Situação</th>${acoes ? '<th class="r">Ações</th>' : ''}</tr></thead><tbody>${lista.map(e => `<tr><td><b>${f.esc(e.nome)}</b>${e.parc ? `<small>parcela ${e.parc.i}/${e.parc.n}</small>` : ''}${acoes ? '' : `<small>${f.esc(catCurta(e.cat))}</small>`}</td>${acoes ? `<td>${f.esc(catCurta(e.cat))}<small>${f.esc(catF(e.cat)?.pai ? catF(catF(e.cat).pai).nome : '')}</small></td>` : ''}<td>${fmtD(e.venc)}</td><td class="r">${f.brl(e.prev)}${e.sit === 'parcial' ? `<small>pago ${f.brl(CALC.pago(e))}</small>` : ''}</td><td>${chipS(e.sit)}</td>${acoes ? `<td class="r fAc">${e.virtual ? `<button class="btn sm" data-fx="lanca" data-id="${e.id}">Lançar</button>` : `${['pendente', 'vencida', 'parcial'].includes(e.sit) ? `<button class="btn sm" data-fx="paga" data-id="${e.id}">Pagar</button>` : ''}<button class="qi ed" data-fx="edita" data-id="${e.id}" aria-label="Editar ${f.esc(e.nome)}">${lapis}</button>`}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
}
const lapis = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg>';
function fReceitas(P) {
  const R = dreFin(P), vend = D.vendas.filter(o => noPer(o.created_at, P) && (S.fd === 'todas' || divDeO(o) === S.fd));
  const pagos = vend.filter(o => PAGO.includes(o.status)), aRec = vend.filter(o => o.status === 'recebido');
  const porF = {}; for (const o of pagos) { const k = formaDe(o.payment), t = taxasPedido(o); (porF[k] ||= { n: 0, v: 0, tx: 0, pend: false }); porF[k].n++; porF[k].v += valor(o); porF[k].tx += t.v; if (t.pend) porF[k].pend = true; }
  const porC = {}; for (const o of pagos) for (const l of o.items || []) { const p = prod(l.product_id), k = p ? (p.kind === 'combo' ? 'Combos' : catNome(p.category_id)) : 'Outros'; porC[k] = (porC[k] || 0) + Number(l.line_total ?? (l.price * l.quantity)) || 0; }
  const ent = pagos.filter(o => o.mode === 'Entrega'), av = FN.receitas.filter(r => noPer(r.data + 'T12:00', P) && (S.fd === 'todas' || r.div === S.fd));
  return `${parcial(R)}<div class="fks">${card('Receita bruta', f.brl(R.bruta))}${card('Deduções', f.brl(R.deducoes), '', 'cancelamentos, descontos e estornos')}${card('Receita líquida', f.brl(R.liquida))}${card('A receber', f.brl(aRec.reduce((a, o) => a + valor(o), 0)), '', aRec.length + ' aguardando pagamento')}</div>
    <div class="fG3"><div class="bloco fCard"><h2>Por divisão</h2><table class="tab fT"><tbody>${Object.entries(DIVS).map(([k, n]) => `<tr><td>${n}</td><td class="r">${f.brl(R.ctx.rec[k])}<small>${R.ctx.ped[k]} ${R.ctx.ped[k] === 1 ? 'venda' : 'vendas'}</small></td></tr>`).join('')}</tbody></table></div>
      <div class="bloco fCard"><h2>Por forma de pagamento</h2><table class="tab fT"><thead><tr><th>Forma</th><th class="r">Recebido</th><th class="r">Taxas</th></tr></thead><tbody>${Object.entries(porF).map(([k, x]) => `<tr><td>${FORMAS[k]}<small>${x.n} ${x.n === 1 ? 'pedido' : 'pedidos'}</small></td><td class="r">${f.brl(x.v)}</td><td class="r">${x.pend ? '<span class="fs neutro">sem regra</span>' : f.brl(x.tx)}</td></tr>`).join('') || '<tr><td colspan="3">Sem vendas no período.</td></tr>'}</tbody></table></div>
      <div class="bloco fCard"><h2>Por categoria de produto</h2><table class="tab fT"><tbody>${Object.entries(porC).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${f.esc(k)}</td><td class="r">${f.brl(v)}</td></tr>`).join('') || '<tr><td>Sem vendas no período.</td></tr>'}</tbody></table></div></div>
    <div class="fG2 b"><div class="bloco fCard"><h2>Entregas <span>Uber Direct</span></h2>
      <dl class="fDl"><div><dt>Pedidos de entrega pagos</dt><dd>${ent.length}</dd></div><div><dt>Valor dos produtos</dt><dd>${f.brl(ent.reduce((a, o) => a + valor(o), 0))}</dd></div><div><dt>Frete cobrado do cliente</dt><dd>não registrado</dd></div><div><dt>Custo efetivo da entrega</dt><dd>não registrado</dd></div><div><dt>Frete subsidiado pela empresa</dt><dd>—</dd></div><div><dt>Diferença cobrado − custo</dt><dd>—</dd></div></dl>
      <p class="sim">Hoje o cliente paga a entrega no app da Uber, fora do pedido. Os campos ficam prontos para a integração Uber Direct, que só será ativada com sua autorização; o tratamento fiscal da entrega depende da contabilidade. O valor da entrega nunca entra como lucro.</p></div>
      <div class="bloco fCard"><h2>Receitas registradas à parte <span><button class="btn sm" data-fx="novaRec">+ Registrar receita</button></span></h2>
      ${av.length ? `<table class="tab fT"><tbody>${av.map(r => `<tr><td>${f.esc(r.desc)}<small>${DIVS[r.div]} · ${fmtD(r.data)}</small></td><td class="r">${f.brl(r.valor)}<small>${r.recebido ? 'recebido' : 'a receber'}</small></td></tr>`).join('')}</tbody></table>` : '<p class="vazio">Nenhuma receita avulsa no período.</p>'}
      <p class="sim">Para vendas que não passam pela loja virtual, como os contratos de Tonico Pipoqueiro — Eventos.</p></div></div>`;
}
function fCustos(P) {
  const R = dreFin(P), vend = D.vendas.filter(o => noPer(o.created_at, P) && PAGO.includes(o.status) && (S.fd === 'todas' || divDeO(o) === S.fd)), porP = {};
  for (const o of vend) for (const l of o.items || []) { const c = custoLinha(l), k = l.product_id || ('?' + (l.name || 'Item sem cadastro')); (porP[k] ||= { q: 0, r: 0, c: 0, pend: new Set() }); porP[k].q += Number(l.quantity) || 0; porP[k].r += Number(l.line_total ?? l.price * l.quantity) || 0; porP[k].c += c.prod + c.emb; c.pend.forEach(x => porP[k].pend.add(x)); }
  let mped = 0; for (const o of vend) mped += custoPedido(o.mode).emb;
  const alta = aumentos(), pendF = pendenciasFicha();
  return `${parcial(R)}<div class="fks">${card('Custo dos produtos vendidos', f.brl(R.cpv))}${card('Ingredientes', f.brl(R.cprod))}${card('Embalagens e materiais', f.brl(R.cemb), '', `${f.brl(mped)} por pedido`)}${card('Margem bruta', pc1(R.mb), R.mb != null && R.mb < 0 ? 'neg' : '')}</div>
    <div class="bloco fCard"><h2>Por produto <span>custo pela ficha técnica e pelo custo médio</span></h2><div class="scroll" tabindex="0" role="region" aria-label="Custos por produto"><table class="tab fT stack"><thead><tr><th>Produto</th><th class="r">Vendidos</th><th class="r">Receita</th><th class="r">Custo direto</th><th class="r">Lucro bruto</th><th>Margem</th></tr></thead><tbody>${Object.entries(porP).sort((a, b) => b[1].r - a[1].r).map(([k, x]) => { const p = prod(k), mg = CALC.div(x.r - x.c, x.r), mt = p ? meta(p, false) : {}, cls = x.pend.size ? 'neutro' : mg < 0 ? 'alerta' : mt.desejada == null ? 'neutro' : mg * 100 >= mt.desejada ? 'ok' : mt.minima != null && mg * 100 < mt.minima ? 'alerta' : 'pendente';
      return `<tr><td><b>${f.esc(p ? nomeP(p) : k.replace(/^\?/, ''))}</b>${p ? '' : '<small>item sem cadastro de produto</small>'}</td><td class="r">${x.q}</td><td class="r">${f.brl(x.r)}</td><td class="r">${f.brl(x.c)}</td><td class="r">${brlS(x.r - x.c)}</td><td><span class="fs ${cls}">${ic(cls, 14)}${x.pend.size ? 'Custo parcial' : pc1(mg)}</span></td></tr>`; }).join('') || '<tr><td colspan="6">Sem vendas no período.</td></tr>'}</tbody></table></div>
      <p class="sim">Nesta prévia o custo vem do custo médio atual. No sistema publicado, cada pedido guarda o custo do momento da venda e os meses fechados não mudam quando o custo médio muda.</p></div>
    <div class="fG2 b"><div class="bloco fCard"><h2>Custos de insumos que subiram</h2>${alta.length ? `<ul class="lista">${alta.map(a => `<li class="sl"><span>${f.esc(a.nome)}<small>de ${f.brl(a.de)} para ${f.brl(a.para)} por ${UN[a.un]}</small></span><b class="neg">+${pc1(a.pct)}</b></li>`).join('')}</ul>` : '<p class="vazio">Nenhum aumento nas duas últimas compras de cada material.</p>'}</div>
      <div class="bloco fCard"><h2>Pendências de custo <span>${pendF.length}</span></h2>${pendF.length ? `<ul class="lista">${pendF.map(x => `<li class="sl"><span>${f.esc(x[0])}<small>${f.esc(x[1])}</small></span></li>`).join('')}</ul>` : '<p class="vazio">Todas as fichas e materiais têm quantidade e custo.</p>'}</div></div>`;
}
// aumento entre as duas últimas compras de cada material
function aumentos() {
  const hist = {}; for (const c of (E().purchases || []).slice().sort((a, b) => a.purchased_on.localeCompare(b.purchased_on))) for (const l of c.lines || []) if (l.item_id && Number(l.qty) > 0) (hist[l.item_id] ||= []).push(Number(l.paid) / Number(l.qty));
  return Object.entries(hist).filter(([, v]) => v.length > 1 && v[v.length - 1] > v[v.length - 2] * 1.005).map(([k, v]) => { const it = sitem(k); return { nome: it ? it.name : k, un: it ? it.unit : 'un', de: v[v.length - 2], para: v[v.length - 1], pct: v[v.length - 1] / v[v.length - 2] - 1 }; });
}
// fichas com quantidade zerada e materiais sem custo
function pendenciasFicha() {
  const out = [];
  for (const r of E().recipes || []) { const it = sitem(r.item_id), p = prod(r.product_id); if (!it || !p || !p.active) continue; if (!(Number(r.qty) > 0)) out.push([nomeP(p), `${it.name} sem quantidade na ficha`]); }
  for (const p of E().products || []) if (p.active && p.flavor_ok && !(E().recipes || []).some(r => r.product_id === p.id && sitem(r.item_id)?.kind === 'insumo')) out.push([nomeP(p), 'ficha sem ingredientes']);
  for (const i of E().items || []) if (i.active && i.avg_cost == null && ((E().recipes || []).some(r => r.item_id === i.id) || (E().order_materials || []).some(x => x.item_id === i.id))) out.push([i.name, 'usado em ficha ou pedido, sem custo médio']);
  return out;
}
function fDespesas(P) {
  const lista = FN.desp.filter(e => !e.cancelada && CALC.proporcao(e.comp, P.iniS, P.fimS) > 0).map(e => ({ ...e, sit: CALC.situacao(e, hojeS()) }));
  const flt = S.fdf, vis = lista.filter(e => flt === 'todas' || (flt === 'fixa' ? ['fixa', 'tributo'].includes(tipoCat(e.cat)) : flt === 'nao' ? e.nat !== 'resultado' : tipoCat(e.cat) === flt)).sort((a, b) => a.venc.localeCompare(b.venc));
  const prev = lista.reduce((a, e) => a + Number(e.prev), 0), pago = lista.reduce((a, e) => a + CALC.pago(e), 0), venc = lista.filter(e => e.sit === 'vencida').reduce((a, e) => a + Number(e.prev) - CALC.pago(e), 0);
  return `<div class="fks">${card('Total previsto', f.brl(prev), '', '', 'neutro')}${card('Total pago', f.brl(pago), 'pos', '', 'ok')}${card('A pagar', f.brl(Math.max(0, prev - pago - venc)), 'lar', '', 'pendente')}${card('Vencidas', f.brl(venc), 'neg', '', 'alerta')}</div>
    <div class="fDsp"><div class="bloco fCard"><div class="fHd"><h2>${{ fixa: 'Despesas fixas e operacionais', variavel: 'Despesas variáveis de venda', deducao: 'Deduções da receita', nao: 'Fora do resultado', todas: 'Todas as despesas' }[flt]}</h2><div class="fBt"><button class="btn pri" data-fx="foca">+ Registrar despesa</button><button class="btn" data-fx="cats">+ Nova categoria</button></div></div>
      <div class="seg fSeg" role="group" aria-label="Tipo de despesa">${[['fixa', 'Fixas e tributos'], ['variavel', 'Variáveis'], ['deducao', 'Deduções'], ['nao', 'Retiradas e equipamentos'], ['todas', 'Todas']].map(([k, t]) => `<button data-fdf="${k}" aria-pressed="${flt === k}">${t}</button>`).join('')}</div>
      ${tabContas(vis)}
      ${flt === 'variavel' ? regrasHTML() : ''}
      ${flt === 'nao' ? '<p class="sim">Retiradas do proprietário, compra de equipamentos e simples movimentações de caixa aparecem no fluxo de caixa, mas não entram na DRE. A depreciação do equipamento entra na DRE como despesa mensal.</p>' : ''}</div>
      <form class="bloco fCard fForm" id="fNova" novalidate>${formDesp(null)}</form></div>`;
}
function regrasHTML() {
  return `<h3 class="fH3">Taxas e percentuais sobre a venda</h3><p class="sim" style="margin-top:0">Valem para cada pedido pago a partir da data de início. Nenhuma taxa é presumida: cadastre as condições do seu contrato, mesmo que seja 0%.</p>
    <div class="scroll" tabindex="0" role="region" aria-label="Regras de taxa"><table class="tab fT fReg"><thead><tr><th>Nome</th><th>Vale para</th><th class="r">% da venda</th><th class="r">R$ por venda</th><th>Desde</th><th>Ativa</th></tr></thead><tbody>${FN.regras.map(r => `<tr><td><input data-rg="${r.id}" data-c="nome" value="${f.esc(r.nome)}" aria-label="Nome da regra"></td><td><select data-rg="${r.id}" data-c="base" aria-label="Vale para">${[['todas', 'Todas as vendas'], ['pix', 'Pix'], ['debito', 'Cartão de débito'], ['credito', 'Cartão de crédito'], ['dinheiro', 'Dinheiro'], ['entrega', 'Pedidos de entrega'], ['retirada', 'Pedidos de retirada']].map(([k, t]) => `<option value="${k}" ${r.base === k ? 'selected' : ''}>${t}</option>`).join('')}</select></td><td class="r"><input inputmode="decimal" data-rg="${r.id}" data-c="pct" value="${String(r.pct ?? '').replace('.', ',')}" aria-label="Percentual"></td><td class="r"><input inputmode="decimal" data-rg="${r.id}" data-c="fixo" value="${String(r.fixo ?? '').replace('.', ',')}" aria-label="Valor fixo"></td><td><input type="date" data-rg="${r.id}" data-c="desde" value="${r.desde || ''}" aria-label="Desde"></td><td><input type="checkbox" data-rg="${r.id}" data-c="ativo" ${r.ativo ? 'checked' : ''} aria-label="Regra ativa"></td></tr>`).join('')}</tbody></table></div>
    <button class="btn sm" data-fx="novaRegra" style="margin-top:10px">+ Nova regra</button>`;
}
function formDesp(e) {
  const v = k => e && e[k] != null ? f.esc(String(e[k])) : '', sel = (a, b) => a === b ? 'selected' : '';
  const ops = FN.cats.filter(c => !c.pai).sort((a, b) => a.ordem - b.ordem).map(c => `<optgroup label="${f.esc(c.nome)}${c.ativo ? '' : ' (inativa)'}"><option value="${c.id}" ${sel(e?.cat, c.id)}>${f.esc(c.nome)} (geral)</option>${FN.cats.filter(s => s.pai === c.id && (s.ativo || e?.cat === s.id)).sort((a, b) => a.ordem - b.ordem).map(s => `<option value="${s.id}" ${sel(e?.cat, s.id)}>${f.esc(s.nome)}</option>`).join('')}</optgroup>`).join('');
  const rat = e?.rat || { crit: 'faturamento', pct: { delivery: 50, store: 50, eventos: 0 } };
  return `<h2>${e ? 'Editar despesa' : 'Nova despesa'}</h2><input type="hidden" name="did" value="${e ? e.id : ''}">
    <label class="fF"><span>Nome da despesa <i>*</i></span><input name="nome" required maxlength="80" placeholder="Ex.: Aluguel" value="${v('nome')}"></label>
    <label class="fF"><span>Categoria <i>*</i></span><select name="cat" required><option value="">Selecione uma categoria</option>${ops}</select></label>
    <div class="fF2"><label class="fF"><span>Valor previsto <i>*</i></span><input name="prev" inputmode="decimal" required placeholder="R$ 0,00" value="${e ? String(e.prev).replace('.', ',') : ''}"></label><label class="fF"><span>Vencimento <i>*</i></span><input type="date" name="venc" required value="${v('venc')}"></label></div>
    <label class="fF"><span>Divisão <i>*</i></span><select name="div" required>${[['geral', 'Geral da empresa'], ['delivery', DIVS.delivery], ['store', DIVS.store], ['eventos', DIVS.eventos], ['compartilhada', 'Compartilhada entre divisões']].map(([k, t]) => `<option value="${k}" ${sel(e?.div || 'geral', k)}>${t}</option>`).join('')}</select></label>
    <div class="fRat" ${e?.div === 'compartilhada' ? '' : 'hidden'}><label class="fF">Critério de rateio<select name="crit">${[['faturamento', 'Participação no faturamento'], ['pedidos', 'Quantidade de pedidos'], ['manual', 'Percentual definido']].map(([k, t]) => `<option value="${k}" ${sel(rat.crit, k)}>${t}</option>`).join('')}</select></label>
      <div class="fF3" ${rat.crit === 'manual' ? '' : 'hidden'}>${Object.keys(DIVS).map(k => `<label class="fF">${{ delivery: 'Delivery', store: 'Store', eventos: 'Eventos' }[k]} %<input name="p_${k}" inputmode="decimal" value="${(rat.pct || {})[k] ?? ''}"></label>`).join('')}</div></div>
    <label class="fF"><span>Recorrência <i>*</i></span><select name="rec">${Object.entries(REC).map(([k, t]) => `<option value="${k}" ${sel(e?.rec || 'mensal', k)}>${t}</option>`).join('')}</select></label>
    <label class="fF fRecN" ${e?.rec === 'personalizada' ? '' : 'hidden'}>A cada quantos meses<input name="recN" inputmode="numeric" value="${v('recN')}"></label>
    <details class="fMais" ${e ? 'open' : ''}><summary>Mais detalhes</summary>
      <label class="fF">Descrição<input name="desc" maxlength="160" value="${v('desc')}"></label>
      <label class="fF">Fornecedor ou beneficiário<input name="forn" maxlength="80" value="${v('forn')}"></label>
      <div class="fF2"><label class="fF">Competência<input type="month" name="comp" value="${v('comp')}"></label><label class="fF">Forma de pagamento<select name="forma">${Object.entries(FORMAS).map(([k, t]) => `<option value="${k}" ${sel(e?.forma || 'pix', k)}>${t}</option>`).join('')}</select></label></div>
      ${e ? '' : `<div class="fF2"><label class="fF">Valor já pago<input name="pago" inputmode="decimal" placeholder="R$ 0,00"></label><label class="fF">Data do pagamento<input type="date" name="pagoEm"></label></div>`}
      <label class="fF">Natureza<select name="nat">${Object.entries(NAT).map(([k, t]) => `<option value="${k}" ${sel(e?.nat || 'resultado', k)}>${t}</option>`).join('')}</select></label>
      ${e ? '' : '<label class="fF">Número de parcelas<input name="parc" inputmode="numeric" placeholder="1"></label>'}
      <label class="fF">Observações<textarea name="obs" rows="2" maxlength="300">${v('obs')}</textarea></label>
      <label class="fF">Comprovante<input type="file" name="anexo" accept="image/*,application/pdf"><small>${e?.anexo ? 'Anexado: ' + f.esc(e.anexo) : 'Na prévia só o nome do arquivo é guardado.'}</small></label></details>
    <p class="erroC" role="alert"></p>
    <div class="fBt"><button class="btn pri" type="submit">Salvar despesa</button><button class="btn" type="button" data-fx="${e ? 'fechar' : 'limpa'}">Cancelar</button></div>`;
}
function lerForm(fm) {
  const F = fm.elements, g = k => F[k] ? F[k].value.trim() : '', erro = t => { fm.querySelector('.erroC').textContent = t; return null; };
  const prev = num(g('prev')); if (g('nome').length < 2) return erro('Informe o nome da despesa.'); if (!g('cat')) return erro('Escolha a categoria.');
  if (!(prev > 0)) return erro('Informe o valor previsto.'); if (!g('venc')) return erro('Informe o vencimento.');
  const o = { nome: g('nome'), cat: g('cat'), prev, venc: g('venc'), div: g('div'), rec: g('rec'), recN: g('rec') === 'personalizada' ? Math.max(1, num(g('recN')) || 1) : null, desc: g('desc'), forn: g('forn'), comp: g('comp') || g('venc').slice(0, 7), forma: g('forma'), nat: g('nat'), obs: g('obs') };
  if (o.div === 'compartilhada') { o.rat = { crit: g('crit'), pct: {} }; if (o.rat.crit === 'manual') { for (const k of Object.keys(DIVS)) o.rat.pct[k] = num(g('p_' + k)) || 0; if (!CALC.rateioOk(o.rat.pct).ok) return erro('O rateio passa de 100% do valor.'); } }
  if (F.anexo && F.anexo.files[0]) o.anexo = F.anexo.files[0].name;
  const pago = num(g('pago')); if (pago != null && (pago < 0 || pago > prev + 0.005)) return erro('O valor pago não pode passar do previsto.');
  o._pago = pago; o._pagoEm = g('pagoEm') || hojeS(); o._parc = Math.max(1, Math.min(48, num(g('parc')) || 1));
  return o;
}
function salvarDesp(fm) {
  const o = lerForm(fm); if (!o) return; const id = fm.elements.did.value, bt = fm.querySelector('[type=submit]');
  const d = { name: o.nome, category_id: o.cat, amount_planned: o.prev, due_date: o.venc, competence: o.comp, division: o.div, allocation: o.div === 'compartilhada' ? o.rat : null, recurrence: o.rec, recurrence_months: o.recN, description: o.desc, supplier: o.forn, payment_method: o.forma, nature: o.nat, notes: o.obs };
  if (o.anexo) d.receipt_name = o.anexo;
  if (!id) { d.installments = o._parc; if (o._pago) { d.paid_amount = o._pago; d.paid_on = o._pagoEm; } }
  bt.disabled = true;
  finRpc('admin_fin_expense_save', { p_id: id ? Number(id) : null, p_data: d }, id ? 'Despesa atualizada; o histórico guardou a alteração' : r => r.installments > 1 ? `Despesa registrada em ${r.installments} parcelas` : 'Despesa registrada',
    () => { if (id) fechar(); else fm.reset(); }).then(r => { if (bt.isConnected) bt.disabled = false; });
}
function despesaEd(id) {
  const e = FN.desp.find(x => String(x.id) === String(id)); if (!e) return; const sit = CALC.situacao(e, hojeS());
  abrir(`<button class="x" data-a="fechar" aria-label="Fechar">✕</button>${chipS(sit)}
    <form class="fForm" id="fEd" novalidate>${formDesp(e)}</form>
    ${sit !== 'cancelada' ? `<div class="fBt" style="margin-top:8px">${sit !== 'paga' ? `<button class="btn" data-fx="paga" data-id="${e.id}">Registrar pagamento</button>` : ''}<button class="btn" data-fx="cancela" data-id="${e.id}">Cancelar despesa</button></div>` : ''}
    <h3 class="fH3">Pagamentos</h3>${e.pagamentos.length ? `<ul class="lista">${e.pagamentos.map(p => `<li class="sl"><span>${fmtD(p.data)}<small>${FORMAS[p.forma] || ''}</small></span><b>${f.brl(p.valor)}</b></li>`).join('')}</ul>` : '<p class="vazio">Nenhum pagamento registrado.</p>'}
    <h3 class="fH3">Histórico</h3>${e.hist.length ? `<ul class="lista fHist">${e.hist.map(h => `<li class="sl"><span>${f.esc(h.campo)}${h.de !== '' && h.de != null ? `: ${f.esc(h.de)} → ${f.esc(h.para)}` : h.para ? ': ' + f.esc(h.para) : ''}<small>${new Date(h.em).toLocaleString('pt-BR')} · ${f.esc(h.quem)}</small></span></li>`).join('')}</ul>` : '<p class="vazio">Sem alterações registradas.</p>'}
    <p class="sim">Despesas não são apagadas: cancelar mantém o registro e o histórico.</p>`);
  $('gav').classList.add('larga');
}
function pagamentoEd(id) {
  const e = FN.desp.find(x => String(x.id) === String(id)); if (!e) return; const falta = CALC.r2(Number(e.prev) - CALC.pago(e));
  abrir(`<button class="x" data-a="fechar" aria-label="Fechar">✕</button><span class="st info">Registrar pagamento</span><h2>${f.esc(e.nome)}</h2><p class="sim" style="margin:0">Previsto ${f.brl(e.prev)} · já pago ${f.brl(CALC.pago(e))} · vence ${fmtD(e.venc)}</p>
    <form class="fForm" id="fPg" novalidate><input type="hidden" name="did" value="${e.id}"><div class="fF2"><label class="fF">Valor pago<input name="valor" inputmode="decimal" value="${String(falta).replace('.', ',')}"></label><label class="fF">Data<input type="date" name="data" value="${hojeS()}"></label></div>
    <label class="fF">Forma<select name="forma">${Object.entries(FORMAS).map(([k, t]) => `<option value="${k}" ${e.forma === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label><p class="erroC" role="alert"></p>
    <div class="fBt"><button class="btn pri" type="submit">Salvar pagamento</button><button class="btn" type="button" data-a="fechar">Cancelar</button></div></form>`);
}
function categoriasEd() {
  const tops = FN.cats.filter(c => !c.pai).sort((a, b) => a.ordem - b.ordem);
  const linha = (c, subs, i, n) => `<li class="fCat ${c.ativo ? '' : 'inat'}"><div class="fCr"><input data-cn="${c.id}" value="${f.esc(c.nome)}" aria-label="Nome da categoria"> ${c.pai ? '' : `<select data-ctp="${c.id}" aria-label="Tipo">${Object.entries(TIPO).map(([k, t]) => `<option value="${k}" ${c.tipo === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`}
      <span class="fCb"><button class="qi" data-fx="cmv" data-id="${c.id}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir">↑</button><button class="qi" data-fx="cmv" data-id="${c.id}" data-d="1" ${i === n - 1 ? 'disabled' : ''} aria-label="Descer">↓</button>
      <button class="qi" data-fx="cat" data-id="${c.id}">${c.ativo ? 'Inativar' : 'Reativar'}</button>${usada(c.id) ? '' : `<button class="qi" data-fx="cdel" data-id="${c.id}">Excluir</button>`}
      ${c.pai ? `<select data-cmv="${c.id}" aria-label="Mover para a categoria">${tops.map(t => `<option value="${t.id}" ${t.id === c.pai ? 'selected' : ''}>${f.esc(t.nome)}</option>`).join('')}</select>` : ''}</span></div>
      ${subs ? `<ul>${subs.map((s, j) => linha(s, null, j, subs.length)).join('')}<li><button class="qi" data-fx="csub" data-id="${c.id}">+ Subcategoria</button></li></ul>` : ''}</li>`;
  abrir(`<button class="x" data-a="fechar" aria-label="Fechar">✕</button><span class="st info">Categorias de despesa</span><h2>Categorias e subcategorias</h2>
    <p class="sim" style="margin:0">Renomeie direto no campo. Categoria com despesas não pode ser excluída, só inativada. Mudar uma subcategoria de categoria leva as despesas junto e fica no histórico.</p>
    <form class="fNC" id="fNC"><input name="nome" placeholder="Nome da nova categoria" maxlength="60" aria-label="Nome da nova categoria"><select name="tipo" aria-label="Tipo">${Object.entries(TIPO).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select><button class="btn pri sm" type="submit">+ Nova categoria</button></form>
    <ul class="fCats">${tops.map((c, i) => linha(c, FN.cats.filter(s => s.pai === c.id).sort((a, b) => a.ordem - b.ordem), i, tops.length)).join('')}</ul>`);
  $('gav').classList.add('larga');
}
function fContas() {
  const all = contas(90), flt = S.fcf2, hoje = hojeS(), em7 = CALC.iso(addD(D.agora, 7)), m = compDe(hoje);
  const vis = all.filter(e => flt === 'todas' ? true : flt === 'abertas' ? ['pendente', 'vencida', 'parcial', 'prevista'].includes(e.sit) : flt === 'vencidas' ? e.sit === 'vencida' : flt === 'pagas' ? e.sit === 'paga' : e.sit === 'prevista');
  const doMes = all.filter(e => e.comp === m && e.sit !== 'cancelada'), aPagarMes = doMes.reduce((a, e) => a + Math.max(0, Number(e.prev) - CALC.pago(e)), 0);
  const prox = all.filter(e => ['pendente', 'parcial', 'prevista'].includes(e.sit) && e.venc >= hoje && e.venc <= em7), venc = all.filter(e => e.sit === 'vencida');
  return `<div class="fks">${card('A pagar no mês', f.brl(aPagarMes), 'lar', '', 'pendente')}${card('Pago no mês', f.brl(doMes.reduce((a, e) => a + CALC.pago(e), 0)), 'pos', '', 'ok')}${card('Vencidas', f.brl(venc.reduce((a, e) => a + Number(e.prev) - CALC.pago(e), 0)), 'neg', venc.length + (venc.length === 1 ? ' conta' : ' contas'), 'alerta')}${card('Próximos 7 dias', f.brl(prox.reduce((a, e) => a + Number(e.prev) - CALC.pago(e), 0)), '', prox.length + (prox.length === 1 ? ' vencimento' : ' vencimentos'), 'neutro')}</div>
    <div class="bloco fCard"><div class="fHd"><h2>Contas a pagar <span>${all.filter(e => e.virtual).length} previsões de recorrência nos próximos 90 dias</span></h2><div class="fBt"><button class="btn pri" data-fx="irDesp">+ Registrar despesa</button></div></div>
      <div class="seg fSeg" role="group" aria-label="Situação">${[['abertas', 'Em aberto'], ['vencidas', 'Vencidas'], ['previstas', 'Previstas'], ['pagas', 'Pagas'], ['todas', 'Todas']].map(([k, t]) => `<button data-fcf="${k}" aria-pressed="${flt === k}">${t}</button>`).join('')}</div>
      ${tabContas(vis)}<p class="sim">Previsões de despesas recorrentes não contam como pagas nem entram no caixa: use "Lançar" para transformar a previsão em conta.</p></div>`;
}
function regimeEm(comp) { return FN.regimes.filter(r => r.desde <= comp).sort((a, b) => b.desde.localeCompare(a.desde))[0] || null; }
function fTributos() {
  const y = D.agora.getFullYear(), m = compDe(hojeS()), rg = regimeEm(m), ano = { ini: new Date(y, 0, 1), fim: new Date(y + 1, 0, 1), iniS: y + '-01-01', fimS: (y + 1) + '-01-01' };
  const fat = dreFin(ano, 'todas').bruta, lim = rg?.limite || null, uso = CALC.div(fat, lim);
  const comps = []; for (let c = y + '-01'; c <= m; c = CALC.addM(c, 1)) comps.push(c);
  const das = comps.map(c => ({ c, e: FN.desp.find(x => x.cat === 'das-mei' && x.comp === c && !x.cancelada) })).reverse();
  const outros = FN.desp.filter(e => !e.cancelada && tipoCat(e.cat) === 'tributo' && e.cat !== 'das-mei');
  return `<div class="fks">${card('Regime', rg ? f.esc(rg.regime) : '—', '', rg ? 'CRT ' + f.esc(rg.crt) + ' · desde ' + fmtM(rg.desde) : 'cadastre a vigência')}${card('DAS mensal', rg ? f.brl(rg.das) : '—', '', 'editável por vigência')}${card('Faturamento no ano', f.brl(fat), '', 'receita bruta registrada no painel')}${card('Uso do limite', lim ? pc1(uso) : '—', uso >= 1 ? 'neg' : uso >= 0.8 ? 'lar' : '', lim ? 'de ' + f.brl(lim) + ' em ' + y : '')}</div>
    ${lim ? `<div class="bloco fCard"><h2>Limite de faturamento do MEI <span>${y}</span></h2><div class="fLim"><i style="width:${Math.min(100, (uso || 0) * 100)}%" class="${uso >= 1 ? 'neg' : uso >= 0.8 ? 'lar' : 'pos'}"></i></div>
      <p class="sim">${f.brl(fat)} de ${f.brl(lim)}. O alerta aparece a partir de 80%. Acima do limite em até 20% há DAS complementar e mudança de regime no ano seguinte; acima de 20%, o desenquadramento é retroativo. Confirme com a contabilidade o limite de ${y + 1} antes de cadastrar a nova vigência.</p></div>` : ''}
    <div class="bloco fCard" style="margin-bottom:18px"><h2>DAS por competência</h2><div class="scroll" tabindex="0" role="region" aria-label="DAS por competência"><table class="tab fT stack"><thead><tr><th>Competência</th><th>Vencimento</th><th class="r">Valor</th><th>Situação</th><th class="r">Ações</th></tr></thead><tbody>${das.map(({ c, e }) => { const sit = e ? CALC.situacao(e, hojeS()) : null; return `<tr><td>${fmtM(c)}</td><td>${fmtD(e ? e.venc : CALC.addM(c, 1) + '-20')}</td><td class="r">${e ? f.brl(e.prev) : regimeEm(c) ? f.brl(regimeEm(c).das) : '—'}</td><td>${e ? chipS(sit) + (CALC.pago(e) ? `<small>pago em ${fmtD(e.pagamentos[e.pagamentos.length - 1].data)}</small>` : '') : '<span class="fs neutro">Não lançado</span>'}</td><td class="r fAc">${e ? (['pendente', 'vencida', 'parcial'].includes(sit) ? `<button class="btn sm" data-fx="paga" data-id="${e.id}">Pagar</button>` : '') : regimeEm(c) ? `<button class="btn sm" data-fx="lancaDas" data-c="${c}">Lançar DAS</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div></div>
    <div class="fG2 b"><div class="bloco fCard"><h2>Regime e vigências</h2><table class="tab fT"><thead><tr><th>Desde</th><th>Regime</th><th class="r">DAS</th><th class="r">Limite anual</th></tr></thead><tbody>${FN.regimes.slice().sort((a, b) => b.desde.localeCompare(a.desde)).map(r => `<tr><td>${fmtM(r.desde)}</td><td>${f.esc(r.regime)}<small>CRT ${f.esc(r.crt)}</small></td><td class="r">${f.brl(r.das)}</td><td class="r">${r.limite ? f.brl(r.limite) : '—'}</td></tr>`).join('')}</tbody></table>
        <form class="fForm fVig" id="fVig" novalidate><h3 class="fH3">Nova vigência</h3><div class="fF2"><label class="fF">A partir de<input type="month" name="desde" required></label><label class="fF">Regime<input name="regime" value="${rg ? f.esc(rg.regime) : 'MEI — SIMEI'}"></label></div><div class="fF2"><label class="fF">DAS mensal (R$)<input name="das" inputmode="decimal"></label><label class="fF">Limite anual (R$)<input name="limite" inputmode="decimal"></label></div><label class="fF">CRT<input name="crt" value="${rg ? f.esc(rg.crt) : '4'}" maxlength="2"></label><p class="erroC" role="alert"></p><button class="btn" type="submit">Salvar vigência</button></form>
        <p class="sim">Uma nova vigência vale só dali em diante; competências anteriores ficam como foram. O cadastro fiscal dos produtos (aba Fiscal) não muda aqui.</p></div>
    <div class="bloco fCard"><h2>Outros recolhimentos <span><button class="btn sm" data-fx="irDesp">+ Registrar</button></span></h2>${outros.length ? tabContas(outros.map(e => ({ ...e, sit: CALC.situacao(e, hojeS()) }))) : '<p class="vazio">Nenhum. Cadastre só com orientação da contabilidade.</p>'}
      <p class="sim">Como MEI, o painel não desconta ICMS, ISS, PIS, COFINS, IRPJ ou CSLL de cada venda: o DAS mensal já cobre o que é devido. Outros recolhimentos entram aqui quando a contabilidade indicar.</p></div></div>`;
}
function fCaixa(P) {
  const ini = FN.caixa.data ? CALC.d(FN.caixa.data) : P.ini, base = FN.caixa.saldoIni;
  const mov = (a, b) => { // entradas e saídas pagas em [a, b)
    const ent = {}, sai = { resultado: 0, retirada: 0, imobilizado: 0, caixa: 0, compras: 0 }, porF = {};
    for (const o of D.vendas) { const t = new Date(o.created_at); if (t >= a && t < b && PAGO.includes(o.status) && (S.fd === 'todas' || divDeO(o) === S.fd)) { const k = formaDe(o.payment); ent[k] = (ent[k] || 0) + valor(o); (porF[k] ||= { e: 0, s: 0 }).e += valor(o); } }
    for (const r of FN.receitas) if (r.recebido) { const t = CALC.d(r.recebido); if (t >= a && t < b && (S.fd === 'todas' || r.div === S.fd)) { ent[r.forma] = (ent[r.forma] || 0) + Number(r.valor); (porF[r.forma] ||= { e: 0, s: 0 }).e += Number(r.valor); } }
    for (const e of FN.desp) if (!e.semCaixa) for (const p of e.pagamentos) { const t = CALC.d(p.data); if (t >= a && t < b && (S.fd === 'todas' || e.div === S.fd || e.div === 'geral' || e.div === 'compartilhada')) { sai[e.nat] += Number(p.valor); (porF[p.forma] ||= { e: 0, s: 0 }).s += Number(p.valor); } }
    for (const c of E().purchases || []) { const t = CALC.d(c.purchased_on); if (t >= a && t < b) sai.compras += Number(c.total); }
    const e = Object.values(ent).reduce((x, y) => x + y, 0), s = Object.values(sai).reduce((x, y) => x + y, 0);
    return { ent, sai, e, s, porF };
  };
  const antes = P.ini > ini ? mov(ini, P.ini) : { e: 0, s: 0 }, saldoIni = base == null ? null : base + antes.e - antes.s, M = mov(P.ini > ini ? P.ini : ini, P.fim);
  const hoje = hojeS(), lim = CALC.iso(addD(D.agora, 30)), cs = contas(30);
  const aPagar = cs.filter(e => ['pendente', 'parcial', 'prevista'].includes(e.sit) && e.venc >= hoje && e.venc <= lim && !e.semCaixa).reduce((a, e) => a + Number(e.prev) - CALC.pago(e), 0);
  const vencidas = cs.filter(e => e.sit === 'vencida').reduce((a, e) => a + Number(e.prev) - CALC.pago(e), 0);
  const aRec = D.vendas.filter(o => o.status === 'recebido').reduce((a, o) => a + valor(o), 0) + FN.receitas.filter(r => !r.recebido).reduce((a, r) => a + Number(r.valor), 0);
  const atual = saldoIni == null ? null : saldoIni + M.e - M.s, proj = atual == null ? null : atual + aRec - aPagar - vencidas;
  const sem = []; for (let a = new Date(P.ini > ini ? P.ini : ini); a < P.fim && sem.length < 14; a = addD(a, 7)) { const b = new Date(Math.min(addD(a, 7), P.fim)), x = mov(a, b); sem.push({ a, b, ...x }); }
  const mx = Math.max(1, ...sem.flatMap(x => [x.e, x.s]));
  return `<div class="fks">${card('Saldo inicial', saldoIni == null ? 'informe' : f.brl(saldoIni), '', P.rot)}${card('Recebimentos confirmados', f.brl(M.e), 'pos')}${card('Pagamentos realizados', f.brl(M.s), 'neg', `compras de estoque ${f.brl(M.sai.compras)}`)}${card('Saldo atual', atual == null ? '—' : brlS(atual), atual < 0 ? 'neg' : '')}</div>
    <div class="fG2"><div class="bloco fCard"><h2>Entradas e saídas por semana</h2><div class="fBars s">${sem.map(x => `<div class="fBg"><div class="fBc"><i class="r e" style="height:${x.e / mx * 100}%" title="Entradas ${f.brl(x.e)}"></i><i class="d s" style="height:${x.s / mx * 100}%" title="Saídas ${f.brl(x.s)}"></i></div><span>${x.a.getDate()}/${x.a.getMonth() + 1}</span></div>`).join('')}</div><p class="fLeg"><span><i class="r e"></i>Entradas</span><span><i class="d s"></i>Saídas</span></p></div>
      <div class="fCol"><div class="fNavy"><span>Saldo projetado em 30 dias</span><b>${proj == null ? '—' : brlS(proj)}</b><small>Saldo atual + a receber (${f.brl(aRec)}) − contas a pagar (${f.brl(aPagar)}) − vencidas (${f.brl(vencidas)}). Valores a receber não são dinheiro disponível.</small></div>
        <form class="bloco fCard fForm" id="fSaldo" novalidate><h2>Saldo inicial</h2><div class="fF2"><label class="fF">Valor (R$)<input name="saldo" inputmode="decimal" value="${base == null ? '' : String(base).replace('.', ',')}"></label><label class="fF">Em<input type="date" name="data" value="${FN.caixa.data || ''}"></label></div><button class="btn sm" type="submit">Salvar saldo</button></form></div></div>
    <div class="fG2 b"><div class="bloco fCard"><h2>Saídas por natureza</h2><table class="tab fT"><tbody>${[['resultado', 'Despesas operacionais pagas'], ['compras', 'Compras de estoque pagas'], ['retirada', 'Retiradas do proprietário'], ['imobilizado', 'Compra de equipamentos'], ['caixa', 'Outras movimentações']].map(([k, t]) => `<tr><td>${t}</td><td class="r">${f.brl(M.sai[k])}</td></tr>`).join('')}<tr class="sub"><td>Contas a pagar em 30 dias</td><td class="r">${f.brl(aPagar)}</td></tr><tr><td>Vencidas</td><td class="r neg">${f.brl(vencidas)}</td></tr></tbody></table></div>
      <div class="bloco fCard"><h2>Por forma de pagamento</h2><table class="tab fT"><thead><tr><th>Forma</th><th class="r">Entradas</th><th class="r">Saídas</th></tr></thead><tbody>${Object.entries(M.porF).map(([k, x]) => `<tr><td>${FORMAS[k] || k}</td><td class="r">${f.brl(x.e)}</td><td class="r">${f.brl(x.s)}</td></tr>`).join('') || '<tr><td colspan="3">Sem movimentação.</td></tr>'}</tbody></table>
      <p class="sim">O fluxo de caixa usa as datas de recebimento e pagamento. A DRE usa a competência. Faturamento, lucro e dinheiro em caixa são números diferentes.</p></div></div>`;
}
const LDRE = R => [
  ['Receita bruta de vendas', R.bruta, 'b'], ['(−) Cancelamentos', -R.canc], ['(−) Descontos, cupons e estornos', -R.ded], ['Receita líquida', R.liquida, 's'],
  ['(−) Custo dos produtos vendidos', -R.cpv], ['Lucro bruto', R.lucroBruto, 's'], ['Margem bruta', R.mb, 'p'],
  ['(−) Taxas dos meios de pagamento', -R.taxas], ['(−) Outras despesas variáveis', -R.varRec], ['Margem de contribuição', R.mc, 's'],
  ['(−) Despesas fixas e operacionais', -R.fixas], ['(−) Tributos (DAS-MEI e outros)', -R.tributos], ['(±) Resultado financeiro', -R.financeiro], ['Resultado líquido', R.resultado, 's'], ['Margem líquida', R.ml, 'p']];
function fDre(P) {
  const R = dreFin(P), A = S.fcmp ? dreFin({ ini: P.antIni, fim: P.antFim, iniS: CALC.iso(P.antIni), fimS: CALC.iso(P.antFim) }) : null, la = A ? LDRE(A) : null;
  const linhas = LDRE(R), fmt = (v, t) => t === 'p' ? pc1(v) : brlS(v), pcR = (v, t) => t === 'p' ? '' : pc1(CALC.div(v, R.liquida));
  const sim = FN.dreSim || { fat: Math.round(R.liquida * 100) / 100, mc: R.mcPct != null ? Math.round(R.mcPct * 1000) / 10 : 0, lucro: FN.metas.lucro || 0 };
  const necess = CALC.fatMeta(R.fixas + R.tributos + R.financeiro, sim.lucro, (sim.mc || 0) / 100);
  return `${parcial(R)}<div class="fDre"><div class="bloco fCard fDreT" id="fDreT"><h2 class="fDh">DRE — Clube Pipoca<small>Demonstração do Resultado do Exercício · gerencial, por competência<br>Período: ${f.esc(P.rot)} · ${S.fd === 'todas' ? 'Todas as divisões' : DIVS[S.fd]}</small></h2>
      <div class="fBt fExp"><label class="sw"><input type="checkbox" data-fsel="fcmp" ${S.fcmp ? 'checked' : ''}> Comparar com o período anterior</label><button class="btn sm" data-fx="csv">CSV</button><button class="btn sm" data-fx="xls">Excel</button><button class="btn sm" data-fx="pdf">PDF</button></div>
      <div class="scroll" tabindex="0" role="region" aria-label="DRE"><table class="tab fT fDreTab"><thead><tr><th>Descrição</th><th class="r">Valor (R$)</th><th class="r">% sobre receita</th>${A ? '<th class="r">Período anterior</th><th class="r">Variação</th>' : ''}</tr></thead><tbody>${linhas.map(([n, v, t], i) => `<tr class="${t === 's' || t === 'b' ? 'sub' : ''}"><td>${n}</td><td class="r ${t === 'p' ? '' : v < -0.004 ? 'neg' : t === 's' && v > 0 ? 'pos' : ''}">${fmt(v, t)}</td><td class="r">${t === 'b' || i === 3 ? '100,0%' : pcR(v, t)}</td>${A ? `<td class="r">${fmt(la[i][1], t)}</td><td class="r">${t === 'p' ? (v != null && la[i][1] != null ? pc1(v - la[i][1]).replace('%', ' p.p.') : '—') : brlS(v - la[i][1])}</td>` : ''}</tr>`).join('')}</tbody></table></div>
      ${R.proporcional ? '<p class="sim">Período menor que um mês: despesas mensais entram proporcionais aos dias.</p>' : ''}${notaDiv(R)}<p class="sim">Compras de estoque não entram como despesa: o custo entra em cada venda. Retiradas do proprietário e compra de equipamentos ficam fora da DRE e aparecem no fluxo de caixa.</p></div>
    <div class="fCol"><div class="fG2 i"><div class="fNavy"><span>Ponto de equilíbrio</span><b>${R.pe == null ? '—' : f.brl(R.pe)}</b></div><div class="bloco fCard fMl"><span>Margem líquida</span><b class="${R.ml < 0 ? 'neg' : 'pos'}">${pc1(R.ml)}</b></div></div>
      <form class="bloco fCard fForm" id="fSimM" novalidate data-fixas="${R.fixas + R.tributos + R.financeiro}"><h2 class="fDh">Simulador de meta de lucro<small>Calcule o faturamento necessário para atingir sua meta.</small></h2>
        <label class="fF fRow">Faturamento previsto<input name="fat" inputmode="decimal" value="${String(sim.fat).replace('.', ',')}"></label>
        <label class="fF fRow">Margem de contribuição (%)<input name="mc" inputmode="decimal" value="${String(sim.mc).replace('.', ',')}"></label>
        <label class="fF fRow">Meta de lucro (R$)<input name="lucro" inputmode="decimal" value="${String(sim.lucro).replace('.', ',')}"></label>
        <div class="fNec"><span>Faturamento necessário</span><b id="fNecV" aria-live="polite">${necess == null ? '—' : f.brl(necess)}</b></div>
        <p class="sim">Despesas fixas, tributos e financeiro do período: ${f.brl(R.fixas + R.tributos + R.financeiro)}. Estimativa; não altera nenhum registro.</p></form></div></div>`;
}
function fMetas(P) {
  const R = dreFin(perFin('mes')), M = FN.metas, s = FN.sim || { fat: CALC.r2(R.liquida), pedidos: R.qtd, custoPct: R.liquida ? CALC.r2(R.cpv / R.liquida * 100) : 0, varPct: R.liquida ? CALC.r2(R.variaveis / R.liquida * 100) : 0, fixas: CALC.r2(R.fixas + R.tributos + R.financeiro), metaLucro: M.lucro || 0 };
  const X = CALC.simular(s), atual = { liquido: R.resultado, ml: R.ml, pe: R.pe };
  const prog = (rot, v, alvo, fmt, inv) => { const k = alvo ? Math.max(0, Math.min(1, (v || 0) / alvo)) : null; return `<div class="fPg"><span>${rot}</span><b>${fmt(v)}</b><small>${alvo ? `meta ${fmt(alvo)} · ${pc1(CALC.div(v, alvo))}` : 'sem meta'}</small><div class="fLim"><i class="${k >= 1 ? 'pos' : 'lar'}" style="width:${(k || 0) * 100}%"></i></div></div>`; };
  const campo = (k, rot, suf = '') => `<label class="fF">${rot}${suf}<input name="${k}" inputmode="decimal" value="${M[k] == null ? '' : String(M[k]).replace('.', ',')}"></label>`;
  return `<div class="fks">${prog('Faturamento do mês', R.liquida, M.fat, f.brl)}${prog('Lucro líquido', R.resultado, M.lucro, brlS)}${prog('Pedidos', R.qtd, M.pedidos, v => String(v ?? 0))}${prog('Ticket médio', R.ticket, M.ticket, f.brl)}</div>
    <div class="fG2"><form class="bloco fCard fForm" id="fMt" novalidate><h2>Metas da empresa <span>${fmtM(compDe(hojeS()))}</span></h2><div class="fF2">${campo('fat', 'Faturamento mensal', ' (R$)')}${campo('lucro', 'Lucro mensal', ' (R$)')}</div><div class="fF2">${campo('ml', 'Margem líquida', ' (%)')}${campo('mc', 'Margem de contribuição', ' (%)')}</div><div class="fF2">${campo('pedidos', 'Pedidos no mês')}${campo('ticket', 'Ticket médio', ' (R$)')}</div>${campo('mmin', 'Margem mínima aceitável', ' (%)')}
        <p class="sim">Margem líquida atual: ${pc1(R.ml)} (meta ${M.ml != null ? pctF(M.ml) : '—'}). Margem de contribuição atual: ${pc1(R.mcPct)}. As margens por produto e por grupo ficam em Produtos e estoque e valem sobre estas.</p><p class="erroC" role="alert"></p><button class="btn pri" type="submit">Salvar metas</button></form>
      <form class="bloco fCard fForm" id="fMd" novalidate><h2>Metas por divisão</h2><div class="scroll" tabindex="0" role="region" aria-label="Metas por divisão"><table class="tab fT fMdT"><thead><tr><th>Divisão</th><th class="r">Faturamento (R$)</th><th class="r">Lucro (R$)</th><th class="r">Realizado</th></tr></thead><tbody>${Object.entries(DIVS).map(([k, n]) => `<tr><td>${n}</td><td class="r"><input name="fat_${k}" inputmode="decimal" value="${FN.metasDiv[k]?.fat ?? ''}" aria-label="Meta de faturamento ${n}"></td><td class="r"><input name="lucro_${k}" inputmode="decimal" value="${FN.metasDiv[k]?.lucro ?? ''}" aria-label="Meta de lucro ${n}"></td><td class="r">${f.brl(R.ctx.rec[k])}</td></tr>`).join('')}</tbody></table></div>
        <h3 class="fH3">Rateio das despesas gerais</h3><label class="fF">Critério<select name="crit">${[['faturamento', 'Participação no faturamento'], ['pedidos', 'Quantidade de pedidos'], ['manual', 'Percentual definido']].map(([k, t]) => `<option value="${k}" ${FN.rateio.crit === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <div class="fF3">${Object.keys(DIVS).map(k => `<label class="fF">${{ delivery: 'Delivery', store: 'Store', eventos: 'Eventos' }[k]} %<input name="r_${k}" inputmode="decimal" value="${FN.rateio.pct[k] ?? ''}"></label>`).join('')}</div><p class="sim">Os percentuais valem só no critério "percentual definido" e somam no máximo 100%. Rateios são estimativas gerenciais; o consolidado nunca duplica despesas.</p><p class="erroC" role="alert"></p><button class="btn" type="submit">Salvar metas e rateio</button></form></div>
    <form class="bloco fCard fForm" id="fSim" novalidate><div class="fHd"><h2>Simulador financeiro <span>estimativa · não altera registros</span></h2><button class="btn sm" type="button" data-fx="simReset">Usar o mês atual</button></div>
      <div class="fSimG"><div class="fF6">${[['fat', 'Faturamento previsto (R$)'], ['pedidos', 'Pedidos estimados'], ['custoPct', 'Custos diretos (% do faturamento)'], ['varPct', 'Despesas variáveis (%)'], ['fixas', 'Despesas fixas previstas (R$)'], ['metaLucro', 'Meta de lucro líquido (R$)']].map(([k, t]) => `<label class="fF">${t}<input name="${k}" inputmode="decimal" value="${String(s[k] ?? '').replace('.', ',')}"></label>`).join('')}<div class="fF"><span>Ticket médio</span><b id="fSimT">${X.ticket == null ? '—' : f.brl(X.ticket)}</b></div></div>
      <div id="fSimR" aria-live="polite">${simTabela(s, R)}</div></div></form>`;
}
function simTabela(s, R) {
  const M = FN.metas, X = CALC.simular(s), atual = { liquido: R.resultado, ml: R.ml, pe: R.pe };
  return `<div class="scroll" tabindex="0" role="region" aria-label="Resultado da simulação"><table class="tab fT"><thead><tr><th>Projeção</th><th class="r">Simulado</th><th class="r">Mês atual</th><th class="r">Diferença</th></tr></thead><tbody>${[
        ['Total das despesas', X.despesas, R.variaveis + R.fixas + R.tributos + R.financeiro], ['Margem de contribuição', X.mc, R.mc], ['Despesa fixa por pedido', X.rateioPedido, CALC.div(R.fixas + R.tributos, R.qtd)], ['Resultado líquido', X.liquido, atual.liquido], ['Margem líquida', X.ml, atual.ml, 'p'], ['Ponto de equilíbrio', X.pe, atual.pe], ['Faturamento para a meta', X.fatMeta, CALC.fatMeta(R.fixas + R.tributos + R.financeiro, M.lucro, R.imc)], ['Pedidos para a meta', X.pedidosMeta, null, 'n']
      ].map(([n, a, b, t]) => { const fm = v => v == null ? '—' : t === 'p' ? pc1(v) : t === 'n' ? String(v) : brlS(v); return `<tr><td>${n}</td><td class="r"><b>${fm(a)}</b></td><td class="r">${fm(b)}</td><td class="r">${a == null || b == null ? '—' : t === 'p' ? pc1(a - b).replace('%', ' p.p.') : t === 'n' ? String(a - b) : brlS(a - b)}</td></tr>`; }).join('')}</tbody></table></div>`;
}
const FTR = { geral: fGeral, receitas: fReceitas, custos: fCustos, despesas: fDespesas, contas: fContas, tributos: fTributos, caixa: fCaixa, dre: fDre, metas: fMetas };
function alertasFin() {
  if (!FN.semeado) return []; const a = [], hoje = hojeS(), em3 = CALC.iso(addD(D.agora, 3)), cs = contas(10);
  const v = cs.filter(e => e.sit === 'vencida'); if (v.length) a.push(['r', `${v.length} ${v.length > 1 ? 'contas vencidas' : 'conta vencida'}`, v.map(e => e.nome).join(', '), '#financeiro']);
  const p = cs.filter(e => ['pendente', 'parcial'].includes(e.sit) && e.venc >= hoje && e.venc <= em3); if (p.length) a.push(['g', `${p.length} ${p.length > 1 ? 'contas vencem' : 'conta vence'} em até 3 dias`, p.map(e => `${e.nome} (${fmtD(e.venc)})`).join(', '), '#financeiro']);
  const R = dreFin(perFin('mes')); if (R.pe != null && R.liquida < R.pe) a.push(['g', 'Faturamento do mês abaixo do ponto de equilíbrio', `${f.brl(R.liquida)} de ${f.brl(R.pe)}`, '#financeiro']);
  if (R.pe == null && R.liquida > 0) a.push(['r', 'Margem de contribuição negativa no mês', 'custos e despesas variáveis passam da receita', '#financeiro']);
  if (R.resultado < 0) a.push(['r', 'Despesas maiores que as receitas no mês', 'resultado ' + brlS(R.resultado), '#financeiro']);
  if (FN.metas.ml != null && R.ml != null && R.ml * 100 < FN.metas.ml) a.push(['g', 'Margem líquida abaixo da meta', `${pc1(R.ml)} de ${pctF(FN.metas.ml)}`, '#financeiro']);
  const al = aumentos(); if (al.length) a.push(['g', `Custo subiu: ${al.map(x => x.nome).join(', ')}`, al.map(x => `+${pc1(x.pct)}`).join(', ') + ' na última compra', '#financeiro']);
  const pf = pendenciasFicha().filter(x => /sem quantidade|sem ingredientes/.test(x[1])); if (pf.length) a.push(['b', `${pf.length} ${pf.length > 1 ? 'fichas com ingrediente sem quantidade' : 'ficha com ingrediente sem quantidade'}`, pf.map(x => x[0]).join(', '), '#produtos']);
  const y = D.agora.getFullYear(), rg = regimeEm(compDe(hoje)); if (rg && rg.limite) { const fat = dreFin({ ini: new Date(y, 0, 1), fim: new Date(y + 1, 0, 1), iniS: y + '-01-01', fimS: (y + 1) + '-01-01' }, 'todas').bruta; if (fat >= rg.limite * 0.8) a.push(['r', 'Faturamento perto do limite do MEI', `${pc1(fat / rg.limite)} de ${f.brl(rg.limite)}`, '#financeiro']); }
  return a;
}
function exportarDre(tipo) {
  const P = perFin(), R = dreFin(P), L = LDRE(R), nome = `DRE-${P.iniS}-${S.fd}`;
  const linhas = [['Descrição', 'Valor (R$)', '% sobre receita'], ...L.map(([n, v, t]) => [n, t === 'p' ? (v == null ? '' : (v * 100).toFixed(1).replace('.', ',') + '%') : (Math.round(v * 100) / 100).toFixed(2).replace('.', ','), t === 'p' ? '' : R.liquida ? (v / R.liquida * 100).toFixed(1).replace('.', ',') + '%' : ''])];
  if (tipo === 'pdf') { document.body.classList.add('impDre'); try { window.print(); } catch (e) { toast('Impressão bloqueada nesta prévia'); } setTimeout(() => document.body.classList.remove('impDre'), 500); return; }
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const conteudo = tipo === 'csv' ? '\ufeff' + [[`Período: ${P.rot}`], ...linhas].map(r => r.map(c => /[;"\n]/.test(c) ? `"${String(c).replace(/"/g, '""')}"` : c).join(';')).join('\r\n')
    : `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="DRE"><Table>${[[`Período: ${P.rot}`], ...linhas].map(r => `<Row>${r.map(c => `<Cell><Data ss:Type="String">${esc(c)}</Data></Cell>`).join('')}</Row>`).join('')}</Table></Worksheet></Workbook>`;
  try { const b = new Blob([conteudo], { type: tipo === 'csv' ? 'text/csv;charset=utf-8' : 'application/vnd.ms-excel' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nome + (tipo === 'csv' ? '.csv' : '.xls'); document.body.appendChild(a); a.click(); a.remove(); toast('Arquivo gerado: ' + a.download + (PREVIA_FIN ? ' (a prévia pode bloquear o download)' : '')); }
  catch (e) { toast('Download bloqueado nesta prévia; no painel publicado o arquivo é baixado.'); }
}
// eventos do financeiro
function ligarFin() {
  const raiz = document.querySelector('#t-financeiro');
  raiz.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.fsel) { const k = t.dataset.fsel; S[k] = t.type === 'checkbox' ? t.checked : t.value; if (k === 'fp' && t.value === 'custom' && !S.fci) { S.fci = CALC.iso(addD(D.agora, -13)); S.fcf = hojeS(); } return financeiro(); }
    if (t.dataset.rg) { const c = t.dataset.c, v = c === 'ativo' ? t.checked : ['pct', 'fixo'].includes(c) ? num(t.value) : t.value; if (['pct', 'fixo'].includes(c) && v != null && !(v >= 0 && (c === 'fixo' || v < 50))) { toast('Confira o valor da taxa.'); return financeiro(); } const k = { nome: 'name', base: 'applies_to', pct: 'pct', fixo: 'fixed', ativo: 'active', desde: 'valid_from' }[c]; finRpc('admin_fin_fee_rule_save', { p_id: +t.dataset.rg, p_data: { [k]: v } }, 'Regra atualizada; os resultados foram recalculados'); return; }
    const fm = t.form; if (fm && (fm.getAttribute('id') === 'fNova' || fm.getAttribute('id') === 'fEd')) { if (t.name === 'div') fm.querySelector('.fRat').hidden = t.value !== 'compartilhada'; if (t.name === 'crit') fm.querySelector('.fF3').hidden = t.value !== 'manual'; if (t.name === 'rec') fm.querySelector('.fRecN').hidden = t.value !== 'personalizada'; }
  });
  raiz.addEventListener('input', e => { const fm = e.target.form; if (!fm) return;
    if (fm.getAttribute('id') === 'fSim') { const d = {}; for (const k of ['fat', 'pedidos', 'custoPct', 'varPct', 'fixas', 'metaLucro']) d[k] = num(fm.elements[k].value) || 0; FN.sim = d; const X = CALC.simular(d); $('fSimT').textContent = X.ticket == null ? '—' : f.brl(X.ticket); $('fSimR').innerHTML = simTabela(d, dreFin(perFin('mes'))); }
    if (fm.getAttribute('id') === 'fSimM') { FN.dreSim = { fat: num(fm.elements.fat.value) || 0, mc: num(fm.elements.mc.value) || 0, lucro: num(fm.elements.lucro.value) || 0 }; const v = CALC.fatMeta(Number(fm.dataset.fixas) || 0, FN.dreSim.lucro, FN.dreSim.mc / 100); $('fNecV').textContent = v == null ? '—' : f.brl(v); }
  });
  raiz.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const ds = b.dataset;
    if (ds.ft) { S.ft = ds.ft; financeiro(); const n = document.querySelector(`#finApp [data-ft="${ds.ft}"][role=tab]`); n && n.focus(); return; }
    if (ds.fdf) { S.fdf = ds.fdf; return financeiro(); }
    if (ds.fcf) { S.fcf2 = ds.fcf; return financeiro(); }
    acaoFin(b);
  });
  raiz.addEventListener('submit', e => { e.preventDefault(); submeterFin(e.target); });
  raiz.addEventListener('keydown', e => { const t = e.target; if (t.getAttribute('role') !== 'tab' || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; const i = FT.findIndex(x => x[0] === S.ft), n = FT[(i + (e.key === 'ArrowRight' ? 1 : FT.length - 1)) % FT.length][0]; S.ft = n; financeiro(); document.querySelector(`#finApp [data-ft="${n}"][role=tab]`).focus(); });
}
function manterFoco(fn) { const a = document.activeElement, nm = a && a.name, fid = a && a.form && a.form.id; a && a.blur(); fn(); if (fid && nm) { const n = document.querySelector(`#${fid} [name="${nm}"]`); n && n.focus(); } }
function acaoFin(b) {
  const ds = b.dataset, fx = ds.fx; if (!fx) return;
  if (fx === 'foca' || fx === 'irDesp') { if (fx === 'irDesp') { S.ft = 'despesas'; financeiro(); } const n = document.querySelector('#fNova [name=nome]'); n && (n.scrollIntoView({ block: 'center' }), n.focus()); return; }
  if (fx === 'limpa') { b.form.reset(); b.form.querySelector('.erroC').textContent = ''; return; }
  if (fx === 'cats') return categoriasEd();
  if (fx === 'edita') return despesaEd(ds.id);
  if (fx === 'paga') return pagamentoEd(ds.id);
  if (fx === 'lanca') { const v = contas(90).find(x => x.id === ds.id); if (!v) return; b.disabled = true; return finRpc('admin_fin_expense_save', { p_id: null, p_data: { name: v.nome, category_id: v.cat, amount_planned: v.prev, due_date: v.venc, competence: v.comp, division: v.div, allocation: v.div === 'compartilhada' ? v.rat : null, recurrence: v.rec, recurrence_months: v.recN, description: v.desc, supplier: v.forn, payment_method: v.forma, nature: v.nat, notes: v.obs, series_id: v.serie } }, 'Previsão lançada como conta a pagar'); }
  if (fx === 'lancaDas') { const c = ds.c, rg = regimeEm(c); b.disabled = true; return finRpc('admin_fin_expense_save', { p_id: null, p_data: { name: 'DAS-MEI', category_id: 'das-mei', amount_planned: rg.das, competence: c, due_date: CALC.addM(c, 1) + '-20', recurrence: 'mensal', payment_method: 'boleto' } }, 'DAS lançado'); }
  if (fx === 'novaRegra') { b.disabled = true; return finRpc('admin_fin_fee_rule_save', { p_id: null, p_data: { name: 'Nova regra', applies_to: 'todas', valid_from: hojeS() } }, 'Regra criada desativada: preencha e marque "Ativa"'); }
  if (fx === 'novaRec') return receitaEd();
  if (fx === 'simReset') { FN.sim = null; return financeiro(); }
  if (['csv', 'xls', 'pdf'].includes(fx)) return exportarDre(fx);
}
function submeterFin(fm) {
  const F = fm.elements, id = fm.getAttribute('id'), erro = t => { const p = fm.querySelector('.erroC'); if (p) p.textContent = t; };
  if (id === 'fNova' || id === 'fEd') return salvarDesp(fm);
  if (id === 'fPg') { const e = FN.desp.find(x => String(x.id) === F.did.value), v = num(F.valor.value); if (!(v > 0)) return erro('Informe o valor pago.'); if (v > Number(e.prev) - CALC.pago(e) + 0.005) return erro('O valor passa do que falta pagar.');
    return finRpc('admin_fin_payment_add', { p_expense: e.id, p_data: { amount: v, paid_on: F.data.value || hojeS(), method: F.forma.value } }, r => r.paid ? 'Conta paga' : 'Pagamento parcial registrado', () => fechar()); }
  if (id === 'fNC') { const n = F.nome.value.trim(); if (n.length < 2) return toast('Informe o nome da categoria.'); return finRpc('admin_fin_category_save', { p_id: null, p_data: { name: n, kind: F.tipo.value } }, 'Categoria criada', () => categoriasEd()); }
  if (id === 'fVig') { const d = F.desde.value, das = num(F.das.value), lim = num(F.limite.value); if (!d) return erro('Informe o mês de início.'); if (!(das >= 0)) return erro('Informe o valor do DAS.'); if (FN.regimes.some(r => r.desde === d)) return erro('Já existe uma vigência nesse mês.');
    return finRpc('admin_fin_regime_add', { p_data: { valid_from: d, regime: F.regime.value.trim(), crt: F.crt.value.trim(), das_amount: das, annual_limit: lim } }, 'Vigência salva; competências anteriores não mudam'); }
  if (id === 'fSaldo') { const v = num(F.saldo.value); if (v == null || !F.data.value) return toast('Informe o saldo e a data.'); document.activeElement.blur(); return finRpc('admin_fin_cash_save', { p_amount: v, p_on: F.data.value }, 'Saldo inicial salvo'); }
  if (id === 'fMt') { const M = {}; for (const k of ['fat', 'lucro', 'ml', 'mc', 'pedidos', 'ticket', 'mmin']) { const v = num(F[k].value); if (v != null && !(v >= 0) && k !== 'lucro') return erro('Use números positivos.'); if (['ml', 'mc', 'mmin'].includes(k) && v != null && v >= 100) return erro('Margens abaixo de 100%.'); M[k] = v; }
    document.activeElement.blur(); return finRpc('admin_fin_goals_save', { p_data: { goals: { empresa: { revenue: M.fat, profit: M.lucro, net_margin: M.ml, contribution_margin: M.mc, min_margin: M.mmin, orders: M.pedidos, ticket: M.ticket } } } }, 'Metas salvas'); }
  if (id === 'fMd') { const pct = {}, goals = {}; for (const k of Object.keys(DIVS)) { pct[k] = num(F['r_' + k].value) || 0; goals[k] = { revenue: num(F['fat_' + k].value), profit: num(F['lucro_' + k].value) }; } if (F.crit.value === 'manual' && !CALC.rateioOk(pct).ok) return erro('O rateio passa de 100%.');
    document.activeElement.blur(); return finRpc('admin_fin_goals_save', { p_data: { goals, allocation: { crit: F.crit.value, pct } } }, 'Metas por divisão e rateio salvos'); }
  if (id === 'fRec') { const v = num(F.valor.value); if (F.desc.value.trim().length < 2 || !(v > 0) || !F.data.value) return erro('Informe descrição, valor e data.');
    return finRpc('admin_fin_revenue_save', { p_data: { description: F.desc.value.trim(), division: F.div.value, amount: v, occurred_on: F.data.value, received_on: F.recebido.checked ? F.data.value : null, method: F.forma.value } }, 'Receita registrada', () => fechar()); }
}
function receitaEd() {
  abrir(`<button class="x" data-a="fechar" aria-label="Fechar">✕</button><span class="st info">Receita à parte</span><h2>Registrar receita</h2><p class="sim" style="margin:0">Para vendas fora da loja virtual, como contratos de Tonico Pipoqueiro — Eventos.</p>
    <form class="fForm" id="fRec" novalidate><label class="fF">Descrição<input name="desc" maxlength="80"></label><div class="fF2"><label class="fF">Valor (R$)<input name="valor" inputmode="decimal"></label><label class="fF">Data<input type="date" name="data" value="${hojeS()}"></label></div>
    <div class="fF2"><label class="fF">Divisão<select name="div">${Object.entries(DIVS).map(([k, n]) => `<option value="${k}" ${k === 'eventos' ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="fF">Forma<select name="forma">${Object.entries(FORMAS).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label></div>
    <label class="sw"><input type="checkbox" name="recebido" checked> Já recebido</label><p class="erroC" role="alert"></p><div class="fBt"><button class="btn pri" type="submit">Salvar receita</button><button class="btn" type="button" data-a="fechar">Cancelar</button></div></form>`);
}
// gaveta: categorias e formulários que abrem nela
function ligarGavFin() {
  const g = $('gav'), reabre = () => categoriasEd();
  g.addEventListener('submit', e => { if (['fEd', 'fPg', 'fNC', 'fRec'].includes(e.target.getAttribute('id'))) { e.preventDefault(); submeterFin(e.target); } });
  g.addEventListener('click', e => { const b = e.target.closest('button[data-fx]'); if (!b) return; const ds = b.dataset;
    if (ds.fx === 'fechar') return fechar();
    if (ds.fx === 'paga') return pagamentoEd(ds.id);
    if (ds.fx === 'cancela') { if (!b.dataset.ok) { b.dataset.ok = 1; b.classList.add('pri'); b.textContent = 'Confirmar cancelamento'; return; } b.disabled = true; return finRpc('admin_fin_expense_cancel', { p_id: Number(ds.id) }, 'Despesa cancelada; o registro e o histórico ficam guardados', () => fechar()); }
    if (ds.fx === 'cmv') { b.disabled = true; return finRpc('admin_fin_category_move', { p_id: ds.id, p_dir: +ds.d }, null, reabre); }
    if (ds.fx === 'cat') { const c = catF(ds.id); b.disabled = true; return finRpc('admin_fin_category_save', { p_id: c.id, p_data: { active: !c.ativo } }, c.ativo ? 'Categoria inativada; as despesas continuam no histórico' : 'Categoria reativada', reabre); }
    if (ds.fx === 'cdel') { const c = catF(ds.id); if (usada(c.id)) return toast('Tem despesas ligadas: só é possível inativar.'); if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Excluir?'; b.classList.add('conf'); return; } b.disabled = true; return finRpc('admin_fin_category_delete', { p_id: c.id }, 'Categoria excluída', reabre); }
    if (ds.fx === 'csub') { let n = 'Nova subcategoria', i = 2; while (FN.cats.some(c => c.pai === ds.id && c.nome.toLowerCase() === n.toLowerCase())) n = 'Nova subcategoria ' + i++; b.disabled = true;
      return finRpc('admin_fin_category_save', { p_id: null, p_data: { name: n, parent_id: ds.id } }, 'Subcategoria criada: digite o nome', r => { reabre(); const x = r && g.querySelector(`[data-cn="${r.id}"]`); x && (x.focus(), x.select()); }); }
  });
  g.addEventListener('click', e => { const b = e.target.closest('button[data-dm]'); if (!b || !fichaEd) return; fichaEd.dm[b.dataset.dm] = b.dataset.v; if (b.dataset.dm === 'v') fichaEd.dm.preco = null; $('fDem').innerHTML = demoFicha(); const n = $('fDem').querySelector(`[data-dm="${b.dataset.dm}"][data-v="${b.dataset.v}"]`); n && n.focus(); });
  g.addEventListener('input', e => { const t = e.target; if (!t.dataset.dmi || !fichaEd) return; const v = num(t.value); fichaEd.dm[t.dataset.dmi] = v == null || !(v > 0) ? null : t.dataset.dmi === 'qtd' ? Math.round(v) : v; const k = t.dataset.dmi, pos = t.selectionStart; $('fDem').innerHTML = demoFicha(); const n = $('fDem').querySelector(`[data-dmi="${k}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} } });
  g.addEventListener('change', e => { const t = e.target;
    if (t.dataset.cn) { const c = catF(t.dataset.cn), v = t.value.trim(); if (v.length < 2) { t.value = c.nome; return toast('Nome muito curto.'); } return finRpc('admin_fin_category_save', { p_id: c.id, p_data: { name: v } }, 'Categoria renomeada', reabre); }
    if (t.dataset.ctp) return finRpc('admin_fin_category_save', { p_id: t.dataset.ctp, p_data: { kind: t.value } }, 'Tipo da categoria alterado', reabre);
    if (t.dataset.cmv) { const n = FN.desp.filter(x => x.cat === t.dataset.cmv).length; return finRpc('admin_fin_category_save', { p_id: t.dataset.cmv, p_data: { parent_id: t.value } }, `Subcategoria transferida${n ? ` com ${n} ${n > 1 ? 'despesas' : 'despesa'}` : ''}`, reabre); }
    const fm = t.form; if (fm && fm.getAttribute('id') === 'fEd') { if (t.name === 'div') fm.querySelector('.fRat').hidden = t.value !== 'compartilhada'; if (t.name === 'crit') fm.querySelector('.fF3').hidden = t.value !== 'manual'; if (t.name === 'rec') fm.querySelector('.fRecN').hidden = t.value !== 'personalizada'; }
  });
}
/* ---------- demonstrativo de rentabilidade (ficha e pedido) ---------- */
const UNI = { g: 'g', kg: 'kg', ml: 'ml', L: 'L', un: 'un.' };
function demoLinhas(p, flv, variacao, modo) {
  // linhas de custo da ficha em edição, por sabor; + queijo; + adicional; + materiais por pedido (venda de 1 item)
  const L = [], pend = [], add = (nome, v, grupo) => { if (v == null) pend.push(nome); L.push({ nome, v, grupo }); };
  const temFicha = fichaEd.linhas.length || p.flavor_ok;
  if (temFicha) for (const l of fichaEd.linhas) { if (l.flv !== '*' && l.flv !== flv) continue; const it = sitem(l.id), cu = custoFicha(l.id), fa = fator(l.u, it), q = Number(l.q) || 0, nome = `${it.name} — ${f.n(q)} ${UN[l.u] || l.u}`; if (!(q > 0)) { pend.push(it.name + ' sem quantidade'); L.push({ nome, v: null, grupo: grupoCusto(it) }); continue; } add(nome, cu == null || fa == null ? null : q * fa * cu, it.kind === 'insumo' ? 'ing' : it.kind === 'embalagem' ? 'emb' : 'mat'); }
  else add('Custo de compra (custo médio)', p.cost == null ? null : Number(p.cost), 'ing');
  if (p.flavor_ok && !fichaEd.linhas.some(l => sitem(l.id)?.kind === 'insumo')) pend.push('ficha sem ingredientes');
  const qj = sitem('queijo'), vq = custoFicha('queijo');
  if (variacao !== 'sem' && p.cheese_free_grams) add(`Queijo — ${p.cheese_free_grams} g`, qj && vq != null ? p.cheese_free_grams * (fator('g', qj) || 0.001) * vq : null, 'ing');
  const adic = prod('adicional-queijo');
  if (variacao === 'adic' && adic) { const c = custoUnit('adicional-queijo', false); add(`Queijo adicional — ${adic.cheese_free_grams || 100} g`, c.pend.length ? null : c.prod + c.emb, 'ing'); }
  const ped = custoPedido(modo); for (const x of (E().order_materials || []).filter(x => x.mode === 'todos' || x.mode === (modo === 'Entrega' ? 'entrega' : 'retirada'))) { const it = sitem(x.item_id); if (it) add(`${it.name} (por pedido)`, it.avg_cost == null ? null : Number(x.qty) * Number(it.avg_cost), 'mat'); }
  return { L, pend: [...new Set(pend)], ped };
}
function rateioUnit(preco) { // despesas fixas e tributos do mês repartidas pelo critério do rateio
  const R = dreFin(perFin('mes'), 'todas'), fixas = R.fixas + R.tributos + R.financeiro, dm = fichaEd.dm;
  if (FN.rateio.crit === 'pedidos') { const vendidos = Object.values(E().sold_30d || {}).reduce((a, b) => a + Number(b || 0), 0), qtd = dm.qtd ?? (vendidos || null); return { fixas, base: qtd, v: qtd ? fixas / qtd : null, txt: `${f.brl(fixas)} ÷ ${qtd ?? '—'} vendas estimadas no mês`, campo: ['qtd', 'Vendas estimadas no mês', qtd] }; }
  const fat = dm.fat ?? (FN.metas.fat || R.liquida || null); return { fixas, base: fat, v: fat ? preco * fixas / fat : null, txt: `${f.brl(fixas)} sobre ${fat ? f.brl(fat) : '—'} de faturamento previsto no mês (${fat ? pc1(fixas / fat) : '—'} de cada venda)`, campo: ['fat', 'Faturamento previsto no mês (R$)', fat] };
}
function demoFicha() {
  const p = prod(fichaEd.pid), dm = fichaEd.dm ||= { flv: (E().flavors || [])[0]?.id || null, v: 'sem', fp: 'pix', modo: 'Entrega', preco: null, qtd: null };
  const adic = prod('adicional-queijo'), precoReal = Number(p.price) + (dm.v === 'adic' && adic ? Number(adic.price) : 0), preco = dm.preco ?? precoReal;
  const { L, pend } = demoLinhas(p, dm.flv, p.cheese_free_grams ? dm.v : 'sem', dm.modo), custo = L.reduce((a, l) => a + (l.v || 0), 0);
  const regs = FN.regras.filter(r => r.ativo && (r.base === dm.fp || r.base === 'todas' || (r.base === 'entrega' && dm.modo === 'Entrega') || (r.base === 'retirada' && dm.modo !== 'Entrega')));
  const temTaxa = regs.some(r => r.base === dm.fp), tPct = regs.reduce((a, r) => a + (Number(r.pct) || 0), 0), tFix = regs.reduce((a, r) => a + (Number(r.fixo) || 0), 0);
  const ru = rateioUnit(preco), rateio = ru.v || 0, X = CALC.demo({ preco, custo, taxaPct: tPct, taxaFixa: tFix, rateio, parcial: pend.length > 0 });
  const mt = meta(p, dm.v !== 'sem'), sug = pend.length ? null : CALC.sugerido(custo, mt.desejada), sabores = p.flavor_ok ? (E().flavors || []) : [];
  const g = k => L.filter(l => l.grupo === k).reduce((a, l) => a + (l.v || 0), 0), par = pend.length > 0;
  const seg = (k, ops) => `<div class="seg fSeg" role="group">${ops.map(([v, t]) => `<button type="button" data-dm="${k}" data-v="${v}" aria-pressed="${dm[k] === v}">${t}</button>`).join('')}</div>`;
  const bar = X.barra, w = v => (Math.max(0, v) * 100).toFixed(1) + '%';
  return `<div class="dmCtl">${sabores.length ? `<div><span>Sabor</span>${seg('flv', sabores.map(s => [s.id, s.name.replace(/\s*\(.*\)$/, '')]))}</div>` : ''}
      ${p.cheese_free_grams ? `<div><span>Variação</span>${seg('v', [['sem', 'Sem queijo'], ['com', 'Com queijo incluso'], ...(adic ? [['adic', 'Com queijo adicional']] : [])])}</div>` : ''}
      <div><span>Pagamento</span>${seg('fp', [['pix', 'Pix'], ['debito', 'Débito'], ['credito', 'Crédito']])}</div><div><span>Pedido</span>${seg('modo', [['Entrega', 'Entrega'], ['Retirada na loja', 'Retirada']])}</div>
      <div class="dmIn"><label>Preço simulado (R$)<input data-dmi="preco" inputmode="decimal" value="${dm.preco == null ? '' : String(dm.preco).replace('.', ',')}" placeholder="${String(precoReal.toFixed(2)).replace('.', ',')}"></label><label>${ru.campo[1]}<input data-dmi="${ru.campo[0]}" inputmode="decimal" value="${dm[ru.campo[0]] == null ? '' : String(dm[ru.campo[0]]).replace('.', ',')}" placeholder="${ru.campo[2] == null ? '—' : String(Math.round(ru.campo[2] * 100) / 100).replace('.', ',')}"></label>
        <button type="button" class="btn sm" data-a="dmSim" ${sug == null ? 'disabled' : ''}>Simular preço sugerido</button></div></div>
    <article class="dm" aria-label="Demonstrativo de rentabilidade">
      <h3>Demonstrativo de rentabilidade</h3><p class="dmSub">Simulação de uma venda${dm.preco != null && Math.abs(dm.preco - precoReal) > 0.004 ? ' com preço simulado' : ''} — ${par ? 'custo parcial' : 'valores estimados'}</p>
      <div class="dmCab">${imgDe(p) ? `<img src="${f.esc(imgDe(p))}" alt="" width="84" height="84">` : '<span class="dmImg"></span>'}<div><b>${f.esc(p.name)}${dm.v === 'com' ? ' com queijo' : dm.v === 'adic' ? ' com queijo adicional' : ''}</b><small>${[p.size, sabores.find(s => s.id === dm.flv)?.name?.replace(/\s*\(.*\)$/, ''), dm.v === 'sem' && p.cheese_free_grams ? 'sem queijo' : null].filter(Boolean).map(f.esc).join(' · ')}</small><strong>${f.brl(preco)}</strong></div></div>
      <dl class="dmL">${L.map(l => `<div><dt>${f.esc(l.nome)}</dt><dd>${l.v == null ? '<span class="fs neutro">pendente</span>' : f.brl(l.v)}</dd></div>`).join('')}</dl>
      <p class="dmG">Ingredientes ${f.brl(g('ing'))} · Embalagens ${f.brl(g('emb'))} · Materiais ${f.brl(g('mat'))}</p>
      <dl class="dmL t"><div class="b"><dt>Custo direto total</dt><dd>${f.brl(custo)}${par ? ' <small>parcial</small>' : ''}</dd></div><div class="b v"><dt>Lucro bruto</dt><dd>${par ? '—' : brlS(X.lucroBruto)}</dd></div><div><dt>Margem bruta</dt><dd><span class="fs ${par ? 'neutro' : X.mb < 0 ? 'alerta' : mt.desejada != null && X.mb * 100 >= mt.desejada ? 'ok' : mt.minima != null && X.mb * 100 < mt.minima ? 'alerta' : 'pendente'}">${par ? 'pendente' : pc1(X.mb)}</span></dd></div></dl>
      <dl class="dmL t"><div><dt>Taxa de pagamento — ${temTaxa ? pct2(tPct) + (tFix ? ' + ' + f.brl(tFix) : '') : 'sem regra'}</dt><dd>${temTaxa ? '− ' + f.brl(X.taxa) : '<span class="fs neutro">cadastre</span>'}</dd></div><div><dt>Outras despesas variáveis</dt><dd>− ${f.brl(X.outras)}</dd></div><div class="b"><dt>Margem de contribuição</dt><dd>${par ? '—' : brlS(X.mc)}</dd></div><div><dt>Rateio de despesas mensais estimado</dt><dd>${ru.v != null ? '− ' + f.brl(rateio) : '—'}</dd></div></dl>
      ${par ? `<div class="dmNav cinza"><span>Custo parcial — margem pendente de validação</span><small>${f.esc(pend.join(', '))}</small></div>`
        : `<div class="dmNav ${X.liquido < 0 ? 'neg' : ''}"><span>${X.liquido < 0 ? 'Prejuízo estimado nesta venda' : 'Lucro líquido estimado nesta venda'}</span><b>${brlS(X.liquido)}</b><small>Margem líquida estimada: ${pc1(X.ml)}</small></div>
      <div class="dmBar" role="img" aria-label="${bar.prejuizo ? `Custos ${pc1(bar.prod)} e despesas ${pc1(bar.desp)} do total gasto; faltam ${f.brl(bar.falta)} para cobrir` : `Produção ${pc1(bar.prod)}, despesas ${pc1(bar.desp)}, lucro ${pc1(bar.lucro)}`}"><i class="p" style="width:${w(bar.prod)}"></i><i class="d" style="width:${w(bar.desp)}"></i>${bar.prejuizo ? '' : `<i class="l" style="width:${w(bar.lucro)}"></i>`}</div>
      <p class="dmLeg"><span><i class="p"></i>Produção: ${pc1(bar.prod)}</span><span><i class="d"></i>Despesas: ${pc1(bar.desp)}</span>${bar.prejuizo ? `<span class="neg">${ic('alerta', 14)} Prejuízo: custos e despesas passam o preço em ${f.brl(bar.falta)}</span>` : `<span><i class="l"></i>Lucro: ${pc1(bar.lucro)}</span>`}</p>`}
    </article>
    <p class="sim">Estimativa por unidade: não é lucro apurado. Taxas pelas regras do Financeiro; rateio pelo critério de Metas e simulador: ${f.esc(ru.txt)}. Materiais por pedido contam numa venda de 1 item; num pedido com mais itens o custo se divide.</p>
    ${sug != null ? `<p class="sim">Preço sugerido para a margem desejada de ${pctF(mt.desejada)}: <b>${f.brl(sug)}</b>. "Simular" só muda o preço simulado; o preço da loja muda apenas por "Aplicar preço sugerido", com confirmação.</p>` : ''}`;
}
function rentPedido(code) {
  const o = D.vendas.find(x => x.code === code); if (!o) return toast('Pedido fora do período carregado.');
  const linhas = (o.items || []).map(l => { const c = custoLinha(l); return { nome: `${l.quantity}× ${l.name || l.product_id}${l.flavor?.name ? ' · ' + l.flavor.name : ''}${l.with_cheese ? ' · com queijo' : ''}`, v: c.prod + c.emb, pend: c.pend }; });
  const cp = custoPedido(o.mode), custo = linhas.reduce((a, l) => a + l.v, 0) + cp.emb, pend = [...new Set([...linhas.flatMap(l => l.pend), ...cp.pend])];
  const t = taxasPedido(o), R = dreFin(perFin('mes'), 'todas'), rat = R.qtd ? (R.fixas + R.tributos + R.financeiro) / R.qtd : 0, X = CALC.demo({ preco: valor(o), custo, taxaFixa: t.v, rateio: rat });
  abrir(`<button class="x" data-a="fechar" aria-label="Fechar">✕</button><span class="st info">Rentabilidade do pedido</span><h2>Pedido ${f.esc(o.code)}</h2><p class="sim" style="margin:0">${new Date(o.created_at).toLocaleString('pt-BR')} · ${f.esc(o.payment)} · ${o.mode === 'Entrega' ? 'Delivery' : 'Store'}</p>
    <article class="dm"><dl class="dmL">${linhas.map(l => `<div><dt>${f.esc(l.nome)}</dt><dd>${l.pend.length ? '<span class="fs neutro">parcial</span> ' : ''}${f.brl(l.v)}</dd></div>`).join('')}${cp.itens.length ? `<div><dt>Materiais por pedido (${f.esc(cp.itens.join(', '))})</dt><dd>${f.brl(cp.emb)}</dd></div>` : ''}</dl>
    <dl class="dmL t"><div class="b"><dt>Valor do pedido</dt><dd>${f.brl(valor(o))}</dd></div><div class="b"><dt>Custo direto total</dt><dd>${f.brl(custo)}</dd></div><div class="b v"><dt>Lucro bruto</dt><dd>${brlS(X.lucroBruto)} · ${pc1(X.mb)}</dd></div><div><dt>Taxa de pagamento</dt><dd>${t.pend ? '<span class="fs neutro">sem regra</span>' : '− ' + f.brl(t.v)}</dd></div><div class="b"><dt>Margem de contribuição</dt><dd>${brlS(X.mc)}</dd></div><div><dt>Rateio estimado por pedido</dt><dd>− ${f.brl(rat)}</dd></div></dl>
    ${pend.length ? `<div class="dmNav cinza"><span>Custo parcial — margem pendente de validação</span><small>${f.esc(pend.join(', '))}</small></div>` : `<div class="dmNav ${X.liquido < 0 ? 'neg' : ''}"><span>Resultado estimado do pedido</span><b>${brlS(X.liquido)}</b><small>Margem líquida estimada: ${pc1(X.ml)}</small></div>`}</article>
    <p class="sim">Nesta prévia o custo vem do custo médio atual. No sistema publicado, o pedido guarda o custo de cada material no momento da confirmação do pagamento, e esse custo não muda depois.</p>`);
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
    <div id="fDem">${demoFicha()}</div>
    <div class="ac"><button class="btn pri" data-a="fsalva" data-p="${pid}">Salvar ficha e margens</button><button class="btn" data-a="fechar">Cancelar</button></div>`);
  $('gav').classList.add('larga');
}
const custoFicha = k => fichaEd && fichaEd.custos[k] !== undefined ? fichaEd.custos[k] : custoDe(sitem(k));
// custo pela ficha em edição: sabor flv (null = só comum)
function custoEd(flv, comQueijo) {
  const p = prod(fichaEd.pid); let c = 0, pend = [];
  if (!fichaEd.linhas.length && !p.flavor_ok) return { total: p.cost == null ? 0 : Number(p.cost), pend: p.cost == null ? [nomeP(p)] : [] };
  for (const l of fichaEd.linhas) { if (l.flv !== '*' && l.flv !== flv) continue; const it = sitem(l.id), v = custoFicha(l.id), fa = fator(l.u, it); if (!(Number(l.q) > 0)) pend.push(it.name + ' sem quantidade'); else if (v == null) pend.push(it.name); else c += (Number(l.q) || 0) * (fa || 0) * v; }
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
  for (const l of fichaEd.linhas) { const it = sitem(l.id), fa = fator(l.u, it), q = Number(l.q); if (!Number.isFinite(q) || q < 0 || fa == null) return toast('Confira as quantidades e unidades da ficha.'); if (q === 0) return toast(`${it.name} está sem quantidade: informe a quantidade ou tire da ficha (✕).`); if (q > 0) out.push({ item_id: l.id, flavor: l.flv, qty: String(Math.round(q * fa * 1e6) / 1e6), unit_used: l.u }); }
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
  if (a === 'dmSim') { const p = prod(fichaEd.pid), mt = meta(p, fichaEd.dm.v !== 'sem'), { L, pend } = demoLinhas(p, fichaEd.dm.flv, p.cheese_free_grams ? fichaEd.dm.v : 'sem', fichaEd.dm.modo), s = pend.length ? null : CALC.sugerido(L.reduce((x, l) => x + (l.v || 0), 0), mt.desejada); if (s != null) { fichaEd.dm.preco = Math.round(s * 100) / 100; $('fDem').innerHTML = demoFicha(); toast('Preço simulado: ' + f.brl(fichaEd.dm.preco) + '. O preço da loja não mudou.'); } return; }
  if (a === 'rentPed') return rentPedido(b.dataset.c);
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
  $('fVar').innerHTML = varFicha(); if ($('fDem')) $('fDem').innerHTML = demoFicha();
  if ($('fDem')) $('fDem').innerHTML = demoFicha();
  if (!i.dataset.pm) $('fPre').innerHTML = precoFicha(); else { const pos = i.dataset.pm + i.dataset.k; $('fPre').innerHTML = precoFicha(); const n = $('fPre').querySelector(`[data-pm="${i.dataset.pm}"][data-k="${i.dataset.k}"]`); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }
});
$('gav').addEventListener('change', e => {
  const i = e.target;
  if (i.id === 'fAdd' && i.value) { const it = sitem(i.value); fichaEd.linhas.push({ id: it.id, flv: '*', u: unFicha(it), q: 0 }); fichaTec(fichaEd.pid, true); const n = $('gav').querySelector(`[data-fq="${fichaEd.linhas.length - 1}"]`); n && n.focus(); return; }
  if (fichaEd && i.dataset.fu !== undefined) { const l = fichaEd.linhas[+i.dataset.fu], it = sitem(l.id), a = fator(l.u, it), b = fator(i.value, it); if (a && b) l.q = Math.round(l.q * a / b * 1e6) / 1e6; l.u = i.value; return fichaTec(fichaEd.pid, true); }
  if (fichaEd && i.dataset.fl !== undefined) { fichaEd.linhas[+i.dataset.fl].flv = i.value; $('fVar').innerHTML = varFicha(); $('fPre').innerHTML = precoFicha(); if ($('fDem')) $('fDem').innerHTML = demoFicha(); return; }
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
ligarFin(); ligarGavFin();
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
  const [s, v, c, fn] = await Promise.allSettled([rpc('admin_stock'), rpc('admin_sales', { p_days: 400 }), rpc('admin_catalog'), carregarFin()]);
  if (fn.status === 'rejected' && fn.reason instanceof ErroSenha) return sairPorSenha(fn.reason.message);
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
