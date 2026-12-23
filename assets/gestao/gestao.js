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
const COR = { delivery: 'var(--dlv)', store: 'var(--gold)' };
const ART = { delivery: 'o Delivery', store: 'a Store' };
const TIT = { painel: 'Visão geral', vendas: 'Vendas e desempenho', pedidos: 'Central de pedidos', financeiro: 'Financeiro e rentabilidade', fiscal: 'Fiscal', produtos: 'Produtos, custos e estoque', compras: 'Compras e entradas', relatorios: 'Relatórios' };
const SUBT = { pedidos: 'Acompanhe e gerencie os pedidos em tempo real, do recebimento à conclusão.', vendas: 'Receita, pedidos e produtos do período, por divisão. Só pedidos com pagamento confirmado.' };
const COLS = [['Novos', ['recebido']], ['Em preparo', ['aceito', 'preparando']], ['Prontos', ['pronto']], ['A caminho', ['a_caminho']]];
const FLUXO = { entrega: ['recebido', 'aceito', 'preparando', 'pronto', 'a_caminho', 'entregue'], retirada: ['recebido', 'aceito', 'preparando', 'pronto', 'entregue'] };
const ROT = { recebido: 'Aguardando pagamento', aceito: 'Pagamento confirmado', preparando: 'Preparando', pronto: 'Pronto', a_caminho: 'A caminho', entregue: 'Entregue', cancelado: 'Cancelado' };
const PAGO = ['aceito', 'preparando', 'pronto', 'a_caminho', 'entregue'];
const rotulo = p => p.status === 'entregue' && p.modo === 'retirada' ? 'Retirado' : p.status === 'pronto' ? (p.modo === 'retirada' ? 'Pronto para retirar' : 'Pronto! Peça o Uber') : ROT[p.status] || p.status;
const ACAO = { recebido: 'Confirmar pagamento', aceito: 'Começar preparo', preparando: 'Marcar como pronto', a_caminho: 'Confirmar entrega' };
const acao = p => p.status === 'pronto' ? (p.modo === 'entrega' ? 'Uber retirou o pedido' : 'Cliente retirou') : ACAO[p.status] || '';
const proximo = p => { const fl = FLUXO[p.modo]; const i = fl.indexOf(p.status); return i >= 0 && i < fl.length - 1 ? fl[i + 1] : null; };
const fim = p => ['entregue', 'cancelado'].includes(p.status);
const S = { per: '30d', div: 'todas', ci: '', cf: '', modo: 'todos', col: 0, pct: false, cat: 'Todas', busca: '', pdBusca: '', sel: null, evp: null, recem: null, prep: {} };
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
    sub: o.subtotal != null ? Number(o.subtotal) : null, desc: Number(o.discount) || 0, itens: (o.items || []).map(l => ({ q: l.quantity, nome: l.name, sabor: detalhe(l), preco: l.price, pid: l.product_id })), total: o.total != null ? Number(o.total) : totalItens(o.items) };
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
    for (const l of fi) { const it = sitem(l.item_id); if (!it) continue; if (!(Number(l.qty) > 0)) { r.pend.push(it.name + ' sem quantidade'); continue; } if (it.avg_cost == null || !(Number(it.avg_cost) > 0)) { r.pend.push(it.name); continue; } r[grupoCusto(it)] += Number(l.qty) * Number(it.avg_cost); }
    if (p.flavor_ok && !ficha(pid).some(l => sitem(l.item_id)?.kind === 'insumo')) r.pend.push('ficha sem ingredientes');
  } else if (p.cost != null && Number(p.cost) > 0) r.prod += Number(p.cost); else r.pend.push(nomeP(p));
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
  const hoje = dia0(D.agora), amanha = addD(hoje, 1), ant = (ini, fim) => { const n = Math.round((fim - ini) / 864e5); return { ini, fim, antIni: addD(ini, -n), antFim: ini }; };
  if (per === 'hoje') return ant(hoje, amanha);
  if (per === 'ontem') return ant(addD(hoje, -1), hoje);
  if (per === '7d') return ant(addD(hoje, -6), amanha);
  if (per === '30d') return ant(addD(hoje, -29), amanha);
  if (per === 'custom' && S.ci && S.cf && S.ci <= S.cf) return ant(CALC.d(S.ci), addD(CALC.d(S.cf), 1));
  const ini = new Date(hoje.getFullYear(), hoje.getMonth(), 1), dias = hoje.getDate();
  const aIni = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
  return { ini, fim: amanha, antIni: aIni, antFim: new Date(aIni.getFullYear(), aIni.getMonth(), dias + 1) };
}
// período no formato do Financeiro (para usar o mesmo cálculo do resultado)
const perDeJ = (j, ant) => { const ini = ant ? j.antIni : j.ini, fim = ant ? j.antFim : j.fim; return { ini, fim, iniS: CALC.iso(ini), fimS: CALC.iso(fim), rot: '' }; };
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
const PER = () => ({ hoje: 'hoje', ontem: 'ontem', '7d': 'nos últimos 7 dias', '30d': 'nos últimos 30 dias', mes: 'em ' + nomeMes(), custom: S.ci && S.cf ? `de ${fmtD(S.ci).slice(0, 5)} a ${fmtD(S.cf).slice(0, 5)}` : 'no período' });
const PERS = () => [['hoje', 'Hoje'], ['ontem', 'Ontem'], ['7d', '7 dias'], ['30d', '30 dias'], ['mes', nomeMes()[0].toUpperCase() + nomeMes().slice(1)], ['custom', 'Personalizado']];
const PERC = () => ({ hoje: 'ontem', ontem: 'anteontem', '7d': '7 dias anteriores', '30d': '30 dias anteriores', mes: 'mesmo período do mês anterior', custom: 'período anterior' })[S.per];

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

