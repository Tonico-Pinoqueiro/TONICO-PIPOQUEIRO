/* Tonico Pipoqueiro – Clube Pipoca — Gestão 360 › Marketing e Fidelização.
   Lê pelas funções mkt_* do Supabase (senha do painel). Toda alteração pede motivo e
   só é aceita pelo servidor com a conta da proprietária (código por e-mail no Controle do Delivery).
   Nada aqui liga um programa sozinho: a chave de cada programa fica no Controle do Delivery. */
"use strict";
(() => {
const G = window.tonicoGestao;
if (!G) return;
const $ = id => document.getElementById(id);
const e = G.esc;
const brl = c => G.f.brl((Number(c) || 0) / 100);
const data = d => d ? new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('pt-BR') : '—';
const dataHora = d => d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
const ST = {
  rascunho: ['Rascunho', 'am'], ativo: ['Ativa', 'ok'], pausado: ['Pausada', 'am'], encerrado: ['Encerrada', 'vm'],
  pendente: ['Pendente', 'am'], confirmada: ['Confirmada', 'ok'], rejeitada: ['Rejeitada', 'vm'], revertida: ['Revertida', 'vm'], revisao: ['Em revisão', 'am'],
  reservado: ['Reservado', 'am'], preparando: ['Preparando', 'am'], entregue: ['Entregue', 'ok'], cancelado: ['Cancelado', 'vm'],
  disponivel: ['Disponível', 'ok'], utilizado: ['Utilizado', 'ok'], expirado: ['Expirado', 'vm'], inelegivel: ['Inelegível', 'vm'], revogado: ['Revogado', 'vm']
};
const sit = s => { const x = ST[s] || [s || '—', '']; return `<span class="sitP ${x[1]}">${e(x[0])}</span>`; };
const NOMES = { indique: 'Clube de Amigos Tonico', boas_vindas: 'Desconto do amigo indicado', recompensas: 'Pontos e Kit Pipoca em Família', compra_propria: 'Pontos por compra própria', aniversario: 'Aniversário Premiado' };
const CHAVE = { indique: 'indique', boas_vindas: 'indique', recompensas: 'recompensas', compra_propria: 'recompensas', aniversario: 'aniversario' };
const PARAMS = {
  indique: [['pontos_por_indicacao', 'Pontos por amigo que conclui a primeira compra', 'pts']],
  boas_vindas: [['valor_centavos', 'Desconto do amigo indicado', 'R$'], ['minimo_centavos', 'Compra mínima em produtos', 'R$']],
  recompensas: [['pontos_por_kit', 'Pontos para 1 Kit Pipoca em Família', 'pts'], ['validade_dias', 'Validade dos pontos', 'dias'], ['max_kits_por_resgate', 'Kits por resgate', 'un']],
  compra_propria: [['pontos_por_compra', 'Pontos por compra própria concluída (0 = desligado)', 'pts']],
  aniversario: [['minimo_centavos', 'Mínimo em outros produtos', 'R$'], ['antecedencia_dias', 'Antecedência do cadastro da data', 'dias'], ['compras_previas', 'Compras concluídas antes do aniversário', 'un'], ['janela_dias', 'Dias para usar o presente', 'dias']]
};
const S = { aba: 'visao', busca: '', fInd: '', fRes: '', cli: null, carregando: false, t: 0 };
const D = {};

async function ler(nome, args, chave) {
  try { D[chave] = await G.rpc(nome, args); D.erro = ''; }
  catch (x) { if (x instanceof G.ErroSenha) return G.sair(x.message); D.erro = x.message; }
}
async function carregar(forcar) {
  if (S.carregando) return;
  if (!forcar && Date.now() - S.t < 30000 && D['a_' + S.aba]) return;
  S.carregando = true; $('mkA').textContent = 'Carregando…';
  await ler('mkt_visao', {}, 'visao');
  const extra = { amigos: ['mkt_amigos', {}], clientes: ['mkt_clientes', { p_busca: S.busca }], indicacoes: ['mkt_indicacoes', { p_status: S.fInd || null }], resgates: ['mkt_resgates', { p_status: S.fRes || null }],
    cupons: ['mkt_cupons', {}], aniversario: ['mkt_aniversariantes', { p_dias: 30 }], auditoria: ['mkt_auditoria', {}] }[S.aba];
  if (extra) await ler(extra[0], extra[1], S.aba);
  if (S.aba === 'clientes' && S.cli) await ler('mkt_cliente_extrato', { p_customer: S.cli }, 'extrato');
  D['a_' + S.aba] = true; S.t = Date.now(); S.carregando = false; desenhar();
}

// Motivo obrigatório: diálogo próprio (sem alert/prompt do navegador)
function motivo(titulo, texto) {
  return new Promise(ok => {
    const d = $('mkMot'), x = $('mkMotX');
    $('mkMotT').textContent = titulo; $('mkMotD').textContent = texto || ''; $('mkMotE').textContent = ''; x.value = '';
    const fim = v => { d.close(); $('mkMotF').onsubmit = null; $('mkMotC').onclick = null; d.oncancel = null; ok(v); };
    $('mkMotF').onsubmit = ev => { ev.preventDefault(); const v = x.value.trim(); if (v.length < 5) { $('mkMotE').textContent = 'Escreva o motivo com pelo menos 5 caracteres.'; x.focus(); return; } fim(v); };
    $('mkMotC').onclick = () => fim(null); d.oncancel = ev => { ev.preventDefault(); fim(null); };
    d.showModal(); x.focus();
  });
}
async function alterar(nome, args, titulo, texto, destino) {
  if (!G.dona()) { G.toast('Entre com a conta da proprietária no Controle do Delivery para alterar.'); return null; }
  const m = await motivo(titulo, texto); if (!m) return null;
  try { const r = await G.rpc(nome, { ...args, p_motivo: m }); if (destino) D[destino] = r; G.toast('Alteração salva e registrada na auditoria.'); S.t = 0; return r; }
  catch (x) { if (x instanceof G.ErroSenha) { G.sair(x.message); return null; } G.toast(x.message); return null; }
}

function aviso() {
  const v = D.visao; if (!v) return '';
  const partes = [];
  if (!v.dono) partes.push('Você pode consultar tudo. Para alterar, entre com a conta da proprietária em <a href="#delivery">Controle do Delivery</a>.');
  if (v.modo !== 'aberto') partes.push('O delivery está em <b>homologação</b>: nenhum programa vale para clientes enquanto o Controle do Delivery não abrir a loja e ligar a chave de cada programa.');
  return partes.length ? `<p class="mkAviso">${partes.join(' ')}</p>` : '';
}
const kpi = (rot, val, sub) => `<div class="card mkK"><span>${e(rot)}</span><b>${val}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;

function visao() {
  const v = D.visao; if (!v) return '';
  const ind = v.indicacoes || {}, res = v.resgates || {}, bu = v.beneficios_usados || {};
  const camp = (v.campanhas || []).map(c => `<tr><th scope="row">${e(NOMES[c.id] || c.nome)}</th><td>${sit(c.status)}</td>
    <td>${v.chaves[CHAVE[c.id]] ? '<span class="sitP ok">Chave ligada</span>' : '<span class="sitP vm">Chave desligada</span>'}</td>
    <td>${c.efetiva ? '<span class="sitP ok">Valendo para clientes</span>' : '<span class="sitP">Sem efeito</span>'}</td></tr>`).join('');
  const vi = v.vendas_indicacao || {};
  return aviso() + `<div class="mkKs">
    ${kpi('Clientes cadastrados', G.f.n(v.clientes), G.f.n(v.consentimento) + ' aceitam ofertas')}
    ${kpi('Pontos disponíveis', G.f.n(v.pontos_saldo), 'saldo somado das contas')}
    ${kpi('Pontos pendentes', G.f.n(v.pontos_pendentes || 0), 'compras aguardando conclusão')}
    ${kpi('Pontos resgatados', G.f.n(v.pontos_resgatados), G.f.n(v.kits_resgatados || 0) + ' kits resgatados')}
    ${kpi('Indicações confirmadas (Clube de Amigos)', G.f.n(ind.confirmada || 0), G.f.n((ind.pendente || 0) + (ind.revisao || 0)) + ' aguardando')}
    ${kpi('Vendas por indicação', G.f.n(vi.pedidos || 0), G.f.brl(vi.total || 0) + ' em pedidos')}
    ${kpi('Cupons utilizados', G.f.n(v.cupons_utilizados || 0), G.f.n(v.cupons_ativos) + ' cupons ativos')}
    ${kpi('Descontos concedidos', brl(v.descontos_concedidos_centavos || 0), 'desconto do amigo, aniversário e cupons')}
    ${kpi('Resgates em aberto', G.f.n((res.reservado || 0) + (res.preparando || 0)), G.f.n(v.aniversariantes_30d) + ' aniversariantes em 30 dias')}
  </div>
  <div class="card"><h2>Programas <small>valem para o cliente só com a campanha ativa e a chave ligada no Controle do Delivery</small></h2>
    <div class="scroll"><table class="tab stack"><thead><tr><th scope="col">Programa</th><th scope="col">Campanha</th><th scope="col">Controle do Delivery</th><th scope="col">Situação</th></tr></thead><tbody>${camp}</tbody></table></div></div>`;
}

function clientes() {
  const lista = D.clientes || [];
  const linhas = lista.map(c => `<tr${S.cli === c.id ? ' class="mkSel"' : ''}><th scope="row">${e(c.nome)}<small>${e(c.email || '')}</small></th><td>${e(c.telefone || '—')}</td><td>${e(c.codigo || '—')}</td>
    <td class="r">${G.f.n(c.saldo)}</td><td class="r">${G.f.n(c.confirmadas)}${c.pendentes ? ` <small>+${G.f.n(c.pendentes)} pend.</small>` : ''}</td><td>${e(c.aniversario || '—')}</td>
    <td class="r">${G.f.n(c.pedidos)}</td><td><button class="btn xs" type="button" data-cli="${e(c.id)}">Extrato</button></td></tr>`).join('');
  const sel = lista.find(c => c.id === S.cli), ex = D.extrato;
  const extrato = sel && ex ? `<div class="card mkEx"><h2>Extrato de ${e(sel.nome)} <small>saldo ${G.f.n(ex.saldo)} pontos</small></h2>
    <form class="mkLin" id="mkAj"><label>Ajuste de pontos<input type="number" id="mkAjP" min="-50" max="50" step="1" required></label><button class="btn navy" type="submit">Ajustar</button>
      <span class="sim">De −50 a +50. O saldo nunca fica negativo. Exige motivo.</span></form>
    <div class="scroll"><table class="tab stack"><thead><tr><th scope="col">Quando</th><th scope="col">Movimento</th><th scope="col">Pedido</th><th scope="col" class="r">Pontos</th><th scope="col">Vence</th></tr></thead><tbody>
    ${(ex.extrato || []).map(l => `<tr><td>${dataHora(l.quando)}</td><td>${e(l.motivo || l.tipo)}</td><td>${e(l.pedido || '—')}</td><td class="r ${l.pontos < 0 ? 'neg' : ''}">${l.pontos > 0 ? '+' : ''}${G.f.n(l.pontos)}</td><td>${l.vence ? data(l.vence) : '—'}</td></tr>`).join('') || '<tr><td colspan="5" class="vazio">Sem movimentos.</td></tr>'}
    </tbody></table></div></div>` : '';
  return aviso() + `<form class="mkLin" id="mkBusca" role="search"><label>Buscar cliente<input type="search" id="mkBuscaX" value="${e(S.busca)}" placeholder="Nome, e-mail, telefone ou código"></label><button class="btn" type="submit">Buscar</button></form>
  <div class="card"><h2>Clientes <small>${G.f.n(lista.length)} mostrados (até 200)</small></h2><div class="scroll"><table class="tab stack"><thead><tr><th scope="col">Cliente</th><th scope="col">WhatsApp</th><th scope="col">Código</th><th scope="col" class="r">Saldo</th><th scope="col" class="r">Indicações</th><th scope="col">Aniversário</th><th scope="col" class="r">Pedidos</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead>
  <tbody>${linhas || '<tr><td colspan="8" class="vazio">Nenhum cliente encontrado.</td></tr>'}</tbody></table></div></div>${extrato}`;
}

const filtro = (id, atual, ops) => `<label class="mkF">Situação<select id="${id}"><option value="">Todas</option>${ops.map(o => `<option value="${o}"${o === atual ? ' selected' : ''}>${e(ST[o][0])}</option>`).join('')}</select></label>`;
function indicacoes() {
  const l = D.indicacoes || [];
  return aviso() + filtro('mkFInd', S.fInd, ['pendente', 'revisao', 'confirmada', 'rejeitada', 'revertida']) + `<div class="card"><h2>Indicações <small>o ponto só entra quando o pedido do amigo está pago e entregue</small></h2><div class="scroll"><table class="tab stack"><thead><tr><th scope="col">Quando</th><th scope="col">Quem indicou</th><th scope="col">Amigo</th><th scope="col">Pedido</th><th scope="col">Situação</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead><tbody>
  ${l.map(r => `<tr><td>${dataHora(r.quando)}</td><th scope="row">${e(r.indicante)}<small>${e(r.codigo)}</small></th><td>${e(r.indicado || '—')}</td>
    <td>${e(r.pedido || '—')}${r.pedido ? `<small>${e(r.pedido_status || '')}${r.pago ? ', pago' : ''}</small>` : ''}</td><td>${sit(r.status)}${r.motivo ? `<small>${e(r.motivo)}</small>` : ''}</td>
    <td class="mkAc">${['pendente', 'revisao'].includes(r.status) ? `${r.status === 'pendente' ? `<button class="btn xs" type="button" data-ind="revisao" data-id="${e(r.id)}">Revisar</button>` : `<button class="btn xs" type="button" data-ind="liberar" data-id="${e(r.id)}">Liberar</button>`}<button class="btn xs cx" type="button" data-ind="rejeitar" data-id="${e(r.id)}">Rejeitar</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="vazio">Nenhuma indicação.</td></tr>'}
  </tbody></table></div></div>`;
}

function resgates() {
  const l = D.resgates || [];
  return aviso() + filtro('mkFRes', S.fRes, ['reservado', 'preparando', 'entregue', 'cancelado']) + `<div class="card"><h2>Resgates do Kit Pipoca em Família <small>retirada na loja; cancelar devolve os pontos</small></h2><div class="scroll"><table class="tab stack"><thead><tr><th scope="col">Quando</th><th scope="col">Cliente</th><th scope="col">Recompensa</th><th scope="col">Sabor</th><th scope="col">Situação</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead><tbody>
  ${l.map(r => `<tr><td>${dataHora(r.quando)}</td><th scope="row">${e(r.cliente)}<small>${e(r.telefone || '')}</small></th><td>${e(r.recompensa)}<small>${G.f.n(r.pontos)} pontos · ${e(r.modalidade)}</small></td><td>${e(r.sabor || '—')}</td><td>${sit(r.status)}</td>
    <td class="mkAc">${r.status === 'reservado' ? `<button class="btn xs" type="button" data-res="preparando" data-id="${e(r.id)}">Preparar</button>` : ''}${['reservado', 'preparando'].includes(r.status) ? `<button class="btn xs navy" type="button" data-res="entregue" data-id="${e(r.id)}">Entregue</button><button class="btn xs cx" type="button" data-res="cancelado" data-id="${e(r.id)}">Cancelar</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="vazio">Nenhum resgate.</td></tr>'}
  </tbody></table></div></div>`;
}

const PUB = { todos: 'Todos com conta', atribuidos: 'Só clientes escolhidos', novos: 'Só primeira compra', inativos: 'Clientes inativos (60 dias sem comprar)', aniversariantes: 'Aniversariantes do mês' };
function cupons() {
  const l = D.cupons || [];
  const desc = k => k.tipo === 'valor' ? brl(k.valor_centavos) : G.f.n(k.percentual) + '%' + (k.teto_centavos ? ' até ' + brl(k.teto_centavos) : '');
  return aviso() + `<div class="card"><h2>Cupons <small>novo cupom nasce em rascunho; ativar é uma segunda ação</small></h2><div class="scroll"><table class="tab stack"><thead><tr><th scope="col">Cupom</th><th scope="col">Desconto</th><th scope="col">Regras</th><th scope="col" class="r">Usos</th><th scope="col">Situação</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead><tbody>
  ${l.map(k => `<tr><th scope="row">${e(k.code)}<small>${e(k.nome)}</small></th><td>${desc(k)}</td><td>${e(PUB[k.publico] || k.publico)}${k.publico === 'atribuidos' ? ` (${G.f.n(k.atribuidos)})` : ''}<small>mínimo ${brl(k.minimo_centavos)} · ${G.f.n(k.limite_cliente)} por cliente${k.limite_global ? ' · ' + G.f.n(k.limite_global) + ' no total' : ''}${k.fim ? ' · até ' + data(k.fim) : ''}</small></td>
    <td class="r">${G.f.n(k.usos)}</td><td>${sit(k.status)}</td>
    <td class="mkAc">${k.status !== 'encerrado' ? `${k.status !== 'ativo' ? `<button class="btn xs navy" type="button" data-cup="ativo" data-id="${e(k.id)}">Ativar</button>` : `<button class="btn xs" type="button" data-cup="pausado" data-id="${e(k.id)}">Pausar</button>`}<button class="btn xs cx" type="button" data-cup="encerrado" data-id="${e(k.id)}">Encerrar</button>` : ''}
      ${k.publico === 'atribuidos' && k.status !== 'encerrado' ? `<button class="btn xs" type="button" data-atr="${e(k.id)}">Atribuir</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="vazio">Nenhum cupom criado.</td></tr>'}
  </tbody></table></div></div>
  <form class="card mkCup" id="mkCupF" novalidate><h2>Nova promoção ou cupom <small>nasce em rascunho; nada é ativado sem você</small></h2>
    <label>Nome interno<input id="mkCN" maxlength="80" required></label>
    <label>Código<input id="mkCC" maxlength="24" required autocapitalize="characters" pattern="[A-Za-z0-9-]{3,24}"></label>
    <label>Tipo<select id="mkCT"><option value="valor">Desconto em reais</option><option value="percentual">Desconto em %</option></select></label>
    <label id="mkCVl">Valor (R$)<input id="mkCV" inputmode="decimal" required></label>
    <label id="mkCPl" hidden>Porcentagem<input id="mkCP" type="number" min="1" max="50" step="1"></label>
    <label id="mkCTl" hidden>Teto do desconto (R$, opcional)<input id="mkCTe" inputmode="decimal"></label>
    <label>Compra mínima em produtos (R$)<input id="mkCM" inputmode="decimal" value="0"></label>
    <label>Quem pode usar<select id="mkCPu"><option value="atribuidos">Só clientes escolhidos</option><option value="novos">Só primeira compra</option><option value="inativos">Clientes inativos (60 dias sem comprar)</option><option value="aniversariantes">Aniversariantes do mês</option><option value="todos">Todos com conta</option></select></label>
    <label>Usos por cliente<input id="mkCL" type="number" min="1" max="20" value="1"></label>
    <label>Usos no total (opcional)<input id="mkCG" type="number" min="1"></label>
    <label>Começa em (opcional)<input id="mkCI" type="date"></label>
    <label>Válido até (opcional)<input id="mkCF" type="date"></label>
    <div class="mkCupB"><button class="btn pri" type="submit">Criar em rascunho</button></div>
  </form>`;
}

function aniversario() {
  const a = D.aniversario || {}, p = a.proximos || [], c = a.correcoes || [];
  return aviso() + `<div class="card"><h2>Pedidos de correção da data <small>aprovar faz a antecedência recomeçar a contar</small></h2><div class="scroll"><table class="tab stack"><thead><tr><th scope="col">Cliente</th><th scope="col">De</th><th scope="col">Para</th><th scope="col">Motivo do cliente</th><th scope="col"><span class="sr-only">Ações</span></th></tr></thead><tbody>
  ${c.map(x => `<tr><th scope="row">${e(x.cliente)}<small>${dataHora(x.quando)}</small></th><td>${e(x.de)}</td><td>${e(x.para)}</td><td>${e(x.motivo)}</td><td class="mkAc"><button class="btn xs navy" type="button" data-anv="1" data-id="${e(x.id)}">Aprovar</button><button class="btn xs cx" type="button" data-anv="0" data-id="${e(x.id)}">Recusar</button></td></tr>`).join('') || '<tr><td colspan="5" class="vazio">Nenhum pedido de correção.</td></tr>'}
  </tbody></table></div></div>
  <div class="card"><h2>Aniversariantes dos próximos 30 dias <small>contato só com quem aceitou receber ofertas</small></h2><div class="scroll"><table class="tab stack"><thead><tr><th scope="col">Data</th><th scope="col">Cliente</th><th scope="col">Aceita ofertas</th><th scope="col">Presente</th></tr></thead><tbody>
  ${p.map(x => `<tr><td>${data(x.data)}</td><th scope="row">${e(x.nome || '(sem nome)')}<small>${x.consentimento ? e(x.telefone || '') : ''}</small></th><td>${x.consentimento ? 'Sim' : 'Não'}</td><td>${x.presente ? sit(x.presente) : '<span class="sitP">Ainda não avaliado</span>'}</td></tr>`).join('') || '<tr><td colspan="4" class="vazio">Ninguém faz aniversário nos próximos 30 dias.</td></tr>'}
  </tbody></table></div></div>`;
}

function config() {
  const v = D.visao; if (!v) return '';
  const cents = ['valor_centavos', 'minimo_centavos'];
  const cards = (v.campanhas || []).filter(c => !['indique', 'boas_vindas'].includes(c.id)).map(c => `<form class="card mkCfg" data-cfg="${e(c.id)}" novalidate><h2>${e(NOMES[c.id] || c.nome)} <small>versão ${G.f.n(c.version)}</small></h2>
    <label>Situação da campanha<select name="status">${['rascunho', 'ativo', 'pausado', 'encerrado'].map(s => `<option value="${s}"${s === c.status ? ' selected' : ''}>${ST[s][0]}</option>`).join('')}</select></label>
    ${(PARAMS[c.id] || []).map(([k, rot, un]) => `<label>${e(rot)}<input name="${k}" inputmode="${un === 'R$' ? 'decimal' : 'numeric'}" value="${cents.includes(k) ? G.f.dec((c.params[k] || 0) / 100) .replace('.', ',') : e(c.params[k] ?? '')}"><small>${e(un)}</small></label>`).join('')}
    ${c.id === 'aniversario' ? '<p class="sim">Presente: 1 Pipoca Pequena salgada, sem queijo, uma vez por ano, com 1 compra concluída antes do aniversário.</p>' : ''}
    ${c.id === 'recompensas' ? (v.recompensas || []).map(r => `<p class="mkLin">${e(r.nome)} · ${G.f.n(r.pontos)} pontos · ${r.ativo ? '<span class="sitP ok">Disponível para resgate</span>' : '<span class="sitP vm">Indisponível</span>'} <button class="btn xs" type="button" data-rec="${e(r.id)}" data-on="${r.ativo ? 0 : 1}">${r.ativo ? 'Tornar indisponível' : 'Tornar disponível'}</button></p>`).join('') : ''}
    <button class="btn navy" type="submit">Salvar campanha</button></form>`).join('');
  return aviso() + `<p class="sim">O Clube de Amigos (níveis, desconto do amigo e regulamento) é configurado na aba Clube de Amigos.</p><p class="sim">Ativar uma campanha aqui não liga o programa para clientes: a chave de cada programa fica no Controle do Delivery, só da proprietária, e vale só com o delivery aberto.</p><div class="mkCfgs">${cards}</div>`;
}

function auditoria() {
  const l = D.auditoria || [];
  return `<div class="card"><h2>Auditoria <small>últimas 100 alterações</small></h2><div class="scroll"><table class="tab stack"><thead><tr><th scope="col">Quando</th><th scope="col">Quem</th><th scope="col">O quê</th><th scope="col">Motivo</th></tr></thead><tbody>
  ${l.map(a => `<tr><td>${dataHora(a.quando)}</td><td>${e(a.quem || '—')}</td><td>${e(a.acao)}<small>${e(a.alvo || '')}</small></td><td>${e(a.motivo || '')}</td></tr>`).join('') || '<tr><td colspan="4" class="vazio">Nenhuma alteração registrada.</td></tr>'}
  </tbody></table></div></div>`;
}


const PRODUTOS_PREMIO = { 'pipoca-pequena': 'Pipoca Pequena', 'pipoca-media': 'Pipoca Média', 'pipoca-grande': 'Pipoca Grande', 'pipoca-extra-grande': 'Pipoca Extra Grande', 'pipoca-max-grande': 'Pipoca Max Grande', 'pipoca-saco-familia': 'Pipoca Saco Família (MAX)' };
const STR = { reservado: ['Reservada', 'am'], no_pedido: ['No pedido', 'am'], concluido: ['Entregue', 'ok'], cancelado: ['Cancelada', 'vm'] };
function amigos() {
  const a = D.amigos; if (!a) return aviso();
  const pi = a.campanha?.params || {}, pb = a.desconto?.params || {};
  const niveis = (pi.niveis || []).concat([{}, {}, {}, {}, {}]).slice(0, 5);
  const opcoes = sel => Object.entries(PRODUTOS_PREMIO).map(([id, nome]) => `<option value="${id}"${id === sel ? ' selected' : ''}>${e(nome)}</option>`).join('');
  const reais2 = c => G.f.dec((Number(c) || 0) / 100).replace('.', ',');
  return aviso() + `<div class="mkKs">
    ${kpi('Participantes', G.f.n(a.participantes), 'clientes que já indicaram')}
    ${kpi('Indicações', G.f.n(a.indicacoes), G.f.n(a.pendentes) + ' aguardando compra')}
    ${kpi('Confirmadas', G.f.n(a.confirmadas), G.f.n(a.novos_clientes) + ' clientes novos')}
    ${kpi('Taxa de conversão', G.f.n(a.conversao) + '%', 'confirmadas sobre indicações')}
    ${kpi('Faturamento por indicação', G.f.brl(a.faturamento || 0), 'pedidos confirmados dos amigos')}
    ${kpi('Descontos concedidos', brl(a.descontos_centavos || 0), 'desconto de ' + G.f.n(pb.percentual || 10) + '% dos amigos')}
    ${kpi('Recompensas liberadas', G.f.n(a.recompensas_liberadas), G.f.n(a.recompensas_abertas) + ' reservadas ou em pedido')}
    ${kpi('Recompensas resgatadas', G.f.n(a.recompensas_resgatadas), 'pipocas entregues')}
    ${kpi('Custo estimado', G.f.brl(a.custo_estimado || 0), 'custo cadastrado das pipocas entregues')}
  </div>
  <div class="card"><h2>Ranking de indicações <small>10 clientes com mais indicações confirmadas</small></h2><div class="scroll"><table class="tab stack"><thead><tr><th scope="col">Cliente</th><th scope="col" class="r">Confirmadas</th><th scope="col" class="r">Total</th><th scope="col" class="r">Saldo</th></tr></thead><tbody>
  ${(a.ranking || []).map(r => `<tr><th scope="row">${e(r.nome || '(sem nome)')}</th><td class="r">${G.f.n(r.confirmadas)}</td><td class="r">${G.f.n(r.total)}</td><td class="r">${G.f.n(r.saldo)}</td></tr>`).join('') || '<tr><td colspan="4" class="vazio">Nenhuma indicação ainda.</td></tr>'}
  </tbody></table></div></div>
  <div class="card"><h2>Resgates do Clube de Amigos <small>a pipoca grátis entra no pedido do cliente</small></h2><div class="scroll"><table class="tab stack"><thead><tr><th scope="col">Quando</th><th scope="col">Cliente</th><th scope="col">Recompensa</th><th scope="col" class="r">Indicações</th><th scope="col">Pedido</th><th scope="col">Situação</th></tr></thead><tbody>
  ${(a.resgates || []).map(r => `<tr><td>${dataHora(r.data)}</td><th scope="row">${e(r.cliente || '')}</th><td>${e(r.produto || '')}${r.sabor ? `<small>${e(r.sabor)}</small>` : ''}</td><td class="r">${G.f.n(r.amigos)}</td><td>${e(r.pedido || '—')}</td><td>${(x => `<span class="sitP ${x[1]}">${e(x[0])}</span>`)(STR[r.status] || [r.status, ''])}</td></tr>`).join('') || '<tr><td colspan="6" class="vazio">Nenhum resgate.</td></tr>'}
  </tbody></table></div></div>
  <form class="card mkCfg" id="mkAmF" novalidate><h2>Configurações do Clube de Amigos <small>versão ${G.f.n(a.campanha?.version || 0)}</small></h2>
    <label>Situação do programa<select name="status">${['rascunho', 'ativo', 'pausado', 'encerrado'].map(x => `<option value="${x}"${x === a.campanha?.status ? ' selected' : ''}>${ST[x][0]}</option>`).join('')}</select></label>
    <fieldset class="mkNiveis"><legend>Recompensas por quantidade de amigos (deixe em branco para não usar)</legend>
    ${niveis.map((n, i) => `<div class="mkLin"><label>Amigos<input name="amigos${i}" inputmode="numeric" value="${e(n.amigos ?? '')}"></label><label>Pipoca grátis<select name="produto${i}"><option value="">—</option>${opcoes(n.produto_id)}</select></label></div>`).join('')}
    </fieldset>
    <label>Desconto do amigo na primeira compra<input name="percentual" inputmode="numeric" value="${e(pb.percentual ?? 10)}"><small>%</small></label>
    <label>Limite do desconto<input name="teto" inputmode="decimal" value="${reais2(pb.teto_centavos ?? 500)}"><small>R$</small></label>
    <label>Compra mínima em produtos (sem a entrega)<input name="minimo" inputmode="decimal" value="${reais2(pb.minimo_centavos ?? pi.minimo_centavos ?? 2500)}"><small>R$</small></label>
    <label>Regulamento<textarea name="regulamento" rows="5" maxlength="3000">${e(pi.regulamento || '')}</textarea></label>
    <p class="sim">Tudo é conferido pelo servidor e fica na auditoria. A chave "Indique" no Controle do Delivery continua decidindo se o programa vale para clientes.</p>
    <button class="btn navy" type="submit">Salvar Clube de Amigos</button></form>`;
}

const TELAS = { visao, amigos, clientes, indicacoes, resgates, cupons, aniversario, config, auditoria };
function desenhar() {
  document.querySelectorAll('#mkAbas [data-mk]').forEach(b => { const on = b.dataset.mk === S.aba; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
  const v = D.visao;
  $('mkA').textContent = D.erro ? D.erro : v ? (v.dono ? 'Conta da proprietária conectada: alterações liberadas, sempre com motivo.' : 'Consulta liberada. Alterações só com a conta da proprietária.') : 'Carregando…';
  $('mkCorpo').innerHTML = D.erro && !v ? `<p class="vazio">${e(D.erro)}</p>` : TELAS[S.aba]();
  ligar();
}

const reais = t => { const x = String(t ?? '').trim().replace(/\s|R\$/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); if (x === '') return null; const n = Number(x); return Number.isFinite(n) ? Math.round(n * 100) : null; };
function ligar() {
  const c = $('mkCorpo');
  const busca = $('mkBusca'); if (busca) busca.onsubmit = ev => { ev.preventDefault(); S.busca = $('mkBuscaX').value; S.cli = null; carregar(true); };
  c.querySelectorAll('[data-cli]').forEach(b => b.onclick = () => { S.cli = b.dataset.cli; carregar(true); });
  const aj = $('mkAj'); if (aj) aj.onsubmit = async ev => { ev.preventDefault(); const p = parseInt($('mkAjP').value, 10); if (!p) { G.toast('Informe os pontos do ajuste.'); return; }
    if (await alterar('mkt_ajustar_pontos', { p_customer: S.cli, p_pontos: p, p_chave: crypto.randomUUID() }, 'Ajustar ' + (p > 0 ? '+' : '') + p + ' pontos', 'O ajuste fica no extrato do cliente.', 'extrato')) { D.a_clientes = false; carregar(true); } };
  const fi = $('mkFInd'); if (fi) fi.onchange = () => { S.fInd = fi.value; carregar(true); };
  const fr = $('mkFRes'); if (fr) fr.onchange = () => { S.fRes = fr.value; carregar(true); };
  c.querySelectorAll('[data-ind]').forEach(b => b.onclick = async () => {
    const t = { revisao: 'Pôr a indicação em revisão', liberar: 'Liberar a indicação', rejeitar: 'Rejeitar a indicação' }[b.dataset.ind];
    if (await alterar('mkt_indicacao_decidir', { p_id: b.dataset.id, p_acao: b.dataset.ind }, t, b.dataset.ind === 'rejeitar' ? 'Quem indicou não recebe o ponto.' : '', 'indicacoes')) carregar(true); });
  c.querySelectorAll('[data-res]').forEach(b => b.onclick = async () => {
    const t = { preparando: 'Marcar resgate em preparo', entregue: 'Confirmar entrega do kit', cancelado: 'Cancelar o resgate' }[b.dataset.res];
    if (await alterar('mkt_resgate_status', { p_id: b.dataset.id, p_status: b.dataset.res }, t, b.dataset.res === 'cancelado' ? 'Os pontos voltam para o cliente.' : '', 'resgates')) carregar(true); });
  c.querySelectorAll('[data-cup]').forEach(b => b.onclick = async () => {
    const t = { ativo: 'Ativar o cupom', pausado: 'Pausar o cupom', encerrado: 'Encerrar o cupom' }[b.dataset.cup];
    if (await alterar('mkt_cupom_status', { p_id: b.dataset.id, p_status: b.dataset.cup }, t, b.dataset.cup === 'encerrado' ? 'Cupom encerrado não volta a valer.' : b.dataset.cup === 'ativo' ? 'Só vale para clientes com a chave de promoções ligada no Controle do Delivery.' : '', 'cupons')) carregar(true); });
  c.querySelectorAll('[data-atr]').forEach(b => b.onclick = async () => {
    if (!D.clientes) await ler('mkt_clientes', { p_busca: '' }, 'clientes');
    const cli = (D.clientes || []).find(x => x.id === S.cli);
    if (!cli) { G.toast('Escolha a cliente em Clientes e pontos (botão Extrato) e volte aqui para atribuir.'); return; }
    if (await alterar('mkt_cupom_atribuir', { p_coupon: b.dataset.atr, p_customer: cli.id, p_atribuir: true }, 'Atribuir cupom a ' + cli.nome, '', 'cupons')) carregar(true); });
  const tipo = $('mkCT'); if (tipo) tipo.onchange = () => { const p = tipo.value === 'percentual'; $('mkCVl').hidden = p; $('mkCPl').hidden = !p; $('mkCTl').hidden = !p; };
  const cf = $('mkCupF'); if (cf) cf.onsubmit = async ev => { ev.preventDefault();
    const fim = $('mkCF').value, ini = $('mkCI').value;
    const dados = { nome: $('mkCN').value, code: $('mkCC').value, tipo: $('mkCT').value, valor_centavos: reais($('mkCV').value), percentual: $('mkCP').value ? Number($('mkCP').value) : null,
      teto_centavos: reais($('mkCTe').value), minimo_centavos: reais($('mkCM').value) || 0, publico: $('mkCPu').value, limite_cliente: Number($('mkCL').value) || 1,
      limite_global: $('mkCG').value ? Number($('mkCG').value) : null, inicio: ini ? ini + 'T00:00:00-03:00' : null, fim: fim ? fim + 'T23:59:59-03:00' : null };
    if (await alterar('mkt_cupom_salvar', { p_dados: dados }, 'Criar o cupom ' + String(dados.code).toUpperCase(), 'Ele nasce em rascunho.', 'cupons')) carregar(true); };
  c.querySelectorAll('[data-anv]').forEach(b => b.onclick = async () => {
    const ok = b.dataset.anv === '1';
    if (await alterar('mkt_aniversario_decidir', { p_change: Number(b.dataset.id), p_aprovar: ok }, ok ? 'Aprovar a nova data' : 'Recusar a correção', ok ? 'A antecedência de 30 dias volta a contar a partir de hoje.' : '', 'aniversario')) carregar(true); });
  c.querySelectorAll('form[data-cfg]').forEach(fm => fm.onsubmit = async ev => { ev.preventDefault();
    const id = fm.dataset.cfg, params = {};
    for (const [k, , un] of PARAMS[id] || []) { const v = fm.elements[k].value; const n = un === 'R$' ? reais(v) : (v.trim() === '' ? null : Number(v)); if (n == null || !Number.isInteger(n)) { G.toast('Confira o campo: ' + k.replace(/_/g, ' ') + '.'); fm.elements[k].focus(); return; } params[k] = n; }
    const st = fm.elements.status.value;
    if (await alterar('mkt_campanha_salvar', { p_id: id, p_status: st, p_params: params }, 'Salvar ' + (NOMES[id] || id), st === 'ativo' ? 'A campanha fica ativa, mas só vale para clientes com a chave ligada no Controle do Delivery.' : '', 'visao')) carregar(true); });
  const am = $('mkAmF'); if (am) am.onsubmit = async ev => { ev.preventDefault();
    const el = am.elements, niveis = [];
    for (let i = 0; i < 5; i++) { const q = el['amigos' + i].value.trim(), p = el['produto' + i].value; if (!q && !p) continue; if (!q || !p || !/^\d+$/.test(q)) { G.toast('Confira a recompensa ' + (i + 1) + ': informe os amigos e a pipoca.'); return; } niveis.push({ amigos: Number(q), produto_id: p }); }
    const dados = { status: el.status.value, niveis, percentual: Number(el.percentual.value), teto_centavos: reais(el.teto.value), minimo_centavos: reais(el.minimo.value), regulamento: el.regulamento.value };
    if (await alterar('mkt_amigos_salvar', { p_dados: dados }, 'Salvar o Clube de Amigos', dados.status === 'ativo' ? 'O programa fica ativo, mas só vale para clientes com a chave ligada no Controle do Delivery.' : '', 'amigos')) carregar(true); };
  c.querySelectorAll('[data-rec]').forEach(b => b.onclick = async () => {
    const on = b.dataset.on === '1';
    if (await alterar('mkt_recompensa_ativar', { p_id: b.dataset.rec, p_ativo: on }, on ? 'Tornar o kit disponível para resgate' : 'Tornar o kit indisponível', '', 'visao')) carregar(true); });
}

const abas = $('mkAbas');
abas.addEventListener('click', ev => { const b = ev.target.closest('[data-mk]'); if (!b) return; S.aba = b.dataset.mk; desenhar(); carregar(true); });
abas.addEventListener('keydown', ev => {
  if (!['ArrowRight', 'ArrowLeft'].includes(ev.key)) return;
  const bs = [...abas.querySelectorAll('[data-mk]')], i = bs.findIndex(b => b.dataset.mk === S.aba);
  const n = bs[(i + (ev.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length]; n.click(); n.focus();
});
// Se a conta da proprietária entrou ou saiu desde a última leitura, lê de novo
window.tonicoMarketing = Object.freeze({ render: () => { const d = !!G.dona(); const mudou = d !== S.dona; S.dona = d; desenhar(); carregar(mudou); } });
if (G.atual() === 'marketing') window.tonicoMarketing.render();
})();