/* ---------- componentes da Gestão 360 ---------- */
const IG = {
  moedas: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v4c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 10v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4M5 14v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4"/>',
  carrinho: '<path d="M3 4h2l2.4 11h11l2-8H6.3"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  ticket: '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 7v10" stroke-dasharray="0"/>',
  barras: '<path d="M5 20V13M10 20V9M15 20v-6M20 20V5M3 20h18"/>', chef: '<path d="M7 14a4 4 0 1 1 1.5-7.7A4 4 0 0 1 16 6a4 4 0 1 1 1 8v5H7zM7 17h10"/>',
  cloche: '<path d="M3 18h18M5 18a7 7 0 0 1 14 0M12 8V6M10 6h4"/>', check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  caixa: '<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>', alerta: '<path d="M12 9v4M12 17h.01M10.3 3.9 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  prancheta: '<path d="M9 4h6v3H9zM7 5H5v16h14V5h-2M8 11h8M8 15h5"/>', queda: '<path d="M3 7l6 6 4-4 8 8M21 11v6h-6"/>', recibo: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h4"/>',
  cesta: '<path d="M4 10h16l-2 10H6zM8 10l4-6 4 6M9 14v3M15 14v3"/>', loja: '<path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6"/>', moto: '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h6l-3-7H8M14 7h3l3 7"/>',
  agenda: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>', relogio: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  alvo2: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12l7-7M16 5h3v3"/>', pct: '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>', pasta: '<path d="M3 6h7l2 2h9v11H3z"/>', lapis: '<path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/>', mais: '<path d="M12 5v14M5 12h14"/>', seta: '<path d="M7 7l5-4 5 4M12 3v18"/>'
};
const ig = (k, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IG[k]}</svg>`;
// variação contra o período anterior; sem base (zero ou ausente), não inventa crescimento
function varia(a, b, { inv = false, pp = false, ctx = '', curto = false } = {}) {
  if (b == null || a == null || (!pp && !(Math.abs(b) > 0.004))) return `<span class="kcD n">${curto ? '—' : 'sem base de comparação'}</span>`;
  const d = pp ? (a - b) * 100 : a / b - 1, bom = inv ? d < 0 : d > 0, z = Math.abs(d) < (pp ? 0.05 : 0.0005);
  const txt = pp ? (d >= 0 ? '+' : '−') + Math.abs(d).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' p.p.' : (d >= 0 ? '+' : '−') + pc1(Math.abs(d));
  return `<span class="kcD ${z ? 'n' : bom ? 'up' : 'dn'}"><i aria-hidden="true">${z ? '•' : d > 0 ? '▲' : '▼'}</i>${txt}${ctx && !curto ? `<small>vs. ${ctx}</small>` : ''}</span>`;
}
const kc = ({ ic: i, rot, val, cls = '', d = '', sub = '', href = '' }) => `<${href ? `a href="${href}"` : 'div'} class="kc ${cls}"><span class="kcI">${ig(i, 30)}</span><div class="kcT"><span class="kcR">${rot}</span><b class="kcV">${val}</b>${sub ? `<small class="kcS">${sub}</small>` : ''}</div>${d}</${href ? 'a' : 'div'}>`;
// escala "redonda" para eixos
const escala = (mx, n = 4, int = false) => { if (!(mx > 0)) return { max: n, passo: 1 }; const bruto = mx / n, p10 = 10 ** Math.floor(Math.log10(bruto)), m = [1, 2, ...(int && p10 < 10 ? [] : [2.5]), 5, 10].find(x => x * p10 >= bruto); const passo = int ? Math.max(1, Math.ceil(m * p10)) : m * p10; return { max: passo * n, passo }; };

/* ---------- visão geral ---------- */
function painel() {
  const R = resumo(S.per, S.div), t = R.t, ks = Object.keys(R.por);
  const maior = ks.slice().sort((a, b) => R.por[b].liquida - R.por[a].liquida)[0];
  const vari = t.varia == null ? 'Sem vendas no período anterior para comparar.' : `${f.pct(Math.abs(t.varia))} ${t.varia >= 0 ? 'acima' : 'abaixo'} do período anterior equivalente.`;
  $('achado').innerHTML = `${f.mil(t.liquida)} de receita líquida ${PER()[S.per]}` + (ks.length > 1 && t.liquida ? `; ${ART[maior]} responde por ${f.pct(R.por[maior].liquida / t.liquida)}.` : '.') + `<small>${vari} Margem bruta de ${f.pct(t.taxa)}, que não é lucro: tributos e despesas ainda entram.${t.pend.size ? ' Custo pendente: ' + f.esc([...t.pend].join(', ')) + '.' : ''}</small>`;
  const j = R.j, ant = agrega(D.vendas.filter(o => (S.div === 'todas' || divDe(o) === S.div) && new Date(o.created_at) >= j.antIni && new Date(o.created_at) < j.antFim));
  const dl = R.por.delivery;
  $('cifras').innerHTML = kc({ ic: 'moedas', rot: 'Receita líquida', val: f.brl0(t.liquida), d: varia(t.liquida, ant.liquida, { ctx: 'período anterior' }), cls: 'ouro' })
    + kc({ ic: 'barras', rot: 'Margem bruta', val: f.brl0(t.margem), sub: f.pct(t.taxa) + ' da receita líquida', d: varia(t.taxa, ant.liquida ? ant.margem / ant.liquida : null, { pp: true, ctx: 'período anterior' }), cls: 'verm' })
    + kc({ ic: 'carrinho', rot: 'Pedidos pagos', val: f.n(t.qtd), sub: ks.map(k => R.por[k].qtd + ' ' + DIV[k].curto).join(' · '), d: varia(t.qtd, ant.qtd, { ctx: 'período anterior' }), cls: 'navy' })
    + kc({ ic: 'ticket', rot: dl ? 'Ticket médio Delivery' : 'Ticket médio', val: f.brl((dl || R.por[ks[0]]).ticket), sub: 'por pedido', cls: 'ouro' });
  const mo = k => S.div === 'todas' || S.div === k;
  const vals = R.dias.map(d => ({ d, dl: mo('delivery') ? doDia(d, 'delivery') : 0, st: mo('store') ? doDia(d, 'store') : 0 }));
  const max = Math.max(...vals.map(v => v.dl + v.st), 1);
  $('cols').innerHTML = vals.map(v => `<div class="d${v.d.getDay() === 1 && !v.dl && !v.st ? ' fec' : ''}" title="${v.d.getDate()}/${v.d.getMonth() + 1}: ${f.brl(v.dl + v.st)}">` + (v.dl ? `<i style="height:${v.dl / max * 86}%"></i>` : '') + (v.st ? `<i class="s" style="height:${v.st / max * 86}%"></i>` : '') + '</div>').join('');
  $('cols').setAttribute('aria-label', 'Receita por dia ' + PER()[S.per]);
  $('eixo').innerHTML = vals.map(v => `<span>${v.d.getDate()}</span>`).join('');
  const cnt = st => D.pedidos.filter(p => st.includes(p.status)).length;
  $('agora').innerHTML = COLS.map(([n, s], k) => `<a href="#pedidos" data-c="${k}" class="${k === 0 && cnt(s) ? 'q' : ''}"><b>${cnt(s)}</b><span>${n}</span></a>`).join('');
  const al = alertas(); $('alT').textContent = al.length; $('alertas').innerHTML = alHTML(al.slice(0, 5));
  $('perR').textContent = PERS().find(x => x[0] === S.per)[1].toLowerCase();
  const all = resumo(S.per).t.liquida;
  $('divs').innerHTML = ['delivery', 'store'].map(k => { const r = resumo(S.per, k).por[k]; return `<li style="${mo(k) ? '' : 'opacity:.4'}"><div class="l1"><span><i class="mk ${k}"></i>${DIV[k].nome}</span><span>${f.brl0(r.liquida)}</span></div><div class="bar"><i style="width:${all ? r.liquida / all * 100 : 0}%;background:${COR[k]}"></i></div><small>${f.pct(all ? r.liquida / all : 0)} · ${r.qtd} pedidos · margem ${f.pct(r.liquida ? r.margem / r.liquida : 0)}</small></li>`; }).join('');
  $('prox').innerHTML = baixos().map(i => `<li><span>${f.esc(i.nome)}<small>${f.n(i.est)} ${UN[i.un]}${i.min != null ? ' · mínimo ' + f.n(i.min) : ''}</small></span><span class="st alerta">${i.est < 0 ? 'Conferir' : 'Repor'}</span></li>`).join('') || `<li><span>${D.E ? 'Tudo acima do mínimo.' : 'Carregando o estoque…'}<small>Defina o mínimo de cada item em Produtos e estoque.</small></span></li>`;
  const rec = D.pedidos.filter(p => p.status === 'recebido');
  $('recP').innerHTML = rec.length ? rec.slice(0, 6).map(p => `<li><span>Pedido ${p.codC} · ${f.esc(nomeCurto(p.cliente))}<small>${f.esc(p.pag)} · aguardando pagamento há ${minutos(p)} min</small></span><span>${f.brl(p.total)}</span></li>`).join('') : '<li><span>Nenhum pagamento pendente.</span></li>';
}

/* ---------- vendas e análise ---------- */
function vendas() {
  const j = janela(S.per), P = perDeJ(j), Pa = perDeJ(j, true), div = S.div, R = dreFin(P, div), A = dreFin(Pa, div), ctx = 'período anterior';
  $('vdK').innerHTML = kc({ ic: 'moedas', rot: 'Receita bruta', val: f.brl(R.bruta), d: varia(R.bruta, A.bruta, { ctx }), cls: 'ouro' })
    + kc({ ic: 'carrinho', rot: 'Pedidos pagos', val: f.n(R.qtd), d: varia(R.qtd, A.qtd, { ctx }), cls: 'verm' })
    + kc({ ic: 'recibo', rot: 'Ticket médio', val: R.ticket == null ? '—' : f.brl(R.ticket), d: varia(R.ticket, A.ticket, { ctx }), cls: 'navy' })
    + kc({ ic: 'pct', rot: 'Margem de contribuição', val: R.mcPct == null ? '—' : pc1(R.mcPct), sub: R.pend.length ? 'parcial' : '', d: R.mcPct == null ? '' : varia(R.mcPct, A.mcPct, { pp: true, ctx }), cls: 'ouro' });
  // colunas por dia (ou por hora, num dia só): Delivery + Store, e a linha do período anterior
  const dias = Math.round((j.fim - j.ini) / 864e5), porHora = dias <= 1, mo = k => div === 'todas' || div === k;
  const vend = (a, b) => D.vendas.filter(o => PAGO.includes(o.status) && new Date(o.created_at) >= a && new Date(o.created_at) < b);
  const soma = (l, k) => l.filter(o => divDe(o) === k).reduce((a, o) => a + valor(o), 0);
  const B = []; if (porHora) { const hs = vend(j.ini, j.fim).concat(vend(j.antIni, j.antFim)).map(o => new Date(o.created_at).getHours()); const h0 = Math.min(10, ...hs), h1 = Math.max(22, ...hs); for (let h = h0; h <= h1; h++) B.push({ a: new Date(+j.ini + h * 36e5), b: new Date(+j.ini + (h + 1) * 36e5), pa: new Date(+j.antIni + h * 36e5), pb: new Date(+j.antIni + (h + 1) * 36e5), rot: String(h).padStart(2, '0') + 'h' }); }
  else for (let k = 0; k < dias; k++) { const d = addD(j.ini, k); B.push({ a: d, b: addD(j.ini, k + 1), pa: addD(j.antIni, k), pb: addD(j.antIni, k + 1), rot: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}` }); }
  const V = B.map(x => { const l = vend(x.a, x.b), la = vend(x.pa, x.pb); return { ...x, dl: mo('delivery') ? soma(l, 'delivery') : 0, st: mo('store') ? soma(l, 'store') : 0, ant: (mo('delivery') ? soma(la, 'delivery') : 0) + (mo('store') ? soma(la, 'store') : 0) }; });
  $('vdCh').innerHTML = V.some(v => v.dl || v.st || v.ant) ? colunas(V, porHora) : '<p class="vazio">Nenhuma venda paga neste período nem no anterior.</p>';
  const desc = l => l.filter(o => div === 'todas' || divDe(o) === div).reduce((a, o) => a + (Number(o.discount) || 0), 0), dA = desc(vend(j.antIni, j.antFim)), dN = desc(vend(j.ini, j.fim));
  const taxaParc = R.pend.some(x => /taxa/.test(x));
  $('vdRes').innerHTML = `<h2>Resumo do período</h2>
    <div><span>Receita líquida</span><b>${f.brl(R.liquida)}</b>${varia(R.liquida, A.liquida, { ctx })}</div>
    <div><span>Descontos</span><b class="neg">${dN ? '− ' + f.brl(dN) : f.brl(0)}</b>${varia(dN, dA, { inv: true, ctx })}<small>já abatidos do total dos pedidos</small></div>
    <div><span>Taxas de pagamento</span><b class="neg">${R.taxas ? '− ' + f.brl(R.taxas) : f.brl(0)}</b>${taxaParc ? '<small class="pend">parcial: falta regra de taxa para alguma forma de pagamento</small>' : varia(R.taxas, A.taxas, { inv: true, ctx })}</div>
    <div><span>Cancelamentos</span><b class="neg">${R.canc ? '− ' + f.brl(R.canc) : f.brl(0)}</b><small>pedidos cancelados no período</small></div>`;
  // vendas por divisão
  // Tonico Pipoqueiro — Eventos não passa pela plataforma: aparece só se houver lançamento avulso no Financeiro
  const cn = [['delivery', 'Clube Pipoca Delivery', 'moto'], ['store', 'Clube Pipoca Store (retirada)', 'loja'], ...(R.ctx.rec.eventos || A.ctx.rec.eventos ? [['eventos', 'Tonico Pipoqueiro — Eventos', 'agenda']] : [])];
  const tot = cn.reduce((a, [k]) => a + R.ctx.rec[k], 0), totA = cn.reduce((a, [k]) => a + A.ctx.rec[k], 0), pedT = cn.reduce((a, [k]) => a + R.ctx.ped[k], 0);
  $('vdCanal').innerHTML = `<h2>Vendas por divisão</h2><div class="scroll" tabindex="0" role="region" aria-label="Vendas por divisão"><table class="tab g stack"><thead><tr><th>Divisão</th><th class="r">Pedidos</th><th class="r">Receita</th><th class="r">Participação</th><th class="r">Variação</th></tr></thead><tbody>${cn.map(([k, nm, i]) => `<tr><td><span class="ti">${ig(i, 18)}${nm}</span></td><td class="r">${f.n(R.ctx.ped[k])}</td><td class="r">${f.brl(R.ctx.rec[k])}</td><td class="r">${pc1(CALC.div(R.ctx.rec[k], tot) || 0)}</td><td class="r">${varia(R.ctx.rec[k], A.ctx.rec[k], { curto: true })}</td></tr>`).join('')}</tbody><tfoot><tr><td>Total</td><td class="r">${f.n(pedT)}</td><td class="r">${f.brl(tot)}</td><td class="r">100,0%</td><td class="r">${varia(tot, totA, { curto: true })}</td></tr></tfoot></table></div><p class="nota">Tonico Pipoqueiro — Eventos não passa pela plataforma.</p>`;
  // desempenho por produto
  const rk = {}; for (const o of vend(j.ini, j.fim)) if (div === 'todas' || divDe(o) === div) for (const l of o.items || []) { const k = l.product_id || l.name, x = rk[k] ||= { k, q: 0, r: 0, c: 0, pend: false }; const q = Number(l.quantity) || 0, r = typeof l.line_total === 'number' ? l.line_total : (Number(l.price) || 0) * q; x.q += q; x.r += r; const c = custoLinha(l); x.c += c.prod + c.emb; if (c.pend.length) x.pend = true; }
  const todos = Object.values(rk), totR = todos.reduce((a, x) => a + x.r, 0), top = todos.sort((a, b) => b.r - a.r).slice(0, 5);
  $('vdRank').innerHTML = `<div class="cardH"><h2>Desempenho por produto</h2><a class="lk" href="#relatorios">Ver relatórios</a></div>
    ${top.length ? `<div class="scroll" tabindex="0" role="region" aria-label="Desempenho por produto"><table class="tab g rk stack"><thead><tr><th>Produto</th><th class="r">Quantidade</th><th class="r">Receita</th><th class="r">Preço médio</th><th class="r">Margem bruta</th><th class="r">Participação</th></tr></thead><tbody>${top.map(x => { const pr = prod(x.k), im = pr ? imgDe(pr) : '', mg = x.pend ? null : CALC.div(x.r - x.c, x.r);
      return `<tr><td><span class="pt">${im ? `<img src="${f.esc(im)}" alt="" width="32" height="32" loading="lazy">` : '<span></span>'}<span>${f.esc(pr ? nomeP(pr) : x.k)}</span></span></td><td class="r">${f.n(x.q)}</td><td class="r">${f.brl(x.r)}</td><td class="r">${f.brl(x.r / (x.q || 1))}</td><td class="r">${mg == null ? '<span class="sit cz">parcial</span>' : pc1(mg)}</td><td class="r">${pc1(CALC.div(x.r, totR) || 0)}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="vazio">Nenhuma venda paga no período.</p>'}`;
}
// gráfico de colunas empilhadas com linha do período anterior
function colunas(V, porHora) {
  const E1 = escala(Math.max(1, ...V.map(v => Math.max(v.dl + v.st, v.ant)))), n = V.length, salto = n > 16 ? Math.ceil(n / 16) : 1;
  return `<div class="vc" role="img" aria-label="Receita por ${porHora ? 'hora' : 'dia'}: ${V.map(v => `${v.rot} ${f.brl0(v.dl + v.st)}, anterior ${f.brl0(v.ant)}`).join('; ')}">
    <div class="yx">${[4, 3, 2, 1, 0].map(k => `<span>${f.brl0(E1.passo * k)}</span>`).join('')}</div>
    <div class="pl"><div class="cs">${V.map(v => `<div data-tip="${v.rot} · Delivery ${f.brl(v.dl)} · Store ${f.brl(v.st)} · anterior ${f.brl(v.ant)}"><i class="st" style="height:${v.st / E1.max * 100}%"></i><i class="dl" style="height:${v.dl / E1.max * 100}%"></i></div>`).join('')}</div>
      <svg class="ln" viewBox="0 0 ${n} 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${V.map((v, k) => `${k + .5},${100 - v.ant / E1.max * 100}`).join(' ')}"/></svg>
      ${V.map((v, k) => `<b class="pt" style="left:${(k + .5) / n * 100}%;bottom:${v.ant / E1.max * 100}%"></b>`).join('')}</div>
    <div class="xx">${V.map((v, k) => `<span>${k % salto ? '' : v.rot}</span>`).join('')}</div></div>`;
}

/* ---------- filtros do cabeçalho (só onde se aplicam) ---------- */
const COM_PER = ['painel', 'vendas', 'relatorios'];
function hdr() {
  const el = $('hF'); if (!el) return;
  const sel = (id, rot, ops, v, ds) => `<label class="hSel"><span class="vh">${rot}</span>${ig(ds === 'per' || ds === 'fp' ? 'agenda' : 'loja', 20)}<select id="${id}" data-h="${ds}">${ops.map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const datas = (a, b, ka, kb) => `<label class="hSel d"><span class="vh">De</span><input type="date" data-h="${ka}" value="${a}"></label><label class="hSel d"><span class="vh">Até</span><input type="date" data-h="${kb}" value="${b}"></label>`;
  let h = '';
  if (COM_PER.includes(atual)) h = sel('hDiv', 'Divisão', [['todas', 'Todas as divisões'], ['delivery', 'Clube Pipoca Delivery'], ['store', 'Clube Pipoca Store']], S.div, 'div') + sel('hPer', 'Período', PERS().map(([k, t]) => [k, k === 'hoje' || k === 'ontem' || k === 'custom' ? t : k === 'mes' ? t + ' (até hoje)' : 'Últimos ' + t]), S.per, 'per') + (S.per === 'custom' ? datas(S.ci, S.cf, 'ci', 'cf') : '');
  else if (atual === 'financeiro') h = sel('hFd', 'Divisão', [['todas', 'Todas as divisões'], ...Object.entries(DIVS).filter(([k]) => k !== 'eventos' || S.fd === 'eventos')], S.fd, 'fd') + sel('hFp', 'Período', [['hoje', 'Hoje'], ['semana', 'Últimos 7 dias'], ['mes', fmtM(compDe(hojeS()))], ['mesAnt', fmtM(CALC.addM(compDe(hojeS()), -1))], ['tri', 'Últimos 3 meses'], ['sem', 'Últimos 6 meses'], ['ano', 'Ano de ' + D.agora.getFullYear()], ['custom', 'Personalizado…']], S.fp, 'fp') + (S.fp === 'custom' ? datas(S.fci, S.fcf, 'fci', 'fcf') : '');
  let cmp = '';
  if (COM_PER.includes(atual)) { const j = janela(S.per); cmp = `Período comparativo: ${PERC()} (${j.antIni.toLocaleDateString('pt-BR')} a ${addD(j.antFim, -1).toLocaleDateString('pt-BR')})`; }
  else if (atual === 'financeiro') { const P = perFin(); cmp = `Período comparativo: ${P.antIni.toLocaleDateString('pt-BR')} a ${addD(P.antFim, -1).toLocaleDateString('pt-BR')}`; }
  $('cmpTx').textContent = cmp; $('pgBar').hidden = !h;
  if (el.contains(document.activeElement)) return; // não troca o controle em uso
  el.innerHTML = h;
}
function mudaFiltro(t) {
  const k = t.dataset.h, v = t.value;
  if (k === 'per' && v === 'custom' && !S.ci) { S.ci = CALC.iso(addD(D.agora, -13)); S.cf = hojeS(); }
  if (k === 'fp' && v === 'custom' && !S.fci) { S.fci = CALC.iso(addD(D.agora, -13)); S.fcf = hojeS(); }
  S[k] = v; t.blur(); hdr(); render();
}
/* ---------- pedidos ---------- */
function botaoAvancar(p, cls) {
  const n = proximo(p); if (!n || p.status === 'cancelado') return '';
  if (n === 'pronto') return `<a class="btn ${cls}" data-a="av" data-c="${p.id}" href="${msgCliente(p, 'pronto')}" target="_blank" rel="noopener">${acao(p)}</a>`;
  return `<button class="btn ${cls}" data-a="av" data-c="${p.id}">${acao(p)}</button>`;
}
const COLS4 = [['Novos', ['recebido'], 'k1', 'carrinho'], ['Em preparo', ['aceito', 'preparando'], 'k2', 'chef'], ['Prontos', ['pronto', 'a_caminho'], 'k3', 'cloche'], ['Concluídos', ['entregue'], 'k4', 'check']];
const CHIP = { recebido: ['novo', 'Novo'], aceito: ['empr', 'Pago'], preparando: ['empr', 'Em preparo'], pronto: ['pronto', 'Pronto'], a_caminho: ['pronto', 'A caminho'], entregue: ['feito', 'Concluído'], cancelado: ['canc', 'Cancelado'] };
const icModo = p => p.modo === 'entrega' ? ig('moto', 18) : ig('loja', 18);
const hojeD = () => dia0(D.agora);
const visivel = p => (S.modo === 'todos' || p.modo === S.modo) && (!S.pdBusca || (p.cod + ' ' + p.cliente).toLowerCase().includes(S.pdBusca.toLowerCase()));
const naColuna = (p, s) => s.includes(p.status) && (p.status !== 'entregue' || p.atualizado >= hojeD());
function cmd(p) {
  const m = minutos(p), nv = fim(p) ? '' : m > 20 ? 'alta' : m > 10 ? 'med' : '', sel = S.sel === p.id, n = p.itens.reduce((a, i) => a + (Number(i.q) || 0), 0);
  const pag = p.status === 'cancelado' ? ['canc', 'Cancelado'] : p.pago ? ['ok', 'Pago'] : ['pend', 'Pendente'];
  return `<article class="cmd${sel ? ' sel' : ''}${p.id === S.recem ? ' novo' : ''}" aria-label="Pedido ${p.cod}">
    <div class="h"><button type="button" class="cod" data-a="sel" data-c="${p.id}" aria-pressed="${sel}" aria-label="Detalhe do pedido ${p.cod}">${p.cod}</button><span class="t ${nv}" title="${fim(p) ? '' : 'há ' + m + ' min'}">${nv === 'alta' ? `<span class="atr">${m} min</span> ` : ''}${p.hora}</span></div>
    <p class="who">${icModo(p)}${p.modo === 'entrega' ? 'Delivery' : 'Store'} • ${f.esc(nomeCurto(p.cliente))}</p>
    <p class="its">${n} ${n === 1 ? 'item' : 'itens'} • ${f.brl(p.total)}</p>
    ${fim(p) ? `<p class="fimL">${ig('check', 14)}${rotulo(p)}</p>` : `<div class="ac"><span class="chp ${pag[0]}">${ig('recibo', 13)}${pag[1]}</span>${botaoAvancar(p, 'sm ' + (p.status === 'recebido' ? 'pri' : 'lin'))}</div>`}
  </article>`;
}
function pedidos() {
  const ped = D.pedidos.filter(visivel), at = ped.filter(p => !fim(p));
  const nT = m => D.pedidos.filter(p => (m === 'todos' || p.modo === m) && (!fim(p) || (p.status === 'entregue' && p.atualizado >= hojeD()))).length;
  qa('#modo button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.m === S.modo); b.innerHTML = `${b.dataset.m === 'todos' ? '' : icModo({ modo: b.dataset.m })}${{ todos: 'Todas', entrega: 'Delivery', retirada: 'Store' }[b.dataset.m]} (${nT(b.dataset.m)})`; });
  const atras = at.filter(p => p.status !== 'recebido' && minutos(p) > 20), nov = at.filter(p => p.status === 'recebido');
  $('pedA').textContent = `${at.length} ${at.length === 1 ? 'pedido' : 'pedidos'} em andamento: ${at.filter(p => p.modo === 'entrega').length} no Clube Pipoca Delivery e ${at.filter(p => p.modo === 'retirada').length} para retirar na Clube Pipoca Store.`;
  const conta = s => ped.filter(p => naColuna(p, s)).length, cor = ['ouro', 'verm', 'azul', 'verde'];
  $('pdK').innerHTML = COLS4.map(([n, s, c, i], k) => kc({ ic: i, rot: n + (c === 'k4' ? ' hoje' : ''), val: f.n(conta(s)), cls: cor[k] })).join('');
  $('aviso').innerHTML = atras.length || nov.length ? `<div class="aviso">${atras.length ? `<b>${atras.length} ${atras.length > 1 ? 'pedidos passaram' : 'pedido passou'} de 20 min</b>` : ''}${nov.length ? `<span>${nov.length} ${nov.length > 1 ? 'novos esperam' : 'novo espera'} confirmação do pagamento</span>` : ''}</div>` : '';
  $('etTabs').innerHTML = COLS4.map(([n, s], k) => `<button data-c="${k}" aria-pressed="${S.col === k}">${n} ${conta(s)}</button>`).join('');
  S.exp ||= {};
  $('quadro').innerHTML = COLS4.map(([n, s, c], k) => {
    let ps = ped.filter(p => naColuna(p, s));
    ps = c === 'k4' ? ps.sort((a, b) => b.atualizado - a.atualizado) : ps.sort((a, b) => minutos(b) - minutos(a));
    const lim = S.exp[k] ? 99 : 4, mais = ps.length - lim;
    return `<section class="col ${c}${S.col === k ? ' on' : ''}" aria-label="${n}"><h3>${n} (${ps.length})</h3><div class="cl">${ps.length ? ps.slice(0, lim).map(cmd).join('') : `<p class="vazio">${k === 0 ? 'Nenhum pedido novo. Eles chegam aqui na hora.' : k === 3 ? 'Nenhum pedido concluído hoje.' : 'Nada nesta etapa.'}</p>`}</div>${mais > 0 ? `<button type="button" class="mais" data-a="exp" data-k="${k}">+ ${mais} ${mais === 1 ? 'pedido' : 'pedidos'}</button>` : S.exp[k] && ps.length > 4 ? `<button type="button" class="mais" data-a="exp" data-k="${k}">Mostrar menos</button>` : ''}</section>`;
  }).join('');
  if (S.sel !== 'nenhum' && !ped.some(p => p.id === S.sel)) S.sel = (at.slice().sort((a, b) => minutos(b) - minutos(a))[0] || ped[0] || {}).id || null;
  pdDetalhe();
  pdGraficos();
  const fe = D.pedidos.filter(p => fim(p) && visivel(p) && p.atualizado >= hojeD());
  $('conclS').textContent = `Concluídos e cancelados hoje (${fe.length})`;
  $('concl').innerHTML = `<thead><tr><th>Pedido</th><th>Hora</th><th>Cliente</th><th>Divisão</th><th>Situação</th><th class="r">Total</th><th></th></tr></thead><tbody>` + fe.map(p => `<tr><td>${p.cod}</td><td>${p.hora}</td><td>${f.esc(p.cliente)}</td><td>${p.modo === 'entrega' ? 'Delivery' : 'Store'}</td><td><span class="st ${p.status}">${rotulo(p)}</span></td><td class="r">${f.brl(p.total)}</td><td><button class="qi" data-a="ver" data-c="${p.id}">Comanda</button></td></tr>`).join('') + '</tbody>';
}
function pdDetalhe() {
  const p = D.pedidos.find(x => x.id === S.sel), el = $('pdDet');
  if (!p) { el.innerHTML = '<p class="vazio">Escolha um pedido no quadro para ver o detalhe.</p>'; return; }
  const [cc, ct] = CHIP[p.status] || ['canc', p.status], hoje = p.criado >= hojeD();
  const end = p.modo === 'entrega' ? `${p.endereco || ''} — ${p.bairro}` : 'Retirada na Av. Cidade Jardim, 681';
  const foto = i => { const pr = prod(i.pid), im = pr ? imgDe(pr) : ''; return im ? `<img src="${f.esc(im)}" alt="" width="28" height="28" loading="lazy">` : '<span class="ph"></span>'; };
  const sub = p.itens.reduce((a, i) => a + (typeof i.preco === 'number' ? i.preco * i.q : 0), 0);
  el.innerHTML = `<div class="dH"><h2>Detalhe do pedido ${p.cod}</h2><button type="button" class="x" data-a="selx" aria-label="Fechar o detalhe">✕</button></div>
    <div class="dM">${icModo(p)}<div><b>${p.modo === 'entrega' ? 'Delivery' : 'Store (retirada)'}</b><span>Cliente: ${f.esc(p.cliente)} · <a href="https://wa.me/55${f.esc(String(p.fone).replace(/^55(?=\d{10,11}$)/, ''))}" target="_blank" rel="noopener">${fone(p.fone)}</a></span><span>${f.esc(end)}${p.compl ? ' · ' + f.esc(p.compl) : ''}</span></div><span class="chp ${cc}">${ct}</span></div>
    <table class="tab g dI"><thead><tr><th>Itens</th><th class="r">Qtd.</th><th class="r">Unitário</th><th class="r">Total</th></tr></thead><tbody>${p.itens.map(i => `<tr><td><span class="pt s">${foto(i)}<span>${f.esc(i.nome)}${i.sabor ? `<small>${f.esc(i.sabor)}</small>` : ''}</span></span></td><td class="r">${i.q}</td><td class="r">${typeof i.preco === 'number' ? f.brl(i.preco) : '—'}</td><td class="r">${typeof i.preco === 'number' ? f.brl(i.preco * i.q) : '—'}</td></tr>`).join('')}</tbody></table>
    <dl class="dT"><div><dt>Subtotal</dt><dd>${f.brl(p.sub ?? sub)}</dd></div>${p.desc ? `<div><dt>Desconto</dt><dd>− ${f.brl(p.desc)}</dd></div>` : ''}${p.modo === 'entrega' ? '<div><dt>Entrega</dt><dd>paga pelo cliente no app da Uber</dd></div>' : ''}<div class="tot"><dt>Total</dt><dd>${f.brl(p.total)}</dd></div></dl>
    <p class="dP">${ig('recibo', 16)}Pagamento: <span class="chp ${p.status === 'cancelado' ? 'canc' : p.pago ? 'ok' : 'pend'}">${p.status === 'cancelado' ? 'Cancelado' : p.pago ? 'Pago' : 'A confirmar'}</span> <small>${f.esc(p.pag)}</small><span class="dQ">${p.modo === 'entrega' ? 'Delivery' : 'Store'} • ${hoje ? 'Hoje' : p.criado.toLocaleDateString('pt-BR')} às ${p.hora}${fim(p) ? '' : ` · há ${minutos(p)} min`}</span></p>
    <div class="dA"><button class="btn sm" data-a="ver" data-c="${p.id}">${ig('lapis', 15)}Abrir comanda</button><a class="btn sm" href="${msgCliente(p, p.status)}" target="_blank" rel="noopener">WhatsApp</a>${fim(p) ? '' : `<button class="btn sm cx" data-a="cx" data-c="${p.id}">✕ Cancelar</button>`}${botaoAvancar(p, 'sm navy')}</div>`;
}
function pdGraficos() {
  const hj = hojeD(), am = addD(hj, 1), noP = (o, a, b) => { const t = new Date(o.created_at); return t >= a && t < b; };
  const ok = o => o.status !== 'cancelado' && (S.modo === 'todos' || (S.modo === 'entrega') === (o.mode === 'Entrega'));
  const ps = D.vendas.filter(o => ok(o) && noP(o, hj, am)).concat(D.pedidos.filter(p => p.status === 'recebido' && p.criado >= hj && (S.modo === 'todos' || p.modo === S.modo)).map(p => ({ created_at: p.criado })));
  const hrs = {}; ps.forEach(o => { const h = new Date(o.created_at).getHours(); hrs[h] = (hrs[h] || 0) + 1; });
  const hk = Object.keys(hrs).map(Number), h0 = Math.min(10, ...hk), h1 = Math.max(22, ...hk), H = []; for (let h = h0; h <= h1; h++) H.push(h);
  const E1 = escala(Math.max(4, ...Object.values(hrs)), 4, true);
  $('pdHora').innerHTML = `<div class="cardH"><h2>Pedidos por hora (hoje)</h2><p class="vdLeg"><span><i class="lg dl"></i>Pedidos</span></p></div>
    ${ps.length ? `<div class="vc h"><div class="yx">${[4, 3, 2, 1, 0].map(k => `<span>${f.n(E1.passo * k)}</span>`).join('')}</div><div class="pl"><div class="cs" role="img" aria-label="Pedidos por hora hoje: ${H.map(h => `${h}h ${hrs[h] || 0}`).join(', ')}">${H.map(h => `<div data-tip="${h}h · ${hrs[h] || 0} ${hrs[h] === 1 ? 'pedido' : 'pedidos'}"><i class="dl" style="height:${(hrs[h] || 0) / E1.max * 100}%"></i></div>`).join('')}</div></div><div class="xx">${H.map(h => `<span>${String(h).padStart(2, '0')}h</span>`).join('')}</div></div>` : '<p class="vazio">Nenhum pedido hoje.</p>'}`;
  const dur = (a, b) => D.vendas.filter(o => o.status === 'entregue' && ok(o) && o.status_updated_at && noP(o, a, b)).map(o => (new Date(o.status_updated_at) - new Date(o.created_at)) / 60000).filter(x => x > 0 && x < 600);
  const x = dur(addD(hj, -6), am), x0 = dur(addD(hj, -13), addD(hj, -6)), med = v => v.reduce((a, b) => a + b, 0) / v.length, mn = v => (Math.round(v * 10) / 10).toLocaleString('pt-BR') + ' min';
  $('pdTempo').innerHTML = `<h2>${ig('relogio', 18)}Tempo até concluir <small>últimos 7 dias</small></h2>
    ${x.length ? `<div class="tmL"><b class="tm">${mn(med(x))}</b>${varia(med(x), x0.length ? med(x0) : null, { inv: true, ctx: '7 dias anteriores' })}</div><dl class="dT"><div><dt>Mínimo</dt><dd>${mn(Math.min(...x))}</dd></div><div><dt>Médio</dt><dd>${mn(med(x))}</dd></div><div><dt>Máximo</dt><dd>${mn(Math.max(...x))}</dd></div></dl><p class="nota">Do recebimento à entrega ou retirada, em ${x.length} ${x.length === 1 ? 'pedido' : 'pedidos'}. O tempo só de preparo exige o horário de cada etapa, que o banco ainda não guarda.</p>` : '<p class="vazio">Nenhum pedido concluído nos últimos 7 dias.</p>'}`;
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
  if (a === 'sel') { if (matchMedia('(max-width: 1180px)').matches) return comanda(id); S.sel = id; pedidos(); $('pdDet').focus(); return; }
  if (a === 'selx') { const k = S.sel; S.sel = 'nenhum'; pedidos(); const n = document.querySelector(`#quadro [data-a=sel][data-c="${k}"]`); n && n.focus(); return; }
  if (a === 'exp') { S.exp[b.dataset.k] = !S.exp[b.dataset.k]; pedidos(); return; }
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
  // rateio das despesas operacionais numa venda: por faturamento, por pedido (dividido entre os itens) ou por produto vendido
  rateio({ crit, preco, fixas, receita, pedidos, unidades, itens = 1 }) {
    if (crit === 'pedidos') { const pp = CALC.div(fixas, pedidos); return pp == null ? null : { v: pp / Math.max(1, itens || 1), porPedido: pp, txt: `${f.brl(fixas)} ÷ ${pedidos} pedidos = ${f.brl(pp)} por pedido, dividido entre ${f.n(itens || 1)} ${(itens || 1) === 1 ? 'item' : 'itens'}` }; }
    if (crit === 'produtos') { const pu = CALC.div(fixas, unidades); return pu == null ? null : { v: pu, txt: `${f.brl(fixas)} ÷ ${f.n(unidades)} produtos vendidos` }; }
    const k = CALC.div(fixas, receita); return k == null ? null : { v: preco * k, txt: `${f.brl(fixas)} ÷ ${f.brl(receita)} de faturamento = ${pc1(k)} de cada venda` };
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
  FN.cats = (d.categories || []).map(c => ({ id: c.id, nome: c.name, tipo: c.kind, pai: c.parent_id, ativo: c.active, ordem: c.sort, trat: c.treatment || 'operacional' }));
  FN.desp = (d.expenses || []).map(e => ({ id: e.id, nome: e.name, cat: e.category_id, desc: e.description || '', forn: e.supplier || '', prev: Number(e.amount_planned), comp: e.competence, venc: e.due_date, forma: e.payment_method, div: e.division, rat: e.allocation, rec: e.recurrence, recN: e.recurrence_months, serie: e.series_id, parc: e.installment_total ? { i: e.installment_no, n: e.installment_total } : null, nat: e.nature, semCaixa: e.no_cash, obs: e.notes || '', anexo: e.receipt_name, cancelada: !!e.canceled_at,
    pagamentos: (e.payments || []).map(x => ({ valor: Number(x.amount), data: x.paid_on, forma: x.method })), hist: (e.history || []).map(h => ({ em: h.at, quem: h.actor, campo: h.field, de: h.old ?? '', para: h.new ?? '' })) }));
  FN.regras = (d.fee_rules || []).map(r => ({ id: r.id, nome: r.name, base: r.applies_to, pct: r.pct == null ? null : Number(r.pct), fixo: r.fixed == null ? null : Number(r.fixed), ativo: r.active, desde: r.valid_from }));
  FN.regimes = (d.regimes || []).map(r => ({ id: r.id, desde: r.valid_from, regime: r.regime, crt: r.crt || '', das: Number(r.das_amount), limite: r.annual_limit == null ? null : Number(r.annual_limit) }));
  FN.receitas = (d.revenues || []).map(r => ({ id: r.id, desc: r.description, div: r.division, valor: Number(r.amount), data: r.occurred_on, comp: r.occurred_on.slice(0, 7), recebido: r.received_on, forma: r.method }));
  const g = d.goals || {}, m = x => x == null ? null : Number(x), em = g.empresa || {};
  FN.metas = { fat: m(em.revenue), lucro: m(em.profit), ml: m(em.net_margin), mc: m(em.contribution_margin), mmin: m(em.min_margin), pedidos: m(em.orders), ticket: m(em.ticket) };
  FN.metasDiv = {}; for (const k of ['delivery', 'store', 'eventos']) FN.metasDiv[k] = { fat: m(g[k]?.revenue), lucro: m(g[k]?.profit) };
  const s = d.settings || {}; FN.rateioUnid = s.unit_alloc_crit || 'faturamento'; FN.rateio = { crit: s.allocation_crit || 'faturamento', pct: s.allocation_pct || { delivery: 50, store: 50, eventos: 0 } };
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
  const soma = { fixa: 0, variavel: 0, tributo: 0, deducao: 0, financeira: 0 }, itens = { fixa: [], variavel: [], tributo: [], deducao: [], financeira: [] }; let estimado = false, proporcional = false; const prodCusto = [];
  for (const e of FN.desp) {
    if (e.cancelada || e.nat !== 'resultado') continue;
    if (catF(e.cat)?.trat === 'producao') { prodCusto.push(e); continue; }
    const k = CALC.proporcao(e.comp, P.iniS, P.fimS); if (!k) continue; if (k < 1) proporcional = true;
    const fa = fatia(e, div, ctx); if (!fa.k) continue; if (fa.est) estimado = true;
    const t = tipoCat(e.cat), sinal = e.cat === 'rendimentos' ? -1 : 1, v = Number(e.prev) * k * fa.k * sinal;
    soma[t] += v; itens[t].push({ e, v });
  }
  const bruta = ag.bruta + recAv, deducoes = ag.canc + soma.deducao, liquida = bruta - deducoes, cpv = ag.cprod + ag.cemb;
  const lucroBruto = liquida - cpv, variaveis = taxas + soma.variavel, mc = lucroBruto - variaveis, operacional = mc - soma.fixa - soma.tributo, resultado = operacional - soma.financeira;
  const cIni = compDe(P.iniS), cFim = compDe(CALC.iso(addD(P.fim, -1))), das = !regimeEm(cFim) || FN.desp.some(e => e.cat === 'das-mei' && !e.cancelada && e.comp >= cIni && e.comp <= cFim);
  const pend = []; if (ag.pend.size) pend.push('custos sem valor: ' + [...ag.pend].join(', ')); if (taxaPend.size) pend.push('sem regra de taxa para ' + [...taxaPend].join(', ')); if (!das && FN.regimes.length) pend.push('DAS da competência não lançado');
  return { P, div, ctx, bruta, canc: ag.canc, deducoes, ded: soma.deducao, liquida, cprod: ag.cprod, cemb: ag.cemb, cpv, lucroBruto, mb: CALC.div(lucroBruto, liquida), taxas, varRec: soma.variavel, variaveis, mc, mcPct: CALC.div(mc, liquida), fixas: soma.fixa, tributos: soma.tributo, financeiro: soma.financeira, operacional, resultado, ml: CALC.div(resultado, liquida), qtd: ag.qtd + avM.length, ticket: CALC.div(liquida, ag.qtd + avM.length), recAv, pend, estimado, proporcional, itens, prodCusto, imc: CALC.imc(mc, liquida), pe: CALC.pe(soma.fixa + soma.tributo + soma.financeira, CALC.imc(mc, liquida)) };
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
  el.innerHTML = `<div class="fTabs scroll" role="tablist" aria-label="Seções do Financeiro">${FT.map(([k, t]) => `<button role="tab" data-ft="${k}" aria-selected="${S.ft === k}">${t}</button>`).join('')}</div>
    ${finErro ? `<p class="fPar">${ic('alerta', 16)}<span><b>Banco do Financeiro não encontrado.</b> ${f.esc(finErro)} Despesas, contas, tributos e metas aparecem depois que o arquivo financeiro-2026-12-22.sql for rodado no Supabase.</span></p>` : ''}
    <div id="fBody" role="tabpanel">${(FTR[S.ft] || fGeral)(P)}</div>`;
}
const card = (rot, val, cls = '', sub = '', icone = '') => `<div class="fk ${cls}">${icone ? `<span class="fki ${cls}">${ic(icone, 22)}</span>` : ''}<div><span>${rot}</span><b>${val}</b>${sub ? `<small>${sub}</small>` : ''}</div></div>`;
const parcial = R => R.pend.length ? `<p class="fPar">${ic('neutro', 16)}<span><b>Resultado parcial.</b> ${f.esc(R.pend.join('; '))}.</span></p>` : '';
const notaDiv = R => R.div !== 'todas' && R.estimado ? '<p class="sim">Despesas gerais e compartilhadas entram nesta divisão por rateio: são estimativas gerenciais.</p>' : '';
function fGeral(P) {
  const R = dreFin(P), Pa = { ini: P.antIni, fim: P.antFim, iniS: CALC.iso(P.antIni), fimS: CALC.iso(P.antFim) }, A = dreFin(Pa), ctx = 'período anterior';
  const desp = r => r.variaveis + r.fixas + r.tributos + r.financeiro, dir = r => r.cpv;
  const ct = contas(30).filter(e => !['paga', 'cancelada'].includes(e.sit)).slice(0, 6), al = alertasFin();
  const kp = kc({ ic: 'moedas', rot: 'Receita bruta', val: f.brl0(R.bruta), d: varia(R.bruta, A.bruta, { ctx }), cls: 'ouro' })
    + kc({ ic: 'caixa', rot: 'Custos diretos', val: f.brl0(dir(R)), d: varia(dir(R), dir(A), { inv: true, ctx }), sub: R.pend.some(x => /custos/.test(x)) ? 'parcial' : '', cls: 'verm' })
    + kc({ ic: 'recibo', rot: 'Despesas', val: f.brl0(desp(R)), d: varia(desp(R), desp(A), { inv: true, ctx }), cls: 'navy' })
    + kc({ ic: 'barras', rot: R.pend.length ? 'Resultado estimado (parcial)' : 'Resultado estimado', val: brlS(Math.round(R.resultado)), d: varia(R.resultado, A.resultado, { ctx }), cls: 'ouro' + (R.resultado < 0 ? ' crit' : '') });
  // cascata: receita bruta → deduções → custos diretos → despesas → resultado
  const passos = [['Receita bruta', R.bruta, 'in'], ...(R.deducoes ? [['Deduções', -R.deducoes, 'out']] : []), ['Custos diretos', -dir(R), 'out'], ['Despesas', -desp(R), 'out'], ['Resultado estimado', R.resultado, 'fim']];
  let acc = 0; const barras = passos.map(([n, v, t]) => { let a, b; if (t === 'in') { a = 0; b = v; acc = v; } else if (t === 'out') { a = acc + v; b = acc; acc = a; } else { a = Math.min(0, v); b = Math.max(0, v); } return { n, v, t, a, b }; });
  const lo0 = Math.min(0, ...barras.map(x => x.a)), hi0 = Math.max(1, ...barras.map(x => x.b)), E1 = escala(hi0 - lo0), t0 = Math.floor(lo0 / E1.passo) * E1.passo, nT = Math.ceil((hi0 + (hi0 - lo0) * .08 - t0) / E1.passo), top = t0 + nT * E1.passo, Yp = v => (v - t0) / (top - t0) * 100;
  const casc = `<div class="vc wf"><div class="yx">${Array.from({ length: nT + 1 }, (_, k) => `<span>${f.brl0(top - E1.passo * k)}</span>`).join('')}</div><div class="pl" style="--z:${Yp(0)}%"><div class="cs" role="img" aria-label="${barras.map(x => `${x.n}: ${brlS(x.v)}`).join('; ')}">${barras.map((x, k) => { const baixo = x.t === 'out' && Yp(x.a) > 14; return `<div><i class="${x.t === 'fim' && x.v < 0 ? 'out' : x.t}" style="bottom:${Yp(x.a)}%;height:${Math.max(.6, Yp(x.b) - Yp(x.a))}%"><em class="${baixo ? 'b' : 'a'}">${x.t === 'out' ? '− ' + f.brl0(-x.v) : brlS(Math.round(x.v))}</em></i>${k < barras.length - 1 ? `<u style="bottom:${Yp(x.t === 'in' ? x.b : x.a)}%"></u>` : ''}</div>`; }).join('')}</div></div><div class="xx">${barras.map(x => `<span>${x.n}</span>`).join('')}</div></div>
    <p class="vdLeg c"><span><i class="lg in"></i>Receita</span><span><i class="lg out"></i>Redução (custos e despesas)</span><span><i class="lg fim"></i>Resultado</span></p>`;
  // despesas por categoria (inclui taxas de pagamento)
  const cat = {}; for (const t of ['fixa', 'variavel', 'tributo', 'financeira']) for (const { e, v } of R.itens[t]) { const n = catCurta(e.cat); cat[n] = (cat[n] || 0) + v; }
  if (R.taxas) cat['Taxas de pagamento'] = (cat['Taxas de pagamento'] || 0) + R.taxas;
  let lst = Object.entries(cat).filter(([, v]) => v > 0.004).sort((a, b) => b[1] - a[1]); if (lst.length > 6) { const r = lst.slice(5).reduce((a, [, v]) => a + v, 0); lst = [...lst.slice(0, 5), ['Outras', r]]; }
  const totD = lst.reduce((a, [, v]) => a + v, 0), E2 = escala(Math.max(1, ...lst.map(x => x[1])));
  const hb = lst.length ? `<div class="hbC">${lst.map(([n, v]) => `<div class="hbL"><span>${f.esc(n)}</span><i><u style="width:${v / E2.max * 100}%"></u><em>${f.brl0(v)} (${pc1(v / totD)})</em></i></div>`).join('')}<div class="hbX"><span></span><p>${[0, 1, 2, 3, 4].map(k => `<span>${f.brl0(E2.passo * k)}</span>`).join('')}</p></div></div>` : '<p class="vazio">Nenhuma despesa lançada no período.</p>';
  // resultado por divisão
  const dv = ['delivery', 'store', 'eventos'].map(k => [k, dreFin(P, k)]).filter(([k, r]) => k !== 'eventos' || r.bruta || desp(r)), icD = { delivery: 'moto', store: 'loja', eventos: 'agenda' }, nD = { delivery: 'Clube Pipoca Delivery', store: 'Clube Pipoca Store (retirada)', eventos: 'Tonico Pipoqueiro — Eventos' };
  const alo = r => r.fixas + r.tributos + r.financeiro, lin = (n, r, tot) => `<tr${tot ? ' class="tot"' : ''}><td>${n}</td><td class="r">${f.n(r.qtd)}</td><td class="r">${f.brl(r.bruta)}</td><td class="r">${f.brl(r.cpv)}</td><td class="r">${brlS(r.mc)}</td><td class="r">${f.brl(alo(r))}</td><td class="r"><b class="${r.resultado < 0 ? 'neg' : 'pos'}">${brlS(r.resultado)}</b></td><td class="r">${pc1(r.ml)}</td></tr>`;
  const tab = `<div class="scroll" tabindex="0" role="region" aria-label="Resultado por divisão"><table class="tab g stack"><thead><tr><th>Divisão</th><th class="r">Pedidos</th><th class="r">Receita bruta</th><th class="r">Custos diretos</th><th class="r">Margem de contribuição</th><th class="r">Despesas alocadas</th><th class="r">Resultado estimado</th><th class="r">Margem final</th></tr></thead><tbody>${dv.map(([k, r]) => lin(`<span class="ti">${ig(icD[k], 18)}${nD[k]}</span>`, r)).join('')}${lin('Total', R, true)}</tbody></table></div>`;
  return `${parcial(R)}<div class="kp4">${kp}</div>
    <div class="fG2"><div class="card"><h2>Composição do resultado (cascata)</h2>${casc}</div><div class="card"><h2>Despesas por categoria</h2>${hb}</div></div>
    <div class="card"><h2>Resultado por divisão</h2>${tab}${R.estimado ? '<p class="nota">Despesas gerais e compartilhadas entram em cada divisão por rateio: são estimativas gerenciais.</p>' : ''}</div>
    <div class="fG2 b"><div class="card"><div class="cardH"><h2>Contas a pagar <small>próximos 30 dias</small></h2><button class="lk" data-ft="contas">ver todas</button></div>${tabContas(ct, false)}</div>
      <div class="card"><div class="cardH"><h2>Ponto de equilíbrio e alertas</h2></div><p class="pe1"><span>Ponto de equilíbrio</span><b>${R.pe == null ? '—' : f.brl(R.pe)}</b><small>${R.pe == null ? 'Sem margem de contribuição positiva no período.' : 'receita líquida mínima no período para cobrir custos, despesas e tributos'}</small></p><ul class="alst">${al.length ? alHTML(al) : '<li><span>Nenhum alerta agora.</span></li>'}</ul></div></div>`;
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
    ${R.prodCusto.length ? `<div class="bloco fCard" style="margin-bottom:18px"><h2>Despesas tratadas como custo de produção <span>fora do rateio</span></h2><ul class="lista">${R.prodCusto.map(e => `<li class="sl"><span>${f.esc(e.nome)}<small>${f.esc(nomeCat(e.cat))} · ${fmtM(e.comp)}</small></span><b>${f.brl(e.prev)}</b></li>`).join('')}</ul><p class="sim">Esses valores aparecem no fluxo de caixa. No resultado, entram pelo custo dos produtos, conforme as fichas técnicas (por exemplo, gás por lote), e não são contados de novo nas despesas fixas.</p></div>` : ''}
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
      <select data-ctr="${c.id}" aria-label="Tratamento de ${f.esc(c.nome)}">${[['operacional', 'Despesa operacional (rateada)'], ['indireta', 'Despesa indireta de produção (rateada)'], ['producao', 'Custo de produção pela ficha']].map(([k, t]) => `<option value="${k}" ${(c.trat || 'operacional') === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <span class="fCb"><button class="qi" data-fx="cmv" data-id="${c.id}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir">↑</button><button class="qi" data-fx="cmv" data-id="${c.id}" data-d="1" ${i === n - 1 ? 'disabled' : ''} aria-label="Descer">↓</button>
      <button class="qi" data-fx="cat" data-id="${c.id}">${c.ativo ? 'Inativar' : 'Reativar'}</button>${usada(c.id) ? '' : `<button class="qi" data-fx="cdel" data-id="${c.id}">Excluir</button>`}
      ${c.pai ? `<select data-cmv="${c.id}" aria-label="Mover para a categoria">${tops.map(t => `<option value="${t.id}" ${t.id === c.pai ? 'selected' : ''}>${f.esc(t.nome)}</option>`).join('')}</select>` : ''}</span></div>
      ${subs ? `<ul>${subs.map((s, j) => linha(s, null, j, subs.length)).join('')}<li><button class="qi" data-fx="csub" data-id="${c.id}">+ Subcategoria</button></li></ul>` : ''}</li>`;
  abrir(`<button class="x" data-a="fechar" aria-label="Fechar">✕</button><span class="st info">Categorias de despesa</span><h2>Categorias e subcategorias</h2>
    <p class="sim" style="margin:0">Renomeie direto no campo. "Custo de produção pela ficha" serve para gás, energia e outros custos já lançados nas fichas por lote: essas despesas aparecem no caixa, mas não entram de novo no rateio nem nas despesas fixas. Categoria com despesas não pode ser excluída, só inativada. Mudar uma subcategoria de categoria leva as despesas junto e fica no histórico.</p>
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
  g.addEventListener('change', e => { const t = e.target;
    if (t.dataset.cn) { const c = catF(t.dataset.cn), v = t.value.trim(); if (v.length < 2) { t.value = c.nome; return toast('Nome muito curto.'); } return finRpc('admin_fin_category_save', { p_id: c.id, p_data: { name: v } }, 'Categoria renomeada', reabre); }
    if (t.dataset.ctr) return finRpc('admin_fin_category_save', { p_id: t.dataset.ctr, p_data: { treatment: t.value } }, t.value === 'producao' ? 'Marcada como custo de produção: sai do rateio e das despesas fixas da DRE' : 'Tratamento da categoria alterado', reabre);
    if (t.dataset.ctp) return finRpc('admin_fin_category_save', { p_id: t.dataset.ctp, p_data: { kind: t.value } }, 'Tipo da categoria alterado', reabre);
    if (t.dataset.cmv) { const n = FN.desp.filter(x => x.cat === t.dataset.cmv).length; return finRpc('admin_fin_category_save', { p_id: t.dataset.cmv, p_data: { parent_id: t.value } }, `Subcategoria transferida${n ? ` com ${n} ${n > 1 ? 'despesas' : 'despesa'}` : ''}`, reabre); }
    const fm = t.form; if (fm && fm.getAttribute('id') === 'fEd') { if (t.name === 'div') fm.querySelector('.fRat').hidden = t.value !== 'compartilhada'; if (t.name === 'crit') fm.querySelector('.fF3').hidden = t.value !== 'manual'; if (t.name === 'rec') fm.querySelector('.fRecN').hidden = t.value !== 'personalizada'; }
  });
}
/* ---------- rentabilidade do pedido ---------- */
function rentPedido(code) {
  const o = D.vendas.find(x => x.code === code); if (!o) return toast('Pedido fora do período carregado.');
  const linhas = (o.items || []).map(l => { const c = custoLinha(l); return { nome: `${l.quantity}× ${l.name || l.product_id}${l.flavor?.name ? ' · ' + l.flavor.name : ''}${l.with_cheese ? ' · com queijo' : ''}`, v: c.prod + c.emb, pend: c.pend }; });
  const cp = custoPedido(o.mode), custo = linhas.reduce((a, l) => a + l.v, 0) + cp.emb, pend = [...new Set([...linhas.flatMap(l => l.pend), ...cp.pend])];
  const t = taxasPedido(o), div = divDeO(o), P = perFin('mesAnt'), R = dreFin(P, div), fixas = R.fixas + R.tributos + R.financeiro, n = (o.items || []).reduce((a, l) => a + (Number(l.quantity) || 0), 0), un = unidadesPer(P, div), crit = FN.rateioUnid || 'faturamento';
  const RT = R.qtd && fixas > 0 ? (crit === 'pedidos' ? { v: fixas / R.qtd, txt: `${f.brl(fixas)} ÷ ${R.qtd} pedidos` } : crit === 'produtos' ? (un ? { v: n * fixas / un, txt: `${n} ${n === 1 ? 'produto' : 'produtos'} × ${f.brl(fixas / un)}` } : null) : CALC.rateio({ crit, preco: valor(o), fixas, receita: R.liquida })) : null;
  const rat = RT ? RT.v : 0, X = CALC.demo({ preco: valor(o), custo, taxaFixa: t.v, rateio: rat });
  abrir(`<button class="x" data-a="fechar" aria-label="Fechar">✕</button><span class="st info">Rentabilidade do pedido</span><h2>Pedido ${f.esc(o.code)}</h2><p class="sim" style="margin:0">${new Date(o.created_at).toLocaleString('pt-BR')} · ${f.esc(o.payment)} · ${o.mode === 'Entrega' ? 'Delivery' : 'Store'}</p>
    <article class="dm"><dl class="dmL">${linhas.map(l => `<div><dt>${f.esc(l.nome)}</dt><dd>${l.pend.length ? '<span class="fs neutro">parcial</span> ' : ''}${f.brl(l.v)}</dd></div>`).join('')}${cp.itens.length ? `<div><dt>Materiais por pedido (${f.esc(cp.itens.join(', '))})</dt><dd>${f.brl(cp.emb)}</dd></div>` : ''}</dl>
    <dl class="dmL t"><div class="b"><dt>Valor do pedido</dt><dd>${f.brl(valor(o))}</dd></div><div class="b"><dt>Custo direto total</dt><dd>${f.brl(custo)}</dd></div><div class="b v"><dt>Lucro bruto</dt><dd>${brlS(X.lucroBruto)} · ${pc1(X.mb)}</dd></div><div><dt>Taxa de pagamento</dt><dd>${t.pend ? '<span class="fs neutro">sem regra</span>' : '− ' + f.brl(t.v)}</dd></div><div class="b"><dt>Margem de contribuição</dt><dd>${brlS(X.mc)}</dd></div><div><dt>Rateio das despesas operacionais<small>${RT ? f.esc(P.rot + ' · ' + RT.txt) : 'sem base no mês anterior'}</small></dt><dd>${RT ? '− ' + f.brl(rat) : '—'}</dd></div></dl>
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
/* estoque por categoria: uma tabela por categoria, os mesmos registros em Compras e em Produtos */
// situação pelo mínimo cadastrado: verde regular, amarelo no mínimo ou dado pendente, vermelho abaixo, cinza inativo
function sitEst(i) {
  if (!i.ativo) return ['cz', 'Inativo', 'item inativo'];
  if (i.est != null && i.est < 0) return ['vm', 'Conferir', 'estoque negativo: confira a contagem'];
  if (i.prod) return i.est === 0 ? ['vm', 'Esgotado', 'sem unidades em estoque'] : i.custo == null ? ['am', 'Pendente', 'custo de compra pendente'] : ['ok', 'OK', 'estoque regular'];
  if (i.min != null && i.est < i.min - 1e-9) return ['vm', 'Abaixo do mínimo', 'estoque abaixo do mínimo cadastrado'];
  if (i.custo == null) return ['am', 'Pendente', 'custo médio pendente'];
  if (i.min == null) return ['am', 'Pendente', 'estoque mínimo não definido'];
  if (Math.abs(i.est - i.min) < 1e-9) return ['am', 'No mínimo', 'estoque igual ao mínimo cadastrado'];
  return ['ok', 'OK', 'estoque regular'];
}
const GRP_PROD = '__prontos';
function gruposEst() {
  const cats = (E().stock_categories || []).slice().sort((a, b) => a.sort - b.sort), its = ITENS(true);
  const g = cats.map(c => ({ id: c.id, nome: c.name, sub: c.active ? KIND[c.kind] : 'categoria inativa', c, its: its.filter(i => !i.prod && i.cat === c.id) }));
  const pr = its.filter(i => i.prod); if (pr.length) g.push({ id: GRP_PROD, nome: 'Bebidas e doces', sub: 'comprados prontos; o cadastro fica no cardápio', its: pr });
  return g;
}
function tabelasEst(el, busca, catSel) {
  const q = (busca || '').trim().toLowerCase(), G = gruposEst(), cats = (E().stock_categories || []).slice().sort((a, b) => a.sort - b.sort);
  const qt = (v, u) => v == null ? '—' : f.n(v), cm = v => v == null ? '—' : brl4(v);
  const linha = i => { const [c, t, d] = sitEst(i), u = UN[i.un], pac = i.x && i.x.pack_unit ? `compra em ${i.x.pack_unit} de ${f.n(i.x.pack_qty)} ${u}` : '';
    return `<tr class="${i.ativo ? '' : 'inat'}"><td>${f.esc(i.nome)}${pac ? `<small>${pac}</small>` : ''}</td><td>${u}</td><td class="r">${qt(i.est)}</td><td class="r">${i.prod ? '—' : qt(i.min)}</td><td class="r">${cm(i.custo)}</td>
      <td class="c"><span class="sitP ${c}" title="${d}">${t}<span class="vh">: ${d}</span></span></td>
      <td class="ac"><button type="button" class="btn xs" data-entra="${i.k}" ${i.ativo ? '' : 'disabled'} aria-label="Registrar compra de ${f.esc(i.nome)}">Compra</button><button type="button" class="btn xs" ${i.prod ? `data-pest="${i.id}"` : `data-mat="${i.id}"`} aria-label="Editar ${f.esc(i.nome)}">Editar</button></td></tr>`; };
  const vis = G.filter(g => !catSel || catSel === 'todas' || g.id === catSel);
  el.innerHTML = vis.length ? vis.map(g => {
    const its = g.its.filter(i => !q || i.nome.toLowerCase().includes(q)).sort((a, b) => (b.ativo - a.ativo));
    if (q && !its.length) return '';
    const j = cats.findIndex(c => c.id === g.id);
    return `<section class="estC${g.c && !g.c.active ? ' inat' : ''}" aria-label="${f.esc(g.nome)}"><div class="estCH"><h3>${f.esc(g.nome)}${g.c && !g.c.active ? ' <small>(inativa)</small>' : ''}</h3>
      <span class="catBts">${g.c ? `<button type="button" class="lkA mut" data-cated="${g.id}">Editar categoria</button><button type="button" class="qiS" data-catmv="${g.id}" data-d="-1" ${j > 0 ? '' : 'disabled'} aria-label="Subir ${f.esc(g.nome)}">↑</button><button type="button" class="qiS" data-catmv="${g.id}" data-d="1" ${j < cats.length - 1 ? '' : 'disabled'} aria-label="Descer ${f.esc(g.nome)}">↓</button><button type="button" class="lkA" data-novomat="${g.id}" ${g.c.active ? '' : 'disabled'}>+ Adicionar item</button>` : '<span class="nota">itens do cardápio, comprados prontos</span>'}</span></div>
      <div class="scroll" tabindex="0" role="region" aria-label="Materiais de ${f.esc(g.nome)}"><table class="tab estT stack"><thead><tr><th>Material</th><th>Unidade</th><th class="r">Estoque atual</th><th class="r">Estoque mínimo</th><th class="r">Custo médio</th><th class="c">Situação</th><th>Ações</th></tr></thead>
      <tbody>${its.map(linha).join('') || `<tr><td colspan="7" class="nota">Nenhum material nesta categoria. Use "+ Adicionar item".</td></tr>`}</tbody></table></div></section>`;
  }).join('') || `<p class="vazio">Nenhum material com "${f.esc(busca)}".</p>` : `<p class="vazio">${D.E ? 'Nenhuma categoria cadastrada. Use "+ Nova categoria".' : 'Carregando…'}</p>`;
}
const opcoesCat = (sel, v) => { if (document.activeElement === sel) return; sel.innerHTML = '<option value="todas">Todas as categorias</option>' + gruposEst().map(g => `<option value="${g.id}" ${v === g.id ? 'selected' : ''}>${f.esc(g.nome)}</option>`).join(''); if (![...sel.options].some(o => o.value === v)) sel.value = 'todas'; };
// clique nos botões das tabelas de estoque (as duas telas)
async function cliqueEst(b) {
  const ds = b.dataset;
  if (ds.entra) { const l = cLin[cLin.length - 1]; if (l && !l.id && !l.q && !l.v) l.id = ds.entra; else cLin.push({ id: ds.entra, q: '', v: '', u: '' }); const k = cLin.findIndex(x => x.id === ds.entra && !x.q); if (atual !== 'compras') location.hash = '#compras'; else { compras(); $('cForm').scrollIntoView({ block: 'start' }); } setTimeout(() => { const n = $('cQ' + k); n && n.focus({ preventScroll: true }); }, 60); return true; }
  if (ds.mat) { materialEd(ds.mat, null, true); return true; }
  if (ds.pest) { produtoEstEd(ds.pest); return true; }
  if (ds.novomat) { materialEd(null, ds.novomat); return true; }
  if (ds.cated) { categoriaEd(ds.cated); return true; }
  if (ds.novacat) { categoriaEd(null); return true; }
  if (ds.catmv) { b.disabled = true; try { await rpc('admin_stock_category_move', { p_id: ds.catmv, p_dir: +ds.d }); await carregarGestao(); const n = document.querySelector(`.tela.on [data-catmv="${ds.catmv}"][data-d="${ds.d}"]`); n && !n.disabled && n.focus(); } catch (x) { if (x instanceof ErroSenha) return sairPorSenha(x.message); toast(x.message); b.disabled = false; } return true; }
  return false;
}
function chipMargem(p, comQueijo) {
  const c = custoPreco(p, comQueijo), mt = meta(p, comQueijo), r = rentab(p.price, c, mt);
  return { c, mt, r, html: r.parcial ? `<span class="st neutro" title="${r.rot}">Custo parcial</span>` : `<span class="st ${r.cls}" title="${r.rot}">${pctF(r.mg)}</span>` };
}
const SITM = { ok: ['ok', 'Dentro da meta'], pendente: ['am', 'Abaixo da meta'], alerta: ['vm', 'Abaixo da mínima'], neutro: ['cz', 'Sem meta'] };
const sitHTML = x => { if (x.r.parcial) return '<span class="sit am">Custo parcial</span>'; if (x.r.lucro < 0) return '<span class="sit vm">Prejuízo</span>'; const [c, t] = SITM[x.r.cls] || SITM.neutro; return `<span class="sit ${c}">${x.mt.desejada == null ? 'Sem meta' : t}</span>`; };
function produtos() {
  const ps = E().products.filter(p => p.active && p.kind !== 'combo').sort(ordem);
  const cats = ['Todas', ...new Set(ps.map(p => catNome(p.category_id)))];
  if (!cats.includes(S.cat)) S.cat = 'Todas';
  if (document.activeElement !== $('prCat')) $('prCat').innerHTML = cats.map(c => `<option value="${f.esc(c)}" ${S.cat === c ? 'selected' : ''}>${f.esc(c === 'Todas' ? 'Todas' : c.replace(/^Pipocas Premium$/, 'Pipocas'))}</option>`).join('');
  const linha = p => { const pip = !!p.flavor_ok && !!p.cheese_free_grams; return { p, pip, sq: chipMargem(p, false), cq: pip ? chipMargem(p, true) : null }; };
  const L = ps.map(linha), fora = p => !p.available || p.stock === 0;
  const sitDe = x => [x.sq, x.cq].filter(Boolean).some(c => c.r.parcial) ? 'parcial' : [x.sq, x.cq].filter(Boolean).some(c => ['alerta', 'pendente'].includes(c.r.cls) || c.r.lucro < 0) ? 'baixo' : 'ok';
  const q = S.busca.toLowerCase(), st = S.prSt || 'todos';
  const vis = L.filter(x => (S.cat === 'Todas' || catNome(x.p.category_id) === S.cat) && (!q || nomeP(x.p).toLowerCase().includes(q)) && (st === 'todos' || (st === 'fora' ? fora(x.p) : sitDe(x) === st)));
  const bx = baixos(), fichasP = L.filter(x => sitDe(x) === 'parcial').length, abaixo = L.filter(x => sitDe(x) === 'baixo').length, nFora = ps.filter(fora).length;
  $('prA').textContent = D.E ? `${ps.length - nFora} de ${ps.length} produtos à venda agora` : 'Carregando…';
  $('prK').innerHTML = kc({ ic: 'caixa', rot: 'Produtos ativos', val: f.n(ps.length), sub: `${ps.length - nFora} à venda agora`, cls: 'ouro' })
    + kc({ ic: 'alerta', rot: 'Materiais abaixo do mínimo', val: f.n(bx.length), cls: 'verm' + (bx.length ? ' crit' : '') })
    + kc({ ic: 'prancheta', rot: 'Fichas pendentes', val: f.n(fichasP), sub: 'custo parcial: falta quantidade ou custo', cls: 'navy' })
    + kc({ ic: 'pct', rot: 'Margens abaixo da meta', val: f.n(abaixo), cls: 'ouro' + (abaixo ? ' crit' : '') });
  const custo = c => c.r.parcial ? '<span class="sit am">Custo parcial</span>' : f.brl(c.c.total);
  const mg = c => c.r.parcial ? '—' : `<b class="${c.r.lucro < 0 ? 'neg' : ''}">${pctF(c.r.mg)}</b>`;
  const mt = c => c.mt.desejada == null ? '—' : '≥ ' + pctF(c.mt.desejada);
  const dois = (x, fn, rot = '') => x.pip ? `${fn(x.sq)}<small>${fn(x.cq)}${rot}</small>` : fn(x.sq), pior = x => x.pip && (x.cq.r.parcial || (!x.sq.r.parcial && (x.cq.r.mg ?? 999) < (x.sq.r.mg ?? 999))) ? x.cq : x.sq;
  $('prT').innerHTML = `<thead><tr><th>Produto</th><th class="r">Preço</th><th class="r">Custo</th><th class="r">Margem</th><th class="r">Meta</th><th>Status</th><th class="r">À venda e ficha</th></tr></thead><tbody>` + (vis.length ? vis.map(x => { const p = x.p, sem = p.stock === 0;
    return `<tr><td><span class="pt">${imgDe(p) ? `<img src="${f.esc(imgDe(p))}" alt="" width="36" height="36" loading="lazy">` : '<span></span>'}<span>${f.esc(nomeP(p))}<small>${E().sold_30d[p.id] || 0} vendidos/30 dias${p.stock != null ? ' · ' + p.stock + ' em estoque' : ''}</small></span></span></td>
      <td class="r">${f.brl(p.price)}</td><td class="r">${dois(x, custo, ' c/ queijo')}</td><td class="r">${dois(x, mg)}</td><td class="r">${dois(x, mt)}</td><td>${sitHTML(pior(x))}</td>
      <td class="r ac2"><label class="sw"><input type="checkbox" data-p="${p.id}" ${p.available && !sem ? 'checked' : ''} ${sem ? 'disabled' : ''} aria-label="${f.esc(nomeP(p))} à venda">${sem ? '<span class="sit vm">sem estoque</span>' : ''}</label><button class="btn sm" data-fi="${p.id}" aria-label="${ficha(p.id).length || p.flavor_ok ? 'Ficha técnica' : 'Precificação'} de ${f.esc(nomeP(p))}">${ficha(p.id).length || p.flavor_ok ? 'Ver ficha' : 'Precificar'}</button></td></tr>`;
  }).join('') : `<tr><td colspan="7"><p class="vazio">${D.E ? 'Nenhum produto com esse filtro. Confira a busca, a categoria ou o status.' : 'Carregando…'}</p></td></tr>`) + '</tbody>';
  // alertas de materiais: abaixo do mínimo e até 20% acima dele
  const perto = ITENS().filter(i => !i.prod && i.min != null && i.est >= i.min && i.est <= i.min * 1.2);
  const al = [...bx.map(i => [i, i.est < 0 ? 'Conferir estoque' : 'Abaixo do mínimo', 'vm']), ...perto.map(i => [i, 'Perto do mínimo', 'am'])];
  $('prAl').innerHTML = `<div class="cardH"><h2>Alertas de estoque</h2><a class="lk" href="#compras">Registrar compra</a></div>${al.length ? `<div class="scroll" tabindex="0" role="region" aria-label="Alertas de estoque"><table class="tab g"><thead><tr><th>Material</th><th class="r">Estoque atual</th><th class="r">Estoque mínimo</th><th>Status</th></tr></thead><tbody>${al.map(([i, t, c]) => `<tr><td>${f.esc(i.nome)}</td><td class="r">${f.n(i.est)} ${UN[i.un]}</td><td class="r">${f.n(i.min)} ${UN[i.un]}</td><td><span class="sit ${c}">${t}</span></td></tr>`).join('')}</tbody></table></div><p class="nota">"Perto do mínimo": até 20% acima do mínimo cadastrado.</p>` : `<p class="vazio">${D.E ? 'Todos os materiais estão acima do mínimo.' : 'Carregando…'}</p>`}`;
  prEvolucao();
  // categorias de materiais + materiais por pedido
  const cats2 = (E().stock_categories || []).slice().sort((a, b) => a.sort - b.sort), todos = ITENS(true).filter(i => !i.prod);
  const linM = i => { const b = (i.min != null && i.est < i.min) || i.est < 0; return `<tr class="${i.ativo ? '' : 'inat'}"><td><button type="button" class="lkT" data-mat="${i.id}" aria-label="Editar ${f.esc(i.nome)}">${f.esc(i.nome)}</button></td><td>${UN[i.un]}</td><td class="r">${i.custo == null ? '<span class="sit am">pendente</span>' : f.brl(i.custo)}</td><td class="r ${b ? 'neg' : ''}">${f.n(i.est)} ${UN[i.un]}</td><td class="r">${i.min == null ? '—' : f.n(i.min) + ' ' + UN[i.un]}</td><td class="r"><button type="button" class="qi" data-entra="i:${i.id}" aria-label="Registrar compra de ${f.esc(i.nome)}">${ig('carrinho', 15)}</button></td></tr>`; };
  const ped = (E().order_materials || []).map(m => ({ m, it: sitem(m.item_id) })).filter(o => o.it);
  $('cats').innerHTML = (cats2.length ? cats2.map((c, j) => {
    const its = todos.filter(i => i.cat === c.id), at = its.filter(i => i.ativo), ina = its.filter(i => !i.ativo);
    return `<div class="card cat${c.active ? '' : ' inat'}"><div class="cardH"><h2>${f.esc(c.name)} <small>(${at.length} ${at.length === 1 ? 'item' : 'itens'})</small></h2><span class="catBts"><button class="btn xs" data-novomat="${c.id}" ${c.active ? '' : 'disabled'}>+ Item</button><button class="qi" data-cated="${c.id}" aria-label="Editar categoria ${f.esc(c.name)}">${ig('lapis', 15)}</button><button class="qi" data-catmv="${c.id}" data-d="-1" ${j ? '' : 'disabled'} aria-label="Subir ${f.esc(c.name)}">↑</button><button class="qi" data-catmv="${c.id}" data-d="1" ${j < cats2.length - 1 ? '' : 'disabled'} aria-label="Descer ${f.esc(c.name)}">↓</button></span></div>
      <p class="nota t">${c.active ? KIND[c.kind] : 'Categoria inativa'}</p>
      <div class="scroll" tabindex="0" role="region" aria-label="${f.esc(c.name)}"><table class="tab g mt"><thead><tr><th>Material</th><th>Unid.</th><th class="r">Custo unitário</th><th class="r">Estoque</th><th class="r">Mínimo</th><th><span class="vh">Ações</span></th></tr></thead><tbody>${at.map(linM).join('') || '<tr><td colspan="6" class="nota">Nenhum material. Use "+ Item".</td></tr>'}</tbody></table></div>
      ${ina.length ? `<details class="inats"><summary>Inativos (${ina.length})</summary><table class="tab g mt"><tbody>${ina.map(linM).join('')}</tbody></table></details>` : ''}</div>`;
  }).join('') : '<div class="card"><p class="vazio">Falta instalar a atualização de materiais no Supabase.</p></div>')
    + `<div class="card cat"><div class="cardH"><h2>Materiais por pedido <small>(${ped.length} ${ped.length === 1 ? 'item' : 'itens'})</small></h2><a class="btn xs" href="#porPed" data-ir="porPed">Editar</a></div><p class="nota t">Usados uma vez em cada pedido, divididos entre os itens</p>
      <div class="scroll" tabindex="0" role="region" aria-label="Materiais por pedido"><table class="tab g mt"><thead><tr><th>Material</th><th>Quando</th><th class="r">Quantidade</th><th class="r">Custo por pedido</th></tr></thead><tbody>${ped.map(({ m, it }) => `<tr><td>${f.esc(it.name)}</td><td>${m.mode === 'todos' ? 'Todos' : m.mode === 'entrega' ? 'Entrega' : 'Retirada'}</td><td class="r">${f.n(m.qty)} ${UN[it.unit]}</td><td class="r">${it.avg_cost == null ? '<span class="sit am">pendente</span>' : f.brl(Number(m.qty) * Number(it.avg_cost))}</td></tr>`).join('') || '<tr><td colspan="4" class="nota">Nenhum material por pedido.</td></tr>'}</tbody></table></div></div>`;
  porPedido(); margensGrupo();
}
// custo unitário ao longo do tempo, com a ficha atual e os custos médios registrados nas movimentações
function prEvolucao() {
  const el = $('prEv'); if (!D.E) { el.innerHTML = ''; return; }
  const ps = E().products.filter(p => p.active && ficha(p.id).length).sort(ordem);
  if (!ps.length) { el.innerHTML = '<h2>Evolução do custo</h2><p class="vazio">Aparece quando houver fichas técnicas.</p>'; return; }
  const mv0 = (E().moves || []).filter(m => m.item_id && m.cost_after != null), comH = ps.find(x => mv0.filter(m => ficha(x.id).some(l => l.item_id === m.item_id)).length >= 1 && ficha(x.id).length);
  if (!ps.some(p => p.id === S.evp)) S.evp = (comH || ps[0]).id;
  const p = prod(S.evp), mv = (E().moves || []).filter(m => m.item_id && m.cost_after != null).sort((a, b) => a.at.localeCompare(b.at));
  const custoEm = (id, t) => { let c = null; for (const m of mv) if (m.item_id === id) { if (m.at <= t) c = Number(m.cost_after); else { if (c == null && m.cost_before != null) c = Number(m.cost_before); break; } } return c == null ? custoDe(sitem(id)) : c; };
  const sab = sabores(p), flv = sab.length ? sab.map(x => x.id).sort((a, b) => custoTot(custoUnit(p.id, false, b)) - custoTot(custoUnit(p.id, false, a)))[0] : null, lin = ficha(p.id, flv);
  const ids = new Set(lin.map(l => l.item_id)), datas = [...new Set(mv.filter(m => ids.has(m.item_id)).map(m => m.at))];
  const val = t => { let s = 0; for (const l of lin) { const c = custoEm(l.item_id, t); if (c == null || !(Number(l.qty) > 0)) return null; s += Number(l.qty) * c; } return s; };
  const pts = datas.map(t => ({ t, v: val(t) })).filter(x => x.v != null), atual = custoUnit(p.id, false, flv), agora = atual.pend.length ? null : custoTot(atual);
  if (agora != null) pts.push({ t: new Date(D.agora).toISOString(), v: agora });
  const mt = meta(p, false), lim = mt.desejada == null ? null : Number(p.price) * (1 - mt.desejada / 100);
  const sel = `<label class="fsel"><span class="vh">Produto</span><select id="prEvP">${ps.map(x => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${f.esc(nomeP(x))}</option>`).join('')}</select></label>`;
  if (pts.length < 2) { el.innerHTML = `<div class="cardH"><h2>Evolução do custo por unidade</h2>${sel}</div><p class="vazio">${atual.pend.length ? 'Custo parcial: complete a ficha para acompanhar a evolução.' : 'O gráfico aparece quando houver mudança registrada no custo médio de algum material da ficha.'}</p>`; return; }
  const ys = pts.map(x => x.v).concat(lim == null ? [] : [lim]), lo = Math.min(...ys), hi = Math.max(...ys), pad = (hi - lo) * .15 || hi * .1 || 1, y0 = Math.max(0, lo - pad), y1 = hi + pad;
  const W = 100, X = k => pts.length === 1 ? 50 : k / (pts.length - 1) * W, Y = v => 100 - (v - y0) / (y1 - y0) * 100, med = pts.reduce((a, x) => a + x.v, 0) / pts.length, v0 = pts[0].v;
  const dt = t => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  el.innerHTML = `<div class="cardH"><h2>Evolução do custo por unidade</h2>${sel}</div>
    <p class="evM">Atual: <b>${f.brl(pts[pts.length - 1].v)}</b> ${varia(pts[pts.length - 1].v, v0, { inv: true, curto: true })} <span>média ${f.brl(med)}${lim != null ? ` · custo máximo para a meta de ${pctF(mt.desejada)}: ${f.brl(lim)}` : ''}</span></p>
    <div class="vc lnC"><div class="yx">${[4, 3, 2, 1, 0].map(k => `<span>${f.brl(y0 + (y1 - y0) * k / 4)}</span>`).join('')}</div>
      <div class="pl" role="img" aria-label="Custo de ${f.esc(nomeP(p))}: ${pts.map(x => `${dt(x.t)} ${f.brl(x.v)}`).join(', ')}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon class="ar" points="0,100 ${pts.map((x, k) => `${X(k)},${Y(x.v)}`).join(' ')} 100,100"/><polyline class="cu" points="${pts.map((x, k) => `${X(k)},${Y(x.v)}`).join(' ')}"/>${lim != null ? `<line class="mt" x1="0" x2="100" y1="${Y(lim)}" y2="${Y(lim)}"/>` : ''}</svg>
        ${pts.map((x, k) => `<b class="pt" style="left:${X(k)}%;bottom:${100 - Y(x.v)}%" data-tip="${dt(x.t)} · ${f.brl(x.v)}"></b>`).join('')}</div>
      <div class="xx j">${pts.map((x, k) => `<span>${k === 0 || k === pts.length - 1 || pts.length < 7 ? dt(x.t) : ''}</span>`).join('')}</div></div>
    <p class="vdLeg"><span><i class="lg cu"></i>Custo (${flv && sab.length > 1 ? 'sabor de maior custo, ' : ''}sem queijo)</span>${lim != null ? '<span><i class="lg mt"></i>Custo máximo para a meta</span>' : ''}</p>`;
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
function materialEd(id, catPadrao, deCompras) {
  const it = id ? sitem(id) : null, ligado = it && (E().linked || []).includes(it.id), cats = (E().stock_categories || []).slice().sort((a, b) => a.sort - b.sort);
  abrir(`<button class="x" data-a="fechar" aria-label="Fechar">✕</button><span class="st info">${it ? 'Material' : 'Novo material'}</span><h2>${it ? f.esc(it.name) : 'Adicionar item'}</h2>
    ${it ? `<p class="sim" style="margin:0">Em estoque: ${f.n(it.qty)} ${UN[it.unit]} · custo médio ${it.avg_cost == null ? 'pendente' : f.brl(it.avg_cost) + ' por ' + UN[it.unit]}. Quantidade e custo se ajustam em Compras e entradas, na lista de estoque, ou por uma compra.</p>` : '<p class="sim" style="margin:0">O material entra com estoque zero e custo pendente. Registre a primeira compra ou digite a contagem e o custo na lista.</p>'}
    <form id="matF" class="fxg">
      <label class="fxc" style="grid-column:1/-1">Nome<input type="text" name="name" maxlength="60" value="${it ? f.esc(it.name) : ''}" required autocomplete="off"><small>Ex.: Sacolinha, Etiqueta adesiva, Lacre de segurança, Guardanapo, Açúcar</small></label>
      <label class="fxc">Categoria<select name="category_id">${cats.filter(c => c.active || (it && c.id === it.category_id)).map(c => `<option value="${c.id}" ${(it ? it.category_id : catPadrao) === c.id ? 'selected' : ''}>${f.esc(c.name)}</option>`).join('')}</select><small>${it ? 'Trocar aqui transfere o material de categoria.' : '&nbsp;'}</small></label>
      <label class="fxc">Unidade de estoque e custo<select name="unit" ${ligado ? 'disabled' : ''}>${Object.keys(UNL).map(u => `<option value="${u}" ${(it ? it.unit : 'un') === u ? 'selected' : ''}>${UNL[u]}</option>`).join('')}</select><small>${ligado ? 'Não muda depois de ter histórico ou estar numa ficha.' : 'Como o material é contado e usado.'}</small></label>
      <label class="fxc">Embalagem de compra<select name="pack_unit"><option value="">Nenhuma (compra na própria unidade)</option>${PACOTES.map(u => `<option value="${u}" ${it && it.pack_unit === u ? 'selected' : ''}>${UNL[u]}</option>`).join('')}</select><small>Ex.: pacote com 100 sacolinhas</small></label>
      <label class="fxc">Unidades por embalagem<input type="text" inputmode="decimal" name="pack_qty" value="${it && it.pack_qty != null ? f.dec(it.pack_qty, 3).replace('.', ',') : ''}" placeholder="—"><small>quantas unidades de estoque vêm em cada uma</small></label>
      ${it && deCompras ? `<label class="fxc">Estoque atual (${UN[it.unit]})<input type="text" inputmode="decimal" name="qty" value="${f.dec(it.qty, 3).replace('.', ',')}"><small>contagem; o ajuste fica no histórico</small></label>
      <label class="fxc">Custo médio (R$ por ${UN[it.unit]})<input type="text" inputmode="decimal" name="avg_cost" value="${it.avg_cost == null ? '' : f.dec(it.avg_cost, 4).replace('.', ',')}" placeholder="pendente"><small>as compras recalculam sozinhas</small></label>` : ''}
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
      if (it) { d.active = F.active.checked;
        if (deCompras) { const nq = num(F.qty.value), nc = num(F.avg_cost.value);
        const mudouQ = nq == null || Math.abs(nq - Number(it.qty)) > 1e-9;
        if (mudouQ && (nq == null || !(nq >= 0))) return ($('matErr').textContent = 'Informe o estoque atual (zero ou mais).');
        if (nc != null && !(nc >= 0)) return ($('matErr').textContent = 'O custo médio é um número igual ou maior que zero.');
        if (mudouQ) d.qty = nq;
        if (it.avg_cost == null ? nc != null : nc == null || Math.abs(nc - Number(it.avg_cost)) > 1e-9) d.avg_cost = nc; }
        await rpc('admin_stock_item_save', { p_id: it.id, p_changes: d }); toast('Material salvo'); }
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
function produtoEstEd(pid) {
  const p = prod(pid); if (!p) return;
  abrir(`<button class="x" data-a="fechar" aria-label="Fechar">✕</button><span class="st info">Comprado pronto</span><h2>${f.esc(nomeP(p))}</h2>
    <p class="sim" style="margin:0">O cadastro, a foto e o preço ficam no cardápio. Aqui se ajustam o estoque e o custo de compra.</p>
    <form id="pestF" class="fxg">
      <label class="fxc">Estoque (unidades)<input type="text" inputmode="numeric" name="stock" value="${p.stock == null ? '' : p.stock}" placeholder="livre"><small>vazio = sem controle; ao chegar a zero, esgota na loja</small></label>
      <label class="fxc">Custo de compra (R$ por unidade)<input type="text" inputmode="decimal" name="cost" value="${p.cost == null ? '' : f.dec(p.cost, 4).replace('.', ',')}" placeholder="pendente"><small>as compras recalculam o custo médio</small></label>
      <p class="erroC" id="pestErr" role="alert" style="grid-column:1/-1"></p>
      <div class="ac" style="grid-column:1/-1"><button class="btn pri" type="submit">Salvar</button><button class="btn" type="button" data-a="fechar">Cancelar</button><button class="btn" type="button" data-a="pestFi" data-c="${p.id}">Abrir precificação</button></div>
    </form>`);
  $('pestF').onsubmit = async e => {
    e.preventDefault(); const F = e.target.elements, st = F.stock.value.trim() === '' ? null : num(F.stock.value), c = num(F.cost.value), ch = {};
    if (st != null && !(Number.isInteger(st) && st >= 0)) return ($('pestErr').textContent = 'O estoque é um número inteiro de unidades, zero ou mais.');
    if (c != null && !(c >= 0)) return ($('pestErr').textContent = 'O custo é um número igual ou maior que zero.');
    if (st !== (p.stock == null ? null : Number(p.stock))) ch.stock = st;
    if (p.cost == null ? c != null : c == null || Math.abs(c - Number(p.cost)) > 1e-9) ch.cost = c;
    if (!Object.keys(ch).length) return fechar();
    try { await rpc('admin_update_product', { p_id: p.id, p_changes: ch }); toast(`${nomeP(p)}: estoque e custo salvos`); fechar(); await carregarGestao(); }
    catch (x) { if (x instanceof ErroSenha) return sairPorSenha(x.message); $('pestErr').textContent = x.message; }
  };
}
async function excluirAlgo(b, nome, args, msg) {
  if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Confirmar exclusão'; b.classList.add('pri'); return; }
  b.disabled = true;
  try { await rpc(nome, args); toast(msg); fechar(); await carregarGestao(); }
  catch (x) { if (x instanceof ErroSenha) return sairPorSenha(x.message); toast(x.message); b.disabled = false; }
}

/* ---------- gaveta: ficha técnica, precificação e rentabilidade ---------- */
/* ---------- ficha técnica em janela com abas ---------- */
let fichaEd = null;
const FTAB = [['comp', 'Composição'], ['var', 'Sabores e variações'], ['prec', 'Precificação'], ['dem', 'Rentabilidade']];
const GNOME = { ing: 'Ingredientes', emb: 'Embalagens', mat: 'Materiais de consumo' };
const grupoIt = it => it.kind === 'insumo' ? 'ing' : it.kind === 'embalagem' ? 'emb' : 'mat';
const custoFicha = k => fichaEd && fichaEd.custos[k] !== undefined ? fichaEd.custos[k] : custoDe(sitem(k));
const semSab = n => String(n || '').replace(/\s*\(.*\)$/, '');
const qtyLinha = l => l.ap === 'lote' ? (Number(l.by) > 0 ? (Number(l.bq) || 0) / Number(l.by) : 0) : (Number(l.q) || 0);
// custo de uma linha da ficha em edição (por unidade do produto)
function custoLinhaEd(l) {
  const it = sitem(l.id), cu = custoFicha(l.id), fa = fator(l.u, it), q = qtyLinha(l);
  if (!(q > 0)) return { v: null, falta: 'q' };
  if (fa == null) return { v: null, falta: 'u' };
  if (cu == null || !(cu > 0)) return { v: null, falta: 'c' };
  return { v: q * fa * cu };
}
// composição de uma unidade: sabor flv, variação 'sem' | 'com' | 'adic'
function fichaCalc(flv, vari) {
  const p = prod(fichaEd.pid), L = [], pend = [];
  const temFicha = fichaEd.linhas.length > 0 || p.flavor_ok;
  fichaEd.linhas.forEach((l, k) => {
    if (l.flv !== '*' && l.flv !== flv) return; const it = sitem(l.id), c = custoLinhaEd(l);
    L.push({ k, nome: it.name, grupo: grupoIt(it), v: c.v, l, it });
    if (c.falta) pend.push({ tipo: 'bruto', k, txt: `${it.name}: ${c.falta === 'q' ? 'sem quantidade' : c.falta === 'u' ? 'unidade incompatível' : 'sem custo médio'}`, sel: c.falta === 'c' ? `[data-fc="${l.id}"]` : `[data-fq="${k}"],[data-fbq="${k}"]` });
  });
  if (!temFicha) { L.push({ nome: 'Custo de compra (custo médio)', grupo: 'ing', v: p.cost == null ? null : Number(p.cost) }); if (p.cost == null || !(Number(p.cost) > 0)) pend.push({ tipo: 'bruto', txt: `${nomeP(p)}: sem custo de compra`, tab: 'comp' }); }
  if (p.flavor_ok && !fichaEd.linhas.some(l => sitem(l.id)?.kind === 'insumo')) pend.push({ tipo: 'bruto', txt: 'Ficha sem ingredientes', sel: '#fAdd' });
  if (vari !== 'sem' && p.cheese_free_grams) { const qj = sitem('queijo'), v = custoFicha('queijo'); const ok = qj && v != null && v > 0; L.push({ nome: `Queijo — ${p.cheese_free_grams} g`, grupo: 'ing', v: ok ? p.cheese_free_grams * (fator('g', qj) || 0.001) * v : null, queijo: true }); if (!ok) pend.push({ tipo: 'bruto', k: 'qj', txt: 'Queijo: sem custo médio', sel: '[data-fc="queijo"]' }); }
  const adic = prod('adicional-queijo');
  if (vari === 'adic' && adic) { const c = custoUnit('adicional-queijo', false); L.push({ nome: `Queijo adicional — ${adic.cheese_free_grams || 100} g`, grupo: 'ing', v: c.pend.length ? null : c.prod + c.emb, adic: true }); if (c.pend.length) pend.push({ tipo: 'bruto', txt: 'Adicional de queijo: ' + c.pend.join(', ') }); }
  const custo = L.reduce((a, l) => a + (l.v || 0), 0);
  const preco = Number(p.price) + (vari === 'adic' && adic ? Number(adic.price) : 0);
  return { L, pend, custo, preco, g: k => L.filter(l => l.grupo === k).reduce((a, l) => a + (l.v || 0), 0) };
}
const sabores = p => p.flavor_ok ? (E().flavors || []) : [];
const varOk = p => p.cheese_free_grams ? [['sem', 'Sem queijo'], ['com', 'Com queijo incluso'], ...(prod('adicional-queijo') ? [['adic', 'Com queijo adicional']] : [])] : [];
// preço único para os sabores: a sugestão usa o sabor de maior custo
function piorSabor(vari) { const p = prod(fichaEd.pid), ss = sabores(p); let pior = null, s0 = null; for (const s of (ss.length ? ss.map(x => x.id) : [null])) { const c = fichaCalc(s, vari); if (!pior || c.custo > pior.custo || (c.pend.length && !pior.pend.length)) { pior = c; s0 = s; } } return { ...pior, flv: s0 }; }
function metaEd(vari) { const p = prod(fichaEd.pid), mt0 = meta(p, vari !== 'sem'), ed = fichaEd.mg[mt0.ref] || {}; return { ...mt0, desejada: ed.d !== undefined ? ed.d : mt0.desejada, minima: ed.m !== undefined ? ed.m : mt0.minima }; }

const ICO = {
  moedas: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v4c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 10v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4M5 14v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4"/>',
  grafico: '<path d="M4 20h16M7 16v-3M11 16V9M15 16v-5M19 16V6M5 11l5-5 4 3 5-5"/>', alvo: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12l7-7M16 5h3v3"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>', tigela: '<path d="M3 11h18a9 9 0 0 1-18 0zM7 8c1-2 3-3 5-3s4 1 5 3"/>', caixa: '<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>', sacola: '<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
  lapis: '<path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/>', lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>' };
const icF = (k, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;
function fichaTec(pid, manter) {
  const p = prod(pid); if (!p) return;
  if (!manter) {
    const linhas = ficha(pid).sort((a, b) => E().items.findIndex(i => i.id === a.item_id) - E().items.findIndex(i => i.id === b.item_id)).map(r => {
      const it = sitem(r.item_id), u = r.unit_used && fator(r.unit_used, it) ? r.unit_used : unFicha(it), fa = fator(u, it);
      if (r.batch_yield) { const by = Number(r.batch_yield), bq = Math.round(Number(r.batch_qty) / fa * 10000) / 10000; return { id: r.item_id, flv: r.flavor || '*', u, ap: 'lote', bq, by, q: bq / by }; }
      return { id: r.item_id, flv: r.flavor || '*', u, ap: 'produto', q: Math.round(Number(r.qty) / fa * 10000) / 10000 };
    });
    fichaEd = { pid, custos: {}, mg: {}, linhas, tab: 'comp', flv: sabores(p)[0]?.id || null, v: 'sem', ps: null, dm: { fp: 'pix', modo: 'Entrega', base: 'mesAnt', itens: null }, conf: null, apl: null, edit: null };
  }
  fichaEd.orig = estadoFicha();
  const p0 = prod(pid);
  abrir(`<div id="fmRoot" class="fmRoot" role="document"><div class="fmBar"><h2 id="fmTitulo">Ficha técnica — ${f.esc(nomeP(p0))}</h2><button class="x" type="button" data-a="fechar" aria-label="Fechar a ficha técnica">✕</button></div>
    <div class="fmScroll"><header class="fmHead" id="fmHead">${fmCab()}</header>
      <div class="fmTabs" role="tablist" aria-label="Seções da ficha técnica">${FTAB.map(([k, t]) => `<button role="tab" type="button" data-ftab="${k}" id="fmt-${k}" aria-controls="fmBody" aria-selected="${fichaEd.tab === k}" tabindex="${fichaEd.tab === k ? 0 : -1}">${t}</button>`).join('')}</div>
      <div class="fmBody" id="fmBody" role="tabpanel" aria-labelledby="fmt-${fichaEd.tab}" tabindex="0">${fmCorpo()}</div></div>
    <footer class="fmFoot" id="fmFoot">${fmRodape()}</footer></div>`, 'fmodal');
}
const estadoFicha = () => JSON.stringify({ l: fichaEd.linhas.map(({ id, flv, u, ap, q, bq, by }) => ({ id, flv, u, ap, q, bq, by })), c: fichaEd.custos, m: fichaEd.mg });
const fichaSuja = () => !!fichaEd && estadoFicha() !== fichaEd.orig;
function resumoSel() { const c = fichaCalc(fichaEd.flv, fichaEd.v), mt = metaEd(fichaEd.v), r = rentab(c.preco, { total: c.custo, pend: c.pend.map(x => x.txt) }, mt); return { c, mt, r }; }
function fmCab() {
  const p = prod(fichaEd.pid), { c } = resumoSel(), ss = sabores(p), vs = varOk(p);
  return `<div class="fmProd">${imgDe(p) ? `<img src="${f.esc(imgDe(p))}" alt="" width="112" height="96">` : '<span class="fmImg"></span>'}<div><h3>${f.esc(nomeP(p))}</h3><span class="fmPl">Preço de venda${fichaEd.v === 'adic' ? ' (com o adicional)' : ''}</span><b class="fmPreco">${f.brl(c.preco)}</b></div></div>
    ${ss.length || vs.length ? `<div class="fmSel">${ss.length ? `<label>Sabor<select data-fhs="flv">${ss.map(s => `<option value="${s.id}" ${fichaEd.flv === s.id ? 'selected' : ''}>${f.esc(semSab(s.name))}</option>`).join('')}</select></label>` : ''}${vs.length ? `<label>Variação<select data-fhs="v">${vs.map(([v, t]) => `<option value="${v}" ${fichaEd.v === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}</div>` : '<p class="fmSel nota">Produto sem sabores nem variações.</p>'}`;
}
function fmLado() { return ''; }
// pendências: as que impedem o lucro bruto e as que impedem só a contribuição ou o lucro líquido
function pendLiq() {
  const out = [], dm = fichaEd.dm;
  if (!FN.semeado) out.push({ tipo: 'liq', txt: 'Financeiro não carregado: taxas e despesas indisponíveis' });
  else {
    if (!FN.regras.some(r => r.ativo && (r.base === dm.fp || r.base === 'todas'))) out.push({ tipo: 'liq', txt: `Sem regra de taxa para ${FORMAS[dm.fp]} (cadastre em Financeiro > Despesas > Variáveis, mesmo que 0%)`, href: '#financeiro' });
    const B = baseRateio(); if (!B.ok) out.push({ tipo: 'liq', txt: B.motivo, href: '#financeiro' });
  }
  return out;
}
function fmPend() {
  const c = fichaCalc(fichaEd.flv, fichaEd.v), pior = piorSabor(fichaEd.v), b = [...c.pend, ...pior.pend.filter(x => !c.pend.some(y => y.txt === x.txt))], l = pendLiq();
  if (!b.length && !l.length) return '<p class="fmOk">' + icF('ok', 18) + ' Ficha completa</p>';
  const it = x => `<li><span>${f.esc(x.txt)}</span>${x.k != null ? `<button type="button" class="lk" data-a="fgo" data-k="${x.k}" data-sel='${x.sel || ''}'>Preencher</button>` : x.sel ? `<button type="button" class="lk" data-a="fgo" data-sel='${x.sel}'>Preencher</button>` : x.href ? `<a class="lk" href="${x.href}" data-a="fechar">Abrir</a>` : ''}</li>`;
  return `<section class="fmPend" aria-label="Pendências"><h3>${icF('info', 18)} Pendências (${b.length + l.length})</h3>
    ${b.length ? `<p>Impedem o custo direto e o lucro bruto:</p><ul>${b.map(it).join('')}</ul>` : ''}${l.length ? `<p>Impedem só a contribuição ou o lucro líquido:</p><ul>${l.map(it).join('')}</ul>` : ''}</section>`;
}
function fmCorpo() { return ({ comp: fmComp, var: fmVar, prec: fmPrec, dem: fmDem })[fichaEd.tab](); }
function fmRodape() {
  const conf = fichaEd.conf;
  if (fichaEd.desc) return `<p class="fmConf" role="alert" id="fmDesc">Há alterações não salvas nesta ficha. Descartar e fechar?</p><div class="fBt"><button class="btn" type="button" data-a="fcont">Continuar editando</button><button class="btn pri" type="button" data-a="fdesc">Descartar alterações</button></div>`;
  return `${conf ? `<p class="fmConf" role="alert">${f.esc(conf)}</p>` : `<p class="fmInfo">${window.G360_PREVIA ? 'Dados simulados · ' : ''}Custos pelo custo médio atual; resultados são estimativas.</p>`}<div class="fBt"><button class="btn" type="button" data-a="fechar">Cancelar</button><button class="btn pri" type="button" data-a="fsalva" ${conf ? 'data-ok="1"' : ''}>${conf ? 'Confirmar e salvar' : 'Salvar ficha e margens'}</button></div>`;
}
// ----- aba Composição: tabela compacta, lápis abre a edição da linha -----
function fmComp() {
  const p = prod(fichaEd.pid), ss = sabores(p), qj = sitem('queijo'), ed = fichaEd.edit, { c, mt, r } = resumoSel(), par = c.pend.length > 0;
  const mt0 = meta(p, fichaEd.v !== 'sem'), edm = fichaEd.mg[mt0.ref] || {}, vale = k => { const x = edm[k === 'desired' ? 'd' : 'm']; if (x !== undefined) return x == null ? '' : String(x).replace('.', ','); const pr = alvo('produto', mt0.ref); return pr && pr[k] != null ? f.dec(pr[k], 2).replace('.', ',') : ''; };
  const ph = k => mt0.gr && mt0.gr[k] != null ? f.dec(mt0.gr[k], 2).replace('.', ',') : '—';
  const lucro = c.preco - c.custo, mg = CALC.div(lucro, c.preco), sug = par ? null : CALC.sugerido(c.custo, mt.desejada);
  // indicadores
  const k4 = (i, cls, rot, val, sub = '') => `<div class="kc ${cls}"><span class="kcI">${ig(i, 26)}</span><div class="kcT"><span class="kcR">${rot}</span><b class="kcV">${val}</b>${sub ? `<small class="kcS">${sub}</small>` : ''}</div></div>`;
  const kps = `<div class="kp4 fmK4" aria-live="polite">${k4('ticket', 'navy', 'Preço atual', f.brl(c.preco))}${k4('moedas', 'verm', 'Custo direto', f.brl(c.custo), par ? 'parcial' : '')}${k4('barras', 'verde', 'Lucro bruto', par ? '—' : brlS(lucro), par ? 'pendente' : '')}${k4('pct', 'ouro', 'Margem bruta', par ? '—' : pc1(mg), par ? 'pendente' : '')}</div>`;
  // tabela de composição
  const grupos = { ing: [], emb: [], mat: [] }; fichaEd.linhas.forEach((l, k) => { if (l.flv === '*' || l.flv === fichaEd.flv) grupos[grupoIt(sitem(l.id))].push([l, k]); });
  const qtxt = l => l.ap === 'lote' ? `${f.n(l.bq || 0)} ${UN[l.u]} / lote de ${f.n(l.by || 0)}` : `${f.n(l.q)} ${UN[l.u]}`;
  const cuTx = id => { const it = sitem(id), cu = custoFicha(id); return cu == null ? '<span class="sit am">pendente</span>' : `${f.brl(cu)} / ${UN[it.unit]}`; };
  const editor = (l, k) => { const it = sitem(l.id), cu = custoFicha(l.id), lote = l.ap === 'lote';
    return `<tr class="fmEd"><td colspan="5"><div class="fmEdG">
      ${lote ? `<label>Quantidade por lote<input inputmode="decimal" data-fbq="${k}" value="${String(l.bq ?? '').replace('.', ',')}"></label><label>Rendimento do lote (un.)<input inputmode="decimal" data-fby="${k}" value="${String(l.by ?? '').replace('.', ',')}"></label>` : `<label>Quantidade usada<input inputmode="decimal" data-fq="${k}" value="${String(l.q).replace('.', ',')}"></label>`}
      <label>Unidade<select data-fu="${k}">${unidadesDe(it).map(u => `<option value="${u}" ${u === l.u ? 'selected' : ''}>${UN[u]}</option>`).join('')}</select></label>
      <label>Custo médio (R$/${UN[it.unit]})<input inputmode="decimal" data-fc="${l.id}" value="${cu == null ? '' : f.dec(cu, 4).replace('.', ',')}" placeholder="pendente"></label>
      <label>Aplicação<select data-fap="${k}"><option value="produto" ${!lote ? 'selected' : ''}>Por produto</option><option value="lote" ${lote ? 'selected' : ''}>Por lote</option></select></label>
      ${ss.length ? `<label>Sabor<select data-fl="${k}"><option value="*">Todos os sabores</option>${ss.map(s => `<option value="${s.id}" ${l.flv === s.id ? 'selected' : ''}>Só ${f.esc(semSab(s.name).toLowerCase())}</option>`).join('')}</select></label>` : ''}
      <button type="button" class="btn sm" data-a="fedok">Concluir</button></div></td></tr>`; };
  const acoes = (k, nome, tira = true) => `<td class="fmAc"><button type="button" class="qi" data-a="fed" data-k="${k}" aria-expanded="${ed === k}" aria-label="Editar ${f.esc(nome)}">${icF('lapis', 16)}</button>${tira ? `<button type="button" class="qi" data-a="ftira" data-k="${k}" aria-label="Remover ${f.esc(nome)} da ficha">${icF('lixo', 16)}</button>` : ''}</td>`;
  const linha = (l, k) => { const it = sitem(l.id), cv = custoLinhaEd(l);
    return `<tr class="${ed === k ? 'fmAb' : ''}"><td>${f.esc(it.name)}${l.flv !== '*' ? `<small>só ${f.esc(semSab(ss.find(s => s.id === l.flv)?.name || l.flv).toLowerCase())}</small>` : l.ap === 'lote' ? '<small>por lote</small>' : ''}</td><td class="r">${qtxt(l)}</td><td class="r">${cuTx(l.id)}</td><td class="r" data-fv="${k}">${cv.v == null ? '<span class="sit am">pendente</span>' : f.brl(cv.v)}</td>${acoes(k, it.name)}</tr>${ed === k ? editor(l, k) : ''}`; };
  const qjL = () => { const cu = custoFicha('queijo');
    return `<tr class="${ed === 'qj' ? 'fmAb' : ''}"><td>Queijo<small>queijo incluso · gramatura do cardápio</small></td><td class="r">${p.cheese_free_grams} g</td><td class="r">${cuTx('queijo')}</td><td class="r">${cu ? f.brl(p.cheese_free_grams * (fator('g', qj) || 0.001) * cu) : '<span class="sit am">pendente</span>'}</td>${acoes('qj', 'custo do queijo', false)}</tr>
      ${ed === 'qj' ? `<tr class="fmEd"><td colspan="5"><div class="fmEdG"><label>Custo médio do queijo (R$/${UN[qj.unit]})<input inputmode="decimal" data-fc="queijo" value="${cu == null ? '' : f.dec(cu, 4).replace('.', ',')}" placeholder="pendente"></label><button type="button" class="btn sm" data-a="fedok">Concluir</button></div></td></tr>` : ''}`; };
  const adic = c.L.find(x => x.adic), ped = (E().order_materials || []).map(x => ({ x, it: sitem(x.item_id) })).filter(o => o.it);
  const semFicha = !fichaEd.linhas.length && !p.flavor_ok;
  const corpo = semFicha ? `<tr><td>Custo de compra (custo médio)</td><td class="r">1 un</td><td class="r">${p.cost == null ? '<span class="sit am">pendente</span>' : f.brl(p.cost) + ' / un'}</td><td class="r">${p.cost == null ? '<span class="sit am">pendente</span>' : f.brl(p.cost)}</td><td></td></tr>`
    : [...(fichaEd.v !== 'sem' && p.cheese_free_grams && qj ? [qjL()] : []), ...grupos.ing.map(([l, k]) => linha(l, k)), ...grupos.emb.map(([l, k]) => linha(l, k)), ...grupos.mat.map(([l, k]) => linha(l, k))].join('')
      + (adic ? `<tr><td>${f.esc(adic.nome)}<small>adicional</small></td><td class="r">1 un</td><td class="r">—</td><td class="r">${adic.v == null ? '<span class="sit am">pendente</span>' : f.brl(adic.v)}</td><td></td></tr>` : '');
  const pedR = ped.map(({ x, it }) => `<tr class="fmPed"><td>${f.esc(it.name)}<small>por pedido · ${x.mode === 'todos' ? 'todos os pedidos' : x.mode === 'entrega' ? 'só entregas' : 'só retiradas'}</small></td><td class="r">${f.n(x.qty)} ${UN[it.unit]}</td><td class="r">${cuTx(it.id)}</td><td class="r">rateado no pedido</td><td></td></tr>`).join('');
  const pend = c.pend.length ? `<div class="fPar"><span><b>Custo parcial — margem pendente de validação.</b> ${c.pend.map(x => `${f.esc(x.txt)}${x.k != null || x.sel ? ` <button type="button" class="lk" data-a="fgo" ${x.k != null ? `data-k="${x.k}"` : ''} data-sel='${x.sel || ''}'>preencher</button>` : ''}`).join('; ')}.</span></div>` : '';
  const tabela = `<section class="card fmTab"><h3>Composição de custos (por unidade)</h3>${pend}<div class="scroll" tabindex="0" role="region" aria-label="Composição de custos"><table class="tab g fmT"><thead><tr><th>Material</th><th class="r">Quantidade</th><th class="r">Custo unitário</th><th class="r">Custo utilizado</th><th class="fmAc"><span class="vh">Ações</span></th></tr></thead>
    <tbody>${corpo}${pedR}</tbody><tfoot><tr><td colspan="3">Custo direto total${par ? ' (parcial)' : ''}</td><td class="r">${f.brl(c.custo)}</td><td></td></tr></tfoot></table></div>${semFicha ? '' : addSel()}</section>`;
  // rentabilidade: rosca custo × margem, metas editáveis e preço sugerido
  const cp = c.preco > 0 ? Math.min(100, Math.max(0, c.custo / c.preco * 100)) : 100, mp = 100 - cp;
  const st = par ? ['cz', 'Custo parcial'] : lucro < 0 ? ['vm', 'Prejuízo'] : mt.desejada == null ? ['cz', 'Sem meta'] : r.cls === 'ok' ? ['ok', 'Na meta'] : r.cls === 'alerta' ? ['vm', 'Abaixo da mínima'] : ['am', 'Abaixo da meta'];
  const rosca = par ? `<div class="donut cz" role="img" aria-label="Margem pendente: custo parcial"><span><b>—</b>pendente</span></div>` : `<div class="donut" style="--c:${cp.toFixed(1)}" role="img" aria-label="Custo direto ${pc1(cp / 100)} e margem bruta ${pc1(mp / 100)} do preço"><span><b>${pc1(mg)}</b>Margem bruta</span></div>`;
  const rent = `<section class="card fmRent"><h3 class="vh">Rentabilidade</h3><div class="fmDn">${rosca}<ul class="dnL"><li><i class="mg"></i>Margem bruta: ${par ? 'pendente' : pc1(mg)}</li><li><i class="cu"></i>Custo direto: ${par ? 'parcial' : pc1(cp / 100)}</li></ul></div>
    <div class="fmMt"><label>Margem-alvo (meta)<span class="inp"><input inputmode="decimal" data-pm="${mt0.ref}" data-k="d" value="${vale('desired')}" placeholder="${ph('desired')}" aria-describedby="fmMtG">%</span></label><label>Margem mínima<span class="inp"><input inputmode="decimal" data-pm="${mt0.ref}" data-k="m" value="${vale('minimum')}" placeholder="${ph('minimum')}" aria-describedby="fmMtG">%</span></label>
      <small id="fmMtG">${mt0.gNome ? `Vazio segue o grupo ${f.esc(mt0.gNome)}.` : 'Sem grupo de margem.'} ${fichaEd.v === 'sem' ? 'Meta sem queijo.' : 'Meta com queijo.'}</small></div>
    <div class="fmSug">${ig('alvo2', 30)}<div><span>Preço sugerido</span><b>${sug == null ? '—' : f.brl(sug)}</b><small>${par ? 'Pendente: ficha incompleta' : mt.desejada == null ? 'Defina a margem-alvo' : `para ${pctF(mt.desejada)} de margem neste sabor e variação`}</small></div><span class="sit ${st[0]} g">${st[1]}</span></div></section>`;
  return `${kps}<div class="fmCG">${tabela}${rent}</div><p class="nota">Clique no lápis para mudar quantidade, unidade, custo médio, aplicação (por produto ou por lote) e sabor. Materiais por pedido entram uma vez por pedido e são divididos entre os itens na aba Rentabilidade. O preço da loja só muda pela aba Precificação, com confirmação.</p>`;
}
function addSel(flv) {
  const cats = (E().stock_categories || []).slice().sort((a, b) => a.sort - b.sort).filter(c => c.active);
  const usados = new Set(fichaEd.linhas.filter(l => l.flv === '*' || l.flv === (flv || '*')).map(l => l.id));
  const opts = cats.map(c => { const its = E().items.filter(i => i.active && i.category_id === c.id && !usados.has(i.id)); return its.length ? `<optgroup label="${f.esc(c.name)}">${its.map(i => `<option value="${i.id}">${f.esc(i.name)} (${UN[i.unit]})</option>`).join('')}</optgroup>` : ''; }).join('');
  return flv ? `<select data-fadd="${flv}" aria-label="Adicionar material só para este sabor"><option value="">+ Adicionar só neste sabor…</option>${opts}</select>`
    : `<label class="fmAdd"><span aria-hidden="true">+ Adicionar material</span><select id="fAdd" aria-label="Adicionar material à ficha"><option value="">Escolha o material…</option>${opts}</select></label>`;
}
// ----- aba Sabores e variações -----
function fmVar() {
  const p = prod(fichaEd.pid), ss = sabores(p), vs = varOk(p), adic = prod('adicional-queijo');
  if (!ss.length && !vs.length) return '<p class="vazio">Este produto não tem sabores nem variações com queijo.</p>';
  const lin = (l, k) => { const it = sitem(l.id); return `<li><span><b>${f.esc(it.name)}</b><small>${l.ap === 'lote' ? `${f.n(l.bq)} ${UN[l.u]} por lote de ${f.n(l.by)}` : `${f.n(l.q)} ${UN[l.u]}`}</small></span>${ss.length ? `<select data-fl="${k}" aria-label="Sabor de ${f.esc(it.name)}"><option value="*">Todos os sabores</option>${ss.map(s => `<option value="${s.id}" ${l.flv === s.id ? 'selected' : ''}>Só ${f.esc(semSab(s.name).toLowerCase())}</option>`).join('')}</select>` : ''}</li>`; };
  const comuns = fichaEd.linhas.map((l, k) => [l, k]).filter(([l]) => l.flv === '*');
  const dup = []; for (const s of ss) for (const [l] of fichaEd.linhas.map((l, k) => [l, k]).filter(([l]) => l.flv === s.id)) if (comuns.some(([c]) => c.id === l.id)) dup.push(`${sitem(l.id).name} está em todos os sabores e também só em ${semSab(s.name).toLowerCase()}`);
  const cel = (s, vv) => { const c = fichaCalc(s, vv), sel = fichaEd.flv === s && fichaEd.v === vv; return `<td class="r ${sel ? 'fmSelC' : ''}">${f.brl(c.custo)}${c.pend.length ? '<br><span class="fs neutro">parcial</span>' : ''}</td>`; };
  return `${ss.length ? `<section class="fmGrp"><h3>Comum a todos os sabores</h3><ul class="fmLst">${comuns.map(([l, k]) => lin(l, k)).join('') || '<li><span class="sim">Nenhum material comum.</span></li>'}</ul></section>
    <div class="fmSab">${ss.map(s => { const sp = fichaEd.linhas.map((l, k) => [l, k]).filter(([l]) => l.flv === s.id); return `<section class="fmGrp"><h3>Só ${f.esc(semSab(s.name).toLowerCase())}</h3><ul class="fmLst">${sp.map(([l, k]) => lin(l, k)).join('') || '<li><span class="sim">Usa só os materiais comuns.</span></li>'}</ul>${addSel(s.id)}</section>`; }).join('')}</div>
    ${dup.length ? `<p class="fPar">${ic('alerta', 16)}<span><b>Possível duplicidade.</b> ${f.esc(dup.join('; '))}. Confira se não é o mesmo material contado duas vezes.</span></p>` : ''}` : ''}
    <section class="fmGrp"><h3>Custo por sabor e variação</h3><div class="scroll" tabindex="0" role="region" aria-label="Custo por sabor e variação"><table class="tab fT"><thead><tr><th>Sabor</th>${vs.map(([, t]) => `<th class="r">${t}</th>`).join('') || '<th class="r">Custo</th>'}</tr></thead><tbody>${(ss.length ? ss : [{ id: null, name: nomeP(p) }]).map(s => `<tr><td>${f.esc(semSab(s.name))}</td>${(vs.length ? vs : [['sem']]).map(([vv]) => cel(s.id, vv)).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="sim">Preço igual para todos os sabores${p.cheese_free_grams ? ' e para com ou sem queijo incluso' : ''}: ${f.brl(p.price)}${adic && p.cheese_free_grams ? `; com o queijo adicional a venda passa a ${f.brl(Number(p.price) + Number(adic.price))}` : ''}. Gramaturas e regras do cardápio não mudam aqui.</p></section>`;
}
// ----- aba Precificação -----
function fmPrec() {
  const p = prod(fichaEd.pid), v = fichaEd.v, pior = piorSabor(v), mt = metaEd(v), mt0 = meta(p, v !== 'sem'), preco = pior.preco, par = pior.pend.length > 0;
  const lucro = preco - pior.custo, mg = CALC.div(lucro, preco), sug = par ? null : CALC.sugerido(pior.custo, mt.desejada), ps = fichaEd.ps, mgS = ps ? CALC.div(ps - pior.custo, ps) : null;
  const ed = fichaEd.mg[mt0.ref] || {}, vale = k => { const x = ed[k === 'desired' ? 'd' : 'm']; if (x !== undefined) return x == null ? '' : String(x).replace('.', ','); const pr = alvo('produto', mt0.ref); return pr && pr[k] != null ? f.dec(pr[k], 2).replace('.', ',') : ''; };
  const gtx = k => mt0.gr && mt0.gr[k] != null ? `grupo ${mt0.gNome}: ${pctF(mt0.gr[k])}` : mt0.gNome ? `grupo ${mt0.gNome}: sem valor` : 'sem grupo';
  const card = (r, val, sub = '', cls = '') => `<div class="fk ${cls}"><div><span>${r}</span><b>${val}</b>${sub ? `<small>${sub}</small>` : ''}</div></div>`;
  const nomeS = pior.flv ? semSab(sabores(p).find(s => s.id === pior.flv)?.name) : null;
  const impacto = fichaEd.apl ? precoImpacto(fichaEd.apl) : '';
  return `${par ? `<p class="fPar">${ic('neutro', 16)}<span><b>Custo parcial — margem pendente de validação.</b> Sem preço sugerido definitivo até as pendências serem preenchidas.</span></p>` : ''}
    <div class="fks fmK">${card('Preço de venda atual', f.brl(preco), v === 'adic' ? 'com o adicional' : varOk(p).length ? (v === 'sem' ? 'sem queijo' : 'com queijo incluso') : '')}${card('Custo direto total', f.brl(pior.custo), (par ? 'parcial · ' : '') + (nomeS && sabores(p).length > 1 ? `sabor de maior custo: ${f.esc(nomeS.toLowerCase())}` : ''))}${card('Lucro bruto unitário', par ? '—' : brlS(lucro), '', !par && lucro < 0 ? 'neg' : '')}${card('Margem bruta atual', par ? 'pendente' : pc1(mg), mt.desejada != null && !par ? (mg * 100 >= mt.desejada ? 'na meta' : 'abaixo da meta') : '', !par && mg < 0 ? 'neg' : '')}</div>
    <div class="fmPrecG"><div class="fCard fForm"><label class="fF">Margem desejada (%)<input inputmode="decimal" data-pm="${mt0.ref}" data-k="d" value="${vale('desired')}" placeholder="${mt0.gr && mt0.gr.desired != null ? f.dec(mt0.gr.desired, 2).replace('.', ',') : '—'}"><small>${gtx('desired')}</small></label>
        <label class="fF">Margem mínima aceitável (%)<input inputmode="decimal" data-pm="${mt0.ref}" data-k="m" value="${vale('minimum')}" placeholder="${mt0.gr && mt0.gr.minimum != null ? f.dec(mt0.gr.minimum, 2).replace('.', ',') : '—'}"><small>${gtx('minimum')}</small></label>
        <label class="fF">Preço simulado (R$)<input inputmode="decimal" data-ps="1" value="${ps == null ? '' : String(ps).replace('.', ',')}" placeholder="${String(preco.toFixed(2)).replace('.', ',')}"><small>${ps == null ? 'só para simular; não muda a loja' : par ? 'margem simulada pendente' : `margem simulada ${pc1(mgS)}`}</small></label></div>
      <div class="fNavy fmSug"><span>Preço de venda sugerido</span><b>${sug == null ? '—' : f.brl(sug)}</b><small>${par ? 'Pendente: ficha incompleta.' : mt.desejada == null ? 'Defina a margem desejada.' : `Para a margem desejada de ${pctF(mt.desejada)}${nomeS && sabores(p).length > 1 ? `, pelo sabor de maior custo (${f.esc(nomeS.toLowerCase())})` : ''}.`}</small>
        <div class="fBt"><button class="btn sm" type="button" data-a="fsim" ${sug == null ? 'disabled' : ''}>Simular preço sugerido</button><button class="btn sm pri" type="button" data-a="aplica" ${sug == null || v === 'adic' || Math.abs(sug - preco) < 0.01 ? 'disabled' : ''}>Aplicar preço sugerido</button></div>
        ${v === 'adic' ? '<small>O preço com o adicional é a soma de dois produtos: altere pela variação sem ou com queijo, ou pela ficha do adicional.</small>' : ''}</div></div>
    ${impacto}
    <p class="sim">Lucro bruto = preço − custo direto. Margem bruta = lucro bruto ÷ preço (não é markup). Preço sugerido = custo direto ÷ (1 − margem desejada ÷ 100). O preço da loja só muda por "Aplicar preço sugerido", com confirmação; campos vazios seguem o grupo.</p>`;
}
function precoImpacto(novo) {
  const p = prod(fichaEd.pid), ss = sabores(p), vs = varOk(p).filter(([v]) => v !== 'adic'), adic = prod('adicional-queijo'), linhas = [];
  for (const s of (ss.length ? ss : [{ id: null, name: nomeP(p) }])) for (const [vv, vt] of (vs.length ? vs : [['sem', '']])) { const c = fichaCalc(s.id, vv); linhas.push([`${semSab(s.name)}${vt ? ' · ' + vt.toLowerCase() : ''}`, c.pend.length ? null : CALC.div(Number(p.price) - c.custo, Number(p.price)), c.pend.length ? null : CALC.div(novo - c.custo, novo)]); }
  return `<div class="fCard fmImp" role="alert"><h3>Impacto antes de aplicar: ${f.brl(p.price)} → ${f.brl(novo)}</h3><p class="sim">O preço vale para ${linhas.length} combinações de sabor e variação${adic && p.cheese_free_grams ? `; com o adicional, a venda passa de ${f.brl(Number(p.price) + Number(adic.price))} para ${f.brl(novo + Number(adic.price))}` : ''}.</p>
    <table class="tab fT"><thead><tr><th>Combinação</th><th class="r">Margem hoje</th><th class="r">Margem com o novo preço</th></tr></thead><tbody>${linhas.map(([n, a, b]) => `<tr><td>${f.esc(n)}</td><td class="r">${a == null ? 'pendente' : pc1(a)}</td><td class="r"><b>${b == null ? 'pendente' : pc1(b)}</b></td></tr>`).join('')}</tbody></table>
    <div class="fBt"><button class="btn pri" type="button" data-a="aplicaOk" data-v="${novo}">Confirmar: preço na loja de ${f.brl(p.price)} para ${f.brl(novo)}</button><button class="btn" type="button" data-a="aplicaNao">Cancelar</button></div></div>`;
}
// ----- rateio por venda: base e critério -----
function baseRateio() {
  const dm = fichaEd ? fichaEd.dm : { modo: 'Entrega', base: 'mesAnt' }, div = dm.modo === 'Entrega' ? 'delivery' : 'store', crit = FN.rateioUnid || 'faturamento';
  if (dm.base === 'sim') { const s = FN.sim; if (!s || !(s.fat > 0)) return { ok: false, motivo: 'Simulador sem faturamento previsto (Financeiro > Metas e simulador)', crit, div }; const R0 = dreFin(perFin('mesAnt'), 'todas'), it = R0.qtd ? unidadesPer(perFin('mesAnt'), 'todas') / R0.qtd : 1;
    return { ok: true, crit, div: 'todas', rot: 'Simulador (projetado, todas as divisões)', fixas: Number(s.fixas) || 0, receita: s.fat, pedidos: s.pedidos || null, unidades: s.pedidos ? s.pedidos * it : null, itens: it, comp: [] }; }
  const P = perFin(dm.base === 'mes' ? 'mes' : 'mesAnt'), R = dreFin(P, div), fixas = R.fixas + R.tributos + R.financeiro, un = unidadesPer(P, div);
  const comp = {}; for (const t of ['fixa', 'tributo', 'financeira']) for (const { e, v } of R.itens[t]) { const n = catCurta(e.cat); comp[n] = (comp[n] || 0) + v; }
  const rot = `${P.rot} · ${DIVS[div]}${dm.base === 'mes' ? ' (mês em andamento)' : ''}`;
  if (!(fixas > 0)) return { ok: false, motivo: `Sem despesas operacionais no Financeiro em ${P.rot} para ${DIVS[div]}`, crit, div, rot };
  if (!(R.liquida > 0) || !R.qtd) return { ok: false, motivo: `Sem vendas em ${P.rot} para ${DIVS[div]}: não há base para o rateio`, crit, div, rot };
  return { ok: true, crit, div, rot, fixas, receita: R.liquida, pedidos: R.qtd, unidades: un, itens: un / R.qtd, comp: Object.entries(comp).sort((a, b) => b[1] - a[1]), R };
}
function unidadesPer(P, div) { let n = 0; for (const o of D.vendas) if (noPer(o.created_at, P) && PAGO.includes(o.status) && (div === 'todas' || divDeO(o) === div)) for (const l of o.items || []) n += Number(l.quantity) || 0; return n; }
// ----- aba Demonstrativo -----
function fmDem() {
  const p = prod(fichaEd.pid), dm = fichaEd.dm, c = fichaCalc(fichaEd.flv, fichaEd.v), preco = fichaEd.ps ?? c.preco, par = c.pend.length > 0;
  const B = baseRateio(), itens = dm.itens ?? (B.itens ? Math.round(B.itens * 10) / 10 : 1);
  const regs = FN.regras.filter(r => r.ativo && (r.base === dm.fp || r.base === 'todas' || (r.base === 'entrega' && dm.modo === 'Entrega') || (r.base === 'retirada' && dm.modo !== 'Entrega')));
  const temTaxa = regs.some(r => r.base === dm.fp || r.base === 'todas'), tPct = regs.reduce((a, r) => a + (Number(r.pct) || 0), 0), tFix = regs.reduce((a, r) => a + (Number(r.fixo) || 0), 0);
  const varPct = B.R && B.R.liquida ? B.R.varRec / B.R.liquida * 100 : 0;
  const ped = (E().order_materials || []).filter(x => x.mode === 'todos' || x.mode === (dm.modo === 'Entrega' ? 'entrega' : 'retirada')).map(x => ({ x, it: sitem(x.item_id) })).filter(o => o.it);
  const pedL = ped.map(({ x, it }) => ({ nome: `${it.name} (por pedido ÷ ${f.n(itens)} ${itens === 1 ? 'item' : 'itens'})`, v: it.avg_cost == null ? null : Number(x.qty) * Number(it.avg_cost) / itens, grupo: 'mat' }));
  const L = [...c.L, ...pedL], custo = L.reduce((a, l) => a + (l.v || 0), 0), parc = par || pedL.some(l => l.v == null);
  const RT = B.ok ? CALC.rateio({ crit: B.crit, preco, fixas: B.fixas, receita: B.receita, pedidos: B.pedidos, unidades: B.unidades, itens }) : null;
  const X = CALC.demo({ preco, custo, taxaPct: tPct, taxaFixa: tFix, outrasPct: varPct, rateio: RT ? RT.v : 0 }), bar = X.barra, w = v => (Math.max(0, v) * 100).toFixed(1) + '%';
  const seg = (k, ops) => `<div class="seg fSeg" role="group">${ops.map(([v, t]) => `<button type="button" data-dmk="${k}" data-v="${v}" aria-pressed="${dm[k] === v}">${t}</button>`).join('')}</div>`;
  const gr = k => L.filter(l => l.grupo === k);
  const linhas = k => gr(k).map(l => `<div><dt>${f.esc(l.nome)}</dt><dd>${l.v == null ? '<span class="fs neutro">pendente</span>' : f.brl(l.v)}</dd></div>`).join('');
  const subT = k => gr(k).reduce((a, l) => a + (l.v || 0), 0);
  const critTxt = { faturamento: 'participação no faturamento', pedidos: 'quantidade de pedidos', produtos: 'quantidade de produtos vendidos' }[B.crit];
  return `<div class="dmCtl"><div><span>Pagamento</span>${seg('fp', [['pix', 'Pix'], ['debito', 'Débito'], ['credito', 'Crédito']])}</div><div><span>Pedido</span>${seg('modo', [['Entrega', 'Delivery (entrega)'], ['Retirada na loja', 'Store (retirada)']])}</div>
      <div><span>Base das despesas</span>${seg('base', [['mesAnt', 'Mês anterior (real)'], ['mes', 'Mês atual (parcial)'], ['sim', 'Simulador (projetado)']])}</div>
      <div class="dmIn"><label>Critério de rateio<select data-dmc="1">${[['faturamento', 'Participação no faturamento'], ['pedidos', 'Quantidade de pedidos'], ['produtos', 'Produtos vendidos']].map(([k, t]) => `<option value="${k}" ${B.crit === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Itens no pedido<input data-dmi="itens" inputmode="decimal" value="${dm.itens ?? ''}" placeholder="${String(itens).replace('.', ',')}"></label><label>Preço simulado (R$)<input data-ps="1" inputmode="decimal" value="${fichaEd.ps == null ? '' : String(fichaEd.ps).replace('.', ',')}" placeholder="${String(c.preco.toFixed(2)).replace('.', ',')}"></label></div></div>
    <article class="dm" aria-label="Demonstrativo de rentabilidade">
      <h3>Demonstrativo de rentabilidade</h3><p class="dmSub">Simulação de uma venda — ${parc ? 'custo parcial' : 'valores estimados, não é lucro apurado'}</p>
      <div class="dmCab">${imgDe(p) ? `<img src="${f.esc(imgDe(p))}" alt="" width="84" height="84">` : '<span class="dmImg"></span>'}<div><b>${f.esc(p.name)}${fichaEd.v === 'com' ? ' com queijo' : fichaEd.v === 'adic' ? ' com queijo adicional' : ''}</b><small>${[p.size, sabores(p).find(s => s.id === fichaEd.flv)?.name && semSab(sabores(p).find(s => s.id === fichaEd.flv).name), fichaEd.v === 'sem' && p.cheese_free_grams ? 'sem queijo' : null].filter(Boolean).map(f.esc).join(' · ')}</small><strong>${f.brl(preco)}</strong></div></div>
      ${['ing', 'emb', 'mat'].map(k => gr(k).length ? `<p class="dmGrp">${GNOME[k]} <span>${f.brl(subT(k))}</span></p><dl class="dmL">${linhas(k)}</dl>` : '').join('')}
      <dl class="dmL t"><div class="b"><dt>Custo direto total</dt><dd>${f.brl(custo)}${parc ? ' <small>parcial</small>' : ''}</dd></div><div class="b v"><dt>Lucro bruto</dt><dd>${parc ? '—' : brlS(X.lucroBruto)}</dd></div><div><dt>Margem bruta</dt><dd><span class="fs ${parc ? 'neutro' : X.mb < 0 ? 'alerta' : 'ok'}">${parc ? 'pendente' : pc1(X.mb)}</span></dd></div></dl>
      <dl class="dmL t"><div><dt>Taxa do meio de pagamento${temTaxa ? ` — ${pct2(tPct)}${tFix ? ' + ' + f.brl(tFix) : ''}` : ''}</dt><dd>${temTaxa ? '− ' + f.brl(X.taxa) : '<span class="fs neutro">sem regra</span>'}</dd></div><div><dt>Despesas variáveis de venda${varPct ? ` — ${pct2(varPct)}` : ''}</dt><dd>− ${f.brl(X.outras)}</dd></div>
        <div class="b"><dt>Margem de contribuição</dt><dd>${parc ? '—' : brlS(X.mc)}</dd></div></dl>
      <details class="dmRat"><summary><span>Rateio das despesas operacionais</span><b>${RT ? '− ' + f.brl(RT.v) : '<span class="fs neutro">sem base</span>'}</b></summary>
        ${RT ? `<p class="sim">${f.esc(B.rot)} · critério: ${critTxt}. ${f.esc(RT.txt)}.</p>${B.comp.length ? `<dl class="dmL">${B.comp.map(([n, v]) => `<div><dt>Participação: ${f.esc(n)}</dt><dd>${f.brl(RT.v * v / B.fixas)}</dd></div>`).join('')}</dl>` : '<p class="sim">Base projetada no simulador: sem composição por despesa.</p>'}` : `<p class="sim">${f.esc(B.motivo || '')}</p>`}</details>
      ${parc ? `<div class="dmNav cinza"><span>Custo parcial — margem pendente de validação</span><small>${f.esc(c.pend.map(x => x.txt).join('; ') || 'material por pedido sem custo')}</small></div>`
        : `<div class="dmNav ${X.liquido < 0 ? 'neg' : ''}"><span>${X.liquido < 0 ? 'Prejuízo estimado nesta venda' : 'Lucro líquido estimado nesta venda'}</span><b>${brlS(X.liquido)}</b><small>Margem líquida estimada: ${pc1(X.ml)}${RT ? '' : ' · sem rateio de despesas'}</small></div>
        <div class="dmBar" role="img" aria-label="${bar.prejuizo ? `Custos ${pc1(bar.prod)} e despesas ${pc1(bar.desp)} do total gasto; faltam ${f.brl(bar.falta)} para cobrir` : `Produção ${pc1(bar.prod)}, despesas ${pc1(bar.desp)}, lucro ${pc1(bar.lucro)}`}"><i class="p" style="width:${w(bar.prod)}"></i><i class="d" style="width:${w(bar.desp)}"></i>${bar.prejuizo ? '' : `<i class="l" style="width:${w(bar.lucro)}"></i>`}</div>
        <p class="dmLeg"><span><i class="p"></i>Produção: ${pc1(bar.prod)}</span><span><i class="d"></i>Despesas: ${pc1(bar.desp)}</span>${bar.prejuizo ? `<span class="neg">${ic('alerta', 14)} Prejuízo: custos e despesas passam o preço em ${f.brl(bar.falta)}</span>` : `<span><i class="l"></i>Lucro: ${pc1(bar.lucro)}</span>`}</p>`}
    </article>
    <p class="sim">Estimativa por unidade. Despesas marcadas no Financeiro como custo de produção (por exemplo, o gás lançado na ficha por lote) não entram no rateio, para não serem contadas duas vezes.</p>`;
}
// ----- atualização com foco preservado -----
function fmRedesenha() {
  if (!fichaEd || !$('fmRoot')) return;
  const a = document.activeElement, dentro = a && $('fmRoot').contains(a) && a.dataset && Object.keys(a.dataset).length;
  const sel = dentro ? Object.entries(a.dataset).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}="${CSS.escape(v)}"]`).join('') : null, pos = dentro && a.selectionStart != null ? a.selectionStart : null;
  $('fmHead').innerHTML = fmCab(); $('fmBody').innerHTML = fmCorpo(); $('fmFoot').innerHTML = fmRodape();
  if (sel) { const n = $('fmRoot').querySelector(sel); if (n) { n.focus(); if (pos != null) try { n.setSelectionRange(pos, pos); } catch (x) {} } }
}
function fmEvento(e) {
  if (!fichaEd || !e.target.closest || !e.target.closest('#fmRoot')) return false;
  const t = e.target, ds = t.dataset || {};
  if (e.type === 'input') {
    const v = num(t.value);
    if (ds.fq !== undefined) fichaEd.linhas[+ds.fq].q = v == null ? 0 : v;
    else if (ds.fbq !== undefined) { const l = fichaEd.linhas[+ds.fbq]; l.bq = v == null ? 0 : v; l.q = qtyLinha(l); }
    else if (ds.fby !== undefined) { const l = fichaEd.linhas[+ds.fby]; l.by = v == null ? 0 : v; l.q = qtyLinha(l); }
    else if (ds.fc) { fichaEd.custos[ds.fc] = v; fichaEd.conf = null; }
    else if (ds.pm) (fichaEd.mg[ds.pm] ||= {})[ds.k] = v;
    else if (ds.ps) fichaEd.ps = v == null || !(v > 0) ? null : v;
    else if (ds.dmi) fichaEd.dm[ds.dmi] = v == null || !(v > 0) ? null : v;
    else return true;
    fichaEd.apl = null; fmRedesenha(); return true;
  }
  if (e.type === 'change') {
    if (t.id === 'fAdd' || ds.fadd) { if (!t.value) return true; const it = sitem(t.value); fichaEd.linhas.push({ id: it.id, flv: ds.fadd || '*', u: unFicha(it), ap: 'produto', q: 0 }); const k = fichaEd.linhas.length - 1; fichaEd.edit = k; if (ds.fadd) { fichaEd.tab = 'comp'; fichaEd.flv = ds.fadd; qa('#fmRoot [role=tab]').forEach(x => { const on = x.dataset.ftab === 'comp'; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; }); toast(`${it.name} só para este sabor: informe a quantidade`); } fmRedesenha(); const n = $('fmRoot').querySelector(`[data-fq="${k}"]`); n && n.focus(); return true; }
    if (ds.fu !== undefined) { const l = fichaEd.linhas[+ds.fu], it = sitem(l.id), a = fator(l.u, it), b = fator(t.value, it); if (a && b) { const k = a / b; l.q = Math.round(l.q * k * 1e6) / 1e6; if (l.ap === 'lote') { l.bq = Math.round((l.bq || 0) * k * 1e6) / 1e6; } } l.u = t.value; fmRedesenha(); return true; }
    if (ds.fap !== undefined) { const l = fichaEd.linhas[+ds.fap]; if (t.value === 'lote') { l.ap = 'lote'; l.by = l.by || 1; l.bq = Math.round((l.q || 0) * l.by * 1e6) / 1e6; } else { l.ap = 'produto'; l.q = qtyLinha(l); } fmRedesenha(); return true; }
    if (ds.fl !== undefined) { fichaEd.linhas[+ds.fl].flv = t.value; fmRedesenha(); return true; }
    if (ds.fhs) { fichaEd[ds.fhs] = t.value; fichaEd.apl = null; fmRedesenha(); return true; }
    if (ds.dmc) { FN.rateioUnid = t.value; fmRedesenha(); if (!PREVIA_FIN) rpc('admin_fin_goals_save', { p_data: { unit_crit: t.value } }).then(() => toast('Critério de rateio atualizado no Financeiro')).catch(x => toast(x.message)); return true; }
    return true;
  }
  if (e.type === 'click') {
    const b = t.closest('button,a'); if (!b) return true; const bd = b.dataset;
    if (bd.ftab) { fichaEd.tab = bd.ftab; fichaEd.apl = null; qa('#fmRoot [role=tab]').forEach(x => { const on = x.dataset.ftab === bd.ftab; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; }); $('fmBody').setAttribute('aria-labelledby', 'fmt-' + bd.ftab); $('fmBody').innerHTML = fmCorpo(); $('fmBody').scrollTop = 0; return true; }
    if (bd.fh) { fichaEd[bd.fh] = bd.v; fichaEd.apl = null; fmRedesenha(); const n = $('fmRoot').querySelector(`[data-fh="${bd.fh}"][data-v="${bd.v}"]`); n && n.focus(); return true; }
    if (bd.dmk) { fichaEd.dm[bd.dmk] = bd.v; fmRedesenha(); const n = $('fmRoot').querySelector(`[data-dmk="${bd.dmk}"][data-v="${bd.v}"]`); n && n.focus(); return true; }
    const a = bd.a; if (!a) return true;
    if (a === 'fechar') { if (b.tagName === 'A') { fechar(); return true; } return false; }
    if (a === 'ftira') { fichaEd.linhas.splice(+bd.k, 1); fichaEd.edit = null; fmRedesenha(); return true; }
    if (a === 'fed') { const k = bd.k === 'qj' ? 'qj' : +bd.k; fichaEd.edit = fichaEd.edit === k ? null : k; $('fmBody').innerHTML = fmCorpo(); const n = fichaEd.edit == null ? $('fmBody').querySelector(`[data-a=fed][data-k="${bd.k}"]`) : $('fmBody').querySelector('.fmEd input, .fmEd select'); n && n.focus(); return true; }
    if (a === 'fedok') { const k = fichaEd.edit; fichaEd.edit = null; $('fmBody').innerHTML = fmCorpo(); const n = $('fmBody').querySelector(`[data-a=fed][data-k="${k}"]`); n && n.focus(); return true; }
    if (a === 'fgo') { const sel = bd.sel; if (bd.k !== undefined && bd.k !== '') { fichaEd.edit = bd.k === 'qj' ? 'qj' : +bd.k; } if (fichaEd.tab !== 'comp') { fichaEd.tab = 'comp'; } fmRedesenha(); qa('#fmRoot [role=tab]').forEach(x => { const on = x.dataset.ftab === 'comp'; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; }); const n = sel ? $('fmRoot').querySelector(sel) : null; if (n) { n.scrollIntoView({ block: 'center' }); n.focus(); } return true; }
    if (a === 'fsim') { const pior = piorSabor(fichaEd.v), s = pior.pend.length ? null : CALC.sugerido(pior.custo, metaEd(fichaEd.v).desejada); if (s != null) { fichaEd.ps = Math.round(s * 100) / 100; fmRedesenha(); toast('Preço simulado: ' + f.brl(fichaEd.ps) + '. O preço da loja não mudou.'); } return true; }
    if (a === 'aplica') { const pior = piorSabor(fichaEd.v), s = pior.pend.length ? null : CALC.sugerido(pior.custo, metaEd(fichaEd.v).desejada); if (s == null) return true; fichaEd.apl = Math.round(s * 100) / 100; $('fmBody').innerHTML = fmCorpo(); const n = $('fmBody').querySelector('[data-a=aplicaOk]'); n && (n.scrollIntoView({ block: 'center' }), n.focus()); return true; }
    if (a === 'aplicaNao') { fichaEd.apl = null; $('fmBody').innerHTML = fmCorpo(); return true; }
    if (a === 'aplicaOk') { aplicarPreco(b); return true; }
    if (a === 'fsalva') { salvarFicha(b); return true; }
    if (a === 'fdesc') { fechar(); return true; }
    if (a === 'fcont') { fichaEd.desc = false; $('fmFoot').innerHTML = fmRodape(); $('fmFoot').querySelector('[data-a=fsalva]').focus(); return true; }
    return true;
  }
  if (e.type === 'keydown' && t.getAttribute('role') === 'tab' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) { const i = FTAB.findIndex(x => x[0] === fichaEd.tab), n = FTAB[(i + (e.key === 'ArrowRight' ? 1 : FTAB.length - 1)) % FTAB.length][0]; $('fmRoot').querySelector(`[data-ftab="${n}"]`).click(); $('fmRoot').querySelector(`[data-ftab="${n}"]`).focus(); return true; }
  return false;
}
// materiais cujo custo médio muda e outras fichas que usam cada um
function custosMudados() {
  const out = [];
  for (const [k, v] of Object.entries(fichaEd.custos)) { const it = sitem(k); if (!it) continue; if (it.avg_cost == null ? v == null : v != null && Math.abs(Number(it.avg_cost) - v) < 0.00005) continue;
    const outros = [...new Set((E().recipes || []).filter(r => r.item_id === k && r.product_id !== fichaEd.pid).map(r => prod(r.product_id)).filter(Boolean).map(nomeP))];
    if (k === 'queijo') for (const p of E().products) if (p.cheese_free_grams && p.id !== fichaEd.pid && p.active) outros.push(nomeP(p));
    if ((E().order_materials || []).some(x => x.item_id === k)) outros.push('todos os pedidos (material por pedido)');
    out.push({ k, nome: it.name, v, outros: [...new Set(outros)] }); }
  return out;
}
async function salvarFicha(b) {
  const pid = fichaEd.pid, out = [];
  for (const l of fichaEd.linhas) { const it = sitem(l.id), fa = fator(l.u, it), q = qtyLinha(l);
    if (!Number.isFinite(q) || q < 0 || fa == null) return toast('Confira as quantidades e unidades da ficha.');
    if (q === 0) { fichaEd.tab = 'comp'; fmRedesenha(); return toast(`${it.name} está sem quantidade: informe a quantidade ou remova da ficha.`); }
    const o = { item_id: l.id, flavor: l.flv, qty: String(Math.round(q * fa * 1e6) / 1e6), unit_used: l.u };
    if (l.ap === 'lote') { o.batch_qty = String(Math.round(l.bq * fa * 1e6) / 1e6); o.batch_yield = String(l.by); }
    out.push(o); }
  for (const [, v] of Object.entries(fichaEd.custos)) if (v != null && (!Number.isFinite(v) || v < 0)) return toast('Confira os custos médios.');
  for (const [, x] of Object.entries(fichaEd.mg)) { const d = x.d !== undefined ? x.d : null, m = x.m !== undefined ? x.m : null; if ((d != null && !(d >= 0 && d < 100)) || (m != null && !(m >= 0 && m < 100))) return toast('Use margens entre 0% e 99%.'); if (d != null && m != null && m > d) return toast('A margem mínima não pode passar da desejada.'); }
  const mud = custosMudados().filter(x => x.outros.length);
  if (mud.length && !b.dataset.ok) { fichaEd.conf = mud.map(x => `O custo médio de ${x.nome} muda para ${x.v == null ? 'pendente' : f.brl(x.v)} e afeta também: ${x.outros.join(', ')}.`).join(' ') + ' Confirme para salvar.'; $('fmFoot').innerHTML = fmRodape(); $('fmFoot').querySelector('[data-a=fsalva]').focus(); return; }
  b.disabled = true;
  try {
    if (fichaEd.linhas.length || ficha(pid).length) await rpc('admin_recipe_save', { p_product: pid, p_lines: out });
    for (const [k, v] of Object.entries(fichaEd.custos)) { const it = sitem(k); if (it && (it.avg_cost == null ? v != null : v == null || Math.abs(Number(it.avg_cost) - v) >= 0.00005)) await rpc('admin_stock_item_save', { p_id: k, p_changes: { avg_cost: v } }); }
    for (const [ref, x] of Object.entries(fichaEd.mg)) { const pr = alvo('produto', ref) || {}; const d = x.d !== undefined ? x.d : (pr.desired ?? null), m = x.m !== undefined ? x.m : (pr.minimum ?? null); await rpc('admin_price_target_save', { p_scope: 'produto', p_ref: ref, p_desired: d, p_minimum: m }); }
    toast('Ficha técnica salva; custos e indicadores recalculados'); fechar(); await carregarGestao(); voltarFoco();
  } catch (e) { if (e instanceof ErroSenha) return sairPorSenha(e.message); toast(e.message); b.disabled = false; }
}
async function aplicarPreco(b) {
  const p = prod(fichaEd.pid), v = Number(b.dataset.v), pior = piorSabor(fichaEd.v);
  if (pior.pend.length) return toast('Ficha incompleta: o preço sugerido não pode ser aplicado.');
  b.disabled = true;
  try { await rpc('admin_update_product', { p_id: p.id, p_changes: { price: v } }); toast(`Preço de ${nomeP(p)} na loja: ${f.brl(v)}`); fichaEd.apl = null; fichaEd.ps = null; await carregarGestao(); fichaTec(p.id, true); }
  catch (e) { if (e instanceof ErroSenha) return sairPorSenha(e.message); toast(e.message); b.disabled = false; }
}

/* ---------- compras e entradas ---------- */
let cLin = [{ id: '', q: '', v: '', u: '' }];
const hojeISO = () => { const d = D.agora; return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const brl4 = v => v == null ? '—' : Math.abs(v) < 1 && v !== 0 ? 'R$ ' + (Math.round(v * 10000) / 10000).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : f.brl(v);
function compras() {
  const ini = new Date(D.agora.getFullYear(), D.agora.getMonth(), 1), cm = E().purchases.filter(c => new Date(c.purchased_on + 'T12:00:00') >= ini);
  const tot = cm.reduce((a, c) => a + Number(c.total), 0), valorEst = ITENS().reduce((a, i) => a + Math.max(Number(i.est) || 0, 0) * (i.custo || 0), 0);
  $('coA').textContent = `${cm.length} ${cm.length === 1 ? 'compra registrada' : 'compras registradas'} em ${nomeMes()} · ${f.brl(tot)} pagos`;
  $('coV').innerHTML = `<span>Valor do estoque:</span> <b>${f.brl(valorEst)}</b>`; $('coV').title = 'Quantidade em estoque × custo médio de cada item';
  if (!$('cD').value) $('cD').value = hojeISO();
  const L = ITENS(), grupos = [...new Set(L.map(i => i.tipo))];
  const opt = sel => '<option value="">Escolha o item</option>' + grupos.map(g => `<optgroup label="${f.esc(g)}">${L.filter(i => i.tipo === g).map(i => `<option value="${i.k}" ${i.k === sel ? 'selected' : ''}>${f.esc(i.nome)} (${UN[i.un]})</option>`).join('')}</optgroup>`).join('');
  $('cLinhas').innerHTML = cLin.map((l, k) => {
    const it = l.id && itemK(l.id), us = it ? (it.prod ? ['un'] : unidadesDe(it.x)) : [], u = it ? (us.includes(l.u) ? l.u : (it.x && it.x.pack_unit) || it.un) : '';
    if (it) l.u = u;
    const fa = it ? (it.prod ? 1 : fator(u, it.x)) : null, q = num(l.q), v = num(l.v), qb = q > 0 && fa ? q * fa : null;
    const cu = qb && v != null && v >= 0 ? v / qb : null, base = it ? Math.max(Number(it.est) || 0, 0) : 0, nm = it && cu != null ? (it.custo == null || !base ? cu : (base * it.custo + v) / (base + qb)) : null;
    const conv = it && u !== it.un && fa ? ` · 1 ${UN[u]} = ${f.n(fa)} ${UN[it.un]}` : '';
    const vh = k ? ' class="vh"' : '', ob = k ? '' : ' <i aria-hidden="true">*</i>';
    return `<div class="linhaC lc4"><label><span${vh}>Item${ob}</span><select id="cI${k}" data-k="${k}" data-c="id">${opt(l.id)}</select></label><label><span${vh}>Quantidade${ob}</span><input id="cQ${k}" type="text" inputmode="decimal" data-k="${k}" data-c="q" value="${f.esc(l.q)}"></label><label><span${vh}>Unidade${ob}</span><select id="cU${k}" data-k="${k}" data-c="u" ${it ? '' : 'disabled'}>${(us.length ? us : ['un']).map(x => `<option value="${x}" ${x === u ? 'selected' : ''}>${UNL[x]}</option>`).join('')}</select></label><label><span${vh}>Valor pago (R$)${ob}</span><input id="cV${k}" type="text" inputmode="decimal" data-k="${k}" data-c="v" value="${f.esc(l.v)}"></label><button type="button" class="rm" data-rm="${k}" aria-label="Remover item ${k + 1}" ${cLin.length < 2 ? 'disabled' : ''}>✕</button>
      <span class="cu" ${it ? '' : 'hidden'}>${it ? `Em estoque: ${it.est == null ? 'não controlado' : f.n(it.est) + ' ' + UN[it.un]} · custo médio atual ${it.custo == null ? 'pendente' : brl4(it.custo) + ' por ' + UN[it.un]}${conv}` : 'Escolha o item, a quantidade, a unidade e o valor total pago.'}${cu != null ? ` · nesta compra <b>${brl4(cu)}</b> por ${UN[it.un]} · novo custo médio <b>${brl4(nm)}</b>` : ''}</span></div>`; }).join('');
  $('cTot').textContent = f.brl(cLin.reduce((a, l) => a + (num(l.v) || 0), 0));
  opcoesCat($('estCat'), S.estCat || 'todas'); tabelasEst($('cEst'), S.estB, S.estCat);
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
  const R = resumo(S.per), ks = ['delivery', 'store'];
  $('rlA').innerHTML = `Ticket médio de ${f.brl(R.por.delivery.ticket)} no Delivery e ${f.brl(R.por.store.ticket)} na Store ${PER()[S.per]}<small>Indicadores por divisão, com os pedidos reais. Delivery = entrega; Store = retirada na loja.</small>`;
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
let voltarSel = null, voltarPend = null;
const selDe = el => el && el.dataset && Object.keys(el.dataset).length ? Object.entries(el.dataset).filter(([k]) => k !== 'ok').map(([k, v]) => `[data-${k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}="${CSS.escape(v)}"]`).join('') : el && el.id ? '#' + CSS.escape(el.id) : null;
function voltarFoco() { if (!voltarPend || $('gav').classList.contains('on')) return; const a = document.activeElement; if (a && a !== document.body && a.isConnected) { voltarPend = null; return; } const n = document.querySelector('.tela.on ' + voltarPend); if (n) n.focus({ preventScroll: true }); voltarPend = null; }
function abrir(html, cls) { $('gav').classList.remove('larga', 'fmodal'); if (cls) $('gav').classList.add(cls); const ab = $('gav').classList.contains('on'); if (!ab) { foco = document.activeElement; voltarSel = selDe(foco); } $('gavC').innerHTML = html; $('gav').inert = false; $('gav').classList.add('on'); $('veu').classList.add('on'); $('gav').setAttribute('aria-hidden', 'false'); if (!ab) { const x = $('gav').querySelector('.x'); x && x.focus(); } }
function fechar() { if (!$('gav').classList.contains('on')) return; $('gav').inert = true; $('gav').classList.remove('on'); $('veu').classList.remove('on'); $('gav').setAttribute('aria-hidden', 'true'); fichaEd = null; if (foco && foco.isConnected && foco.focus) foco.focus({ preventScroll: true }); else { voltarPend = voltarSel; voltarFoco(); } if (voltarSel) voltarPend = voltarSel; }
// fechar a ficha com alterações pede confirmação
function pedirFechar() { if (fichaEd && fichaSuja() && !fichaEd.desc) { fichaEd.desc = true; $('fmFoot').innerHTML = fmRodape(); $('fmFoot').querySelector('[data-a=fcont]').focus(); return; } fechar(); }
$('veu').onclick = pedirFechar; addEventListener('keydown', e => { if (e.key === 'Escape') { if (fichaEd && fichaEd.desc) { fichaEd.desc = false; $('fmFoot').innerHTML = fmRodape(); $('fmFoot').querySelector('[data-a=fsalva]').focus(); } else pedirFechar(); $('pop').classList.remove('on'); } });
// foco preso na janela aberta
$('gav').addEventListener('keydown', e => { if (e.key !== 'Tab') return; const fs = [...$('gav').querySelectorAll('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null); if (!fs.length) return; const a = fs[0], z = fs[fs.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } });
$('gav').addEventListener('keydown', e => { fmEvento(e); });
$('gav').addEventListener('click', e => {
  if (fmEvento(e)) return;
  const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'SELECT') return; const a = b.dataset.a;
  if (a === 'fechar') return pedirFechar();
  if (a === 'rentPed') return rentPedido(b.dataset.c);
  if (a === 'pestFi') { const id = b.dataset.c; fechar(); return fichaTec(id); }
  if (a === 'catdel') return excluirAlgo(b, 'admin_stock_category_delete', { p_id: b.dataset.c }, 'Categoria excluída');
  if (a === 'matdel') return excluirAlgo(b, 'admin_stock_item_delete', { p_id: b.dataset.c }, 'Material excluído');
  acaoPedido(b);
});
$('gav').addEventListener('input', e => { fmEvento(e); });
$('gav').addEventListener('change', e => {
  if (fmEvento(e)) return;
  const i = e.target;
  if (i.dataset.a === 'st') { if (i.value !== D.pedidos.find(x => x.id === i.dataset.c)?.status) mudar(i.dataset.c, i.value, i).then(() => comanda(i.dataset.c)); return; }
  if (i.dataset.k !== undefined && i.dataset.c) { (S.prep[i.dataset.c] ||= {})[i.dataset.k] = i.checked; i.closest('li').classList.toggle('ok', i.checked); }
});

/* ---------- navegação ---------- */
const R = { painel, vendas, pedidos, financeiro, fiscal, produtos, compras, relatorios };
document.querySelector('#t-fiscal').addEventListener('click', e => { const b = e.target.closest('button[data-fx]'); if (b) fiscalProduto(b.dataset.fx); });
let atual = 'painel';
function render() { if ($('app').hidden) return; hdr(); R[atual](); cabecalho(); voltarFoco(); }
function ir(t) {
  atual = t; qa('.tela').forEach(s => s.classList.toggle('on', s.id === 't-' + t)); qa('.side nav a').forEach(a => a.toggleAttribute('aria-current', a.dataset.t === t));
  $('titulo').textContent = TIT[t]; $('subt').hidden = true; $('app').classList.remove('aberto'); $('menuBtn').setAttribute('aria-expanded', 'false'); $('pop').classList.remove('on'); fechar(); render(); scrollTo(0, 0);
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
$('agora').addEventListener('click', e => { const a = e.target.closest('a'); if (a) S.col = +a.dataset.c; });
$('modo').onclick = e => { const b = e.target.closest('button'); if (b) { S.modo = b.dataset.m; pedidos(); } };
$('etTabs').onclick = e => { const b = e.target.closest('button'); if (b) { S.col = +b.dataset.c; pedidos(); } };
$('quadro').onclick = e => { const b = e.target.closest('[data-a]'); if (b) acaoPedido(b); };
$('pdDet').onclick = e => { const b = e.target.closest('[data-a]'); if (b) acaoPedido(b); };
$('pdB').oninput = e => { S.pdBusca = e.target.value; pedidos(); };
$('concl').onclick = e => { const b = e.target.closest('[data-a]'); if (b) acaoPedido(b); };
$('novo').onclick = async () => { await carregarPedidos(); toast('Pedidos atualizados'); };
$('prCat').onchange = e => { S.cat = e.target.value; produtos(); };
$('prSt').onchange = e => { S.prSt = e.target.value; produtos(); };
$('prEv').addEventListener('change', e => { if (e.target.id === 'prEvP') { S.evp = e.target.value; prEvolucao(); $('prEvP').focus(); } });
$('prB').oninput = e => { S.busca = e.target.value; produtos(); };
$('prT').onchange = async e => {
  const p = prod(e.target.dataset.p); if (!p) return; const v = e.target.checked; e.target.disabled = true;
  try { await rpc('admin_update_product', { p_id: p.id, p_changes: { available: v } }); toast(`${nomeP(p)}: ${v ? 'de volta ao cardápio' : 'fora do cardápio'}`); await carregarGestao(); }
  catch (x) { if (x instanceof ErroSenha) return sairPorSenha(x.message); toast(x.message); e.target.checked = !v; e.target.disabled = false; }
};
document.querySelector('#t-produtos').addEventListener('click', async e => {
  const ir = e.target.closest('[data-ir]'); if (ir) { e.preventDefault(); const n = $(ir.dataset.ir); n.scrollIntoView({ block: 'start' }); const x = n.querySelector('select,input,button'); x && x.focus({ preventScroll: true }); return; }
  const b = e.target.closest('button'); if (!b) return; const ds = b.dataset;
  if (ds.fi) return fichaTec(ds.fi);
  if (ds.entra) { cLin = [{ id: ds.entra, q: '', v: '', u: '' }]; location.hash = '#compras'; return; }
  if (b.id === 'novoMat') { const c = (E().stock_categories || []).filter(x => x.active).sort((a, b) => a.sort - b.sort)[0]; return materialEd(null, c && c.id); }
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
document.querySelector('#t-compras').addEventListener('click', e => { const b = e.target.closest('#cEst button, .estCtl button'); if (b) cliqueEst(b); });
$('estB').oninput = e => { S.estB = e.target.value; tabelasEst($('cEst'), S.estB, S.estCat); };
$('estCat').onchange = e => { S.estCat = e.target.value; tabelasEst($('cEst'), S.estB, S.estCat); };
document.addEventListener('change', e => { const t = e.target; if ((t.dataset.est || t.dataset.cm || t.dataset.min) && t.closest('.le')) salvarEstoque(t); });
$('cLinhas').addEventListener('input', e => { const t = e.target, k = t.dataset.k; if (k === undefined || t.tagName === 'SELECT') return; cLin[k][t.dataset.c] = t.value; const pos = t.id, ss = t.selectionStart; compras(); const n = $(pos); if (n) { n.focus(); try { n.setSelectionRange(ss, ss); } catch (x) {} } });
$('cLinhas').addEventListener('change', e => { const t = e.target; if (t.tagName === 'SELECT') { const l = cLin[t.dataset.k]; l[t.dataset.c] = t.value; if (t.dataset.c === 'id') l.u = ''; const id = t.id; compras(); const n = $(id); n && n.focus(); } });
$('cLinhas').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { cLin.splice(+b.dataset.rm, 1); compras(); } });
$('cMais').onclick = () => { cLin.push({ id: '', q: '', v: '', u: '' }); compras(); $('cI' + (cLin.length - 1)).focus(); };
$('cForm').onsubmit = e => { e.preventDefault(); salvarCompra(); };
$('rlC').onclick = async () => { const t = [...$('rlT').rows].map(r => [...r.cells].map(c => c.textContent.trim()).join(';')).join('\n'); try { await navigator.clipboard.writeText(t); toast('Tabela copiada'); } catch (e) { toast('Não foi possível copiar neste navegador'); } };
$('hF').addEventListener('change', e => { if (e.target.dataset.h) mudaFiltro(e.target); });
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
if (senha) entrar(); else $('login').hidden = false;
})();
