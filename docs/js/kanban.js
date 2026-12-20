let Q = [], E = [], A = [], M = {}, CL = [], AR = [], CO = [], ETQ = [], CHK = [], TAGS = [], arrasto = null;
const aberto = new Set();
const slug = new URLSearchParams(location.search).get('quadro') || 'projeto';
const $ = s => document.querySelector(s);
const quadro = () => Q.find(x => x.slug === slug) || Q[0];
const TV = document.body.classList.contains('tv');
const dataBR = d => d ? new Date(d + 'T12:00').toLocaleDateString('pt-BR') : '—';
const fmt = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const ultimaEtapa = () => { const q = Q[Q.length - 1]; return E.filter(e => e.quadro_id === q?.id).sort((x, y) => y.ordem - x.ordem)[0]; };
const atrasado = a => a.data_entrega && a.data_entrega < new Date().toLocaleDateString('sv-SE') && a.etapa_id !== ultimaEtapa()?.id;
const opts = (lista, sel, vazio) => `<option value="">${vazio}</option>` +
  lista.map(x => `<option value="${x.id}"${x.id === sel ? ' selected' : ''}>${esc(x.nome)}</option>`).join('');
// responsável automático: primeiro colaborador do setor da lista
const respDaLista = id => { const s = E.find(e => e.id === id)?.setor; return s ? CO.find(c => c.setor === s)?.id : undefined; };

async function carregar() {
  const r = await Promise.all([
    db.from('quadros').select('*').order('ordem'),
    db.from('etapas').select('*').eq('arquivada', false).order('ordem'),
    db.from('ambientes').select('id,nome,qtd_pecas,data_entrega,observacoes,etapa_id,cliente_id,arquiteto_id,responsavel_id,etiquetas,checklist,pendencias,clientes(nome),arquitetos(nome),colaboradores(nome)')
      .order('posicao', { nullsFirst: true }).order('criado_em'),
    db.from('movimentacoes').select('ambiente_id,entrou_em').is('saiu_em', null),
    db.from('clientes').select('id,nome').order('nome'),
    db.from('arquitetos').select('id,nome').order('nome'),
    db.from('colaboradores').select('id,nome,setor').order('nome'),
    db.from('tags').select('id,nome,cor').order('nome')
  ]);
  const falha = r.slice(0, 7).find(x => x.error);
  if (falha) return alert(falha.error.message);
  [Q, E, A] = [r[0].data, r[1].data, r[2].data]; [CL, AR, CO] = [r[4].data, r[5].data, r[6].data]; TAGS = r[7].data || []; M = {};
  r[3].data.forEach(x => M[x.ambiente_id] = x.entrou_em);
  await carregarPausas();
  desenhar();
}

function card(a) {
  const ini = M[a.id], pausa = PAUSAS.find(p => p.ambiente_id === a.id && !p.fim);
  const liq = ini ? minLiq(a.id, ini, null, a.etapa_id) : 0, lento = ini && !pausa && liq > limiteLento(), ab = aberto.has(a.id);
  const et = a.etiquetas || [], chk = a.checklist || [], feitos = chk.filter(x => x.ok).length, pend = (a.pendencias || []).filter(x => !x.ok).length;
  return `<article class="card ${lento ? 'lento' : ''} ${atrasado(a) ? 'atrasado' : ''} ${pausa ? 'pausado' : ''}" draggable="true" data-id="${a.id}">
    ${et.length ? `<div class="barras">${et.map(e => `<i style="background:${esc(e.cor)}" title="${esc(e.nome)}"></i>`).join('')}</div>` : ''}
    <div class="resumo"><span><b>${esc(a.clientes?.nome || 'Sem cliente')}</b> | ${esc(a.nome)}</span>
      <button class="mini" data-mais="${a.id}" aria-label="${ab ? 'Recolher' : 'Expandir'}">${ab ? '−' : '+'}</button></div>
    ${chk.length || pausa || pend ? `<div style="margin-top:4px">${chk.length ? `<span class="badge">☑ ${feitos}/${chk.length}</span>` : ''}${pend ? `<a class="badge" style="color:#b3261e" href="pendencias.html?c=${a.cliente_id}" onclick="event.stopPropagation()">⚠ ${pend} falta(m)</a>` : ''}${pausa ? `<span class="badge">⏸ ${esc(pausa.motivo)}</span>` : ''}</div>` : ''}
    ${ab ? `<dl class="det"><dt>Responsável</dt><dd>${esc(a.colaboradores?.nome || '—')}</dd>
      <dt>Arquiteto</dt><dd>${esc(a.arquitetos?.nome || '—')}</dd>
      <dt>Peças</dt><dd>${a.qtd_pecas ?? '—'}</dd>
      <dt>Entrega</dt><dd>${dataBR(a.data_entrega)}</dd>
      <dt>Etiquetas</dt><dd>${esc(et.map(e => e.nome).join(', ') || '—')}</dd>
      <dt>Observações</dt><dd>${esc(a.observacoes || '—')}</dd>
      <dt>Nesta lista (útil)</dt><dd>${ini ? fmtMin(liq) : '-'}</dd></dl>` : ''}</article>`;
}

function coluna(e) {
  const cs = A.filter(a => a.etapa_id === e.id);
  return `<section class="col" data-etapa="${e.id}" style="${e.cor ? `border-top:4px solid ${esc(e.cor)}` : ''}">
    <div class="cab">
      <span class="alca" draggable="true" data-alca="${e.id}" title="Arrastar para mudar a ordem da lista">⠿</span>
      <input class="nome-lista" value="${esc(e.nome)}" data-renomear="${e.id}" aria-label="Nome da lista">
      <span>${cs.length}</span>
      <button class="mini" data-remover="${e.id}" title="Remover lista" aria-label="Remover lista">✕</button>
    </div>
    <div>${cs.map(card).join('')}</div>
    <button class="novo-btn" data-novo="${e.id}">+ Adicionar um cartão</button>
  </section>`;
}

function desenhar() {
  const q = quadro();
  if (!q) { $('#colunas').innerHTML = '<p>Nenhum quadro encontrado.</p>'; return; }
  $('#abas').innerHTML = Q.map(x => `<a href="kanban.html?quadro=${esc(x.slug)}" class="${x.id === q.id ? 'on' : ''}">${esc(x.nome)}</a>`).join('');
  $('#colunas').innerHTML = E.filter(e => e.quadro_id === q.id && !(TV && e.mostra_tv === false)).map(coluna).join('') +
    '<div class="col nova"><button class="add" id="addLista">+ Adicionar outra lista</button></div>';
  ligar();
}

async function gravar(promessa) { const { error } = await promessa; if (error) alert(error.message); carregar(); }
async function gravarVarios(ps) {
  const rs = await Promise.all(ps), f = rs.find(x => x.error);
  if (f) alert(f.error.message);
  carregar();
}

// ---- arrastar: cartões (entre listas e dentro da lista) e listas ----
const limpar = () => document.querySelectorAll('.antes').forEach(x => x.classList.remove('antes'));
function posicaoNa(col, ev, id) {
  const cs = [...col.querySelectorAll('.card')].filter(x => x.dataset.id !== id);
  const i = cs.findIndex(x => { const r = x.getBoundingClientRect(); return ev.clientY < r.top + r.height / 2; });
  return { cs, i: i < 0 ? cs.length : i };
}
function soltar(col, ev) {
  limpar(); const a = arrasto; arrasto = null; if (!a) return;
  if (a.tipo === 'lista') {
    if (col.dataset.etapa === a.id) return;
    const ids = E.filter(e => e.quadro_id === quadro().id).map(e => e.id).filter(id => id !== a.id), r = col.getBoundingClientRect();
    ids.splice(ids.indexOf(col.dataset.etapa) + (ev.clientX > r.left + r.width / 2 ? 1 : 0), 0, a.id);
    return gravarVarios(ids.map((id, n) => db.from('etapas').update({ ordem: n + 1 }).eq('id', id)));
  }
  const etapa = col.dataset.etapa, c = A.find(x => x.id === a.id); if (!c) return;
  const { cs, i } = posicaoNa(col, ev, a.id), ids = cs.map(x => x.dataset.id); ids.splice(i, 0, a.id);
  const mudou = c.etapa_id !== etapa, r = mudou ? respDaLista(etapa) : undefined;
  gravarVarios(ids.map((id, n) => db.from('ambientes').update({
    posicao: (n + 1) * 1000, ...(id === a.id && mudou ? { etapa_id: etapa, ...(r && { responsavel_id: r }) } : {})
  }).eq('id', id)));
}

function ligar() {
  document.querySelectorAll('.card').forEach(c => {
    c.addEventListener('dragstart', ev => { arrasto = { tipo: 'cartao', id: c.dataset.id }; ev.dataTransfer.setData('text', c.dataset.id); });
    c.addEventListener('dragend', () => { arrasto = null; limpar(); });
    c.addEventListener('click', () => abrir(c.dataset.id));
  });
  document.querySelectorAll('[data-alca]').forEach(h => {
    h.addEventListener('dragstart', ev => { arrasto = { tipo: 'lista', id: h.dataset.alca }; ev.dataTransfer.setData('text', 'lista'); });
    h.addEventListener('dragend', () => { arrasto = null; limpar(); });
  });
  document.querySelectorAll('[data-mais]').forEach(b => b.addEventListener('click', ev => {
    ev.stopPropagation();
    const id = b.dataset.mais; aberto.has(id) ? aberto.delete(id) : aberto.add(id); desenhar();
  }));
  document.querySelectorAll('.col[data-etapa]').forEach(c => {
    c.addEventListener('dragover', ev => {
      ev.preventDefault(); c.classList.add('alvo');
      if (arrasto?.tipo === 'cartao') { limpar(); const { cs, i } = posicaoNa(c, ev, arrasto.id); cs[i]?.classList.add('antes'); }
    });
    c.addEventListener('dragleave', () => { c.classList.remove('alvo'); limpar(); });
    c.addEventListener('drop', ev => { ev.preventDefault(); c.classList.remove('alvo'); soltar(c, ev); });
  });
  document.querySelectorAll('[data-renomear]').forEach(i => {
    i.addEventListener('keydown', ev => ev.key === 'Enter' && i.blur());
    i.addEventListener('change', () => i.value.trim() ? gravar(db.from('etapas').update({ nome: i.value.trim() }).eq('id', i.dataset.renomear)) : desenhar());
  });
  document.querySelectorAll('[data-remover]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.remover;
    if (A.some(a => a.etapa_id === id)) return alert('Mova ou exclua os cartões desta lista antes de removê-la.');
    if (confirm('Remover esta lista?')) gravar(db.from('etapas').update({ arquivada: true }).eq('id', id));
  }));
  document.querySelectorAll('[data-novo]').forEach(b => b.addEventListener('click', () => abrir(null, b.dataset.novo)));
  $('#addLista').addEventListener('click', () => {
    const nome = (prompt('Nome da nova lista:') || '').trim();
    if (!nome) return;
    const q = quadro(), ordem = Math.max(0, ...E.filter(e => e.quadro_id === q.id).map(e => e.ordem)) + 1;
    gravar(db.from('etapas').insert({ quadro_id: q.id, nome, ordem }));
  });
}

// ---- tela do cartão ----
function renderEtq() {
  $('#etqs').innerHTML = ETQ.map((e, i) => `<span class="et" style="background:${esc(e.cor)}">${esc(e.nome)}<button type="button" data-re="${i}" aria-label="Remover etiqueta">×</button></span>`).join('');
  document.querySelectorAll('[data-re]').forEach(b => b.onclick = () => { ETQ.splice(+b.dataset.re, 1); renderEtq(); });
}
function renderChk() {
  $('#chk').innerHTML = CHK.map((x, i) => `<div class="chk-item ${x.ok ? 'ok' : ''}"><input type="checkbox" data-ck="${i}" ${x.ok ? 'checked' : ''}><span>${esc(x.t)}</span><button type="button" class="mini" data-rc="${i}" aria-label="Remover item">✕</button></div>`).join('');
  document.querySelectorAll('[data-ck]').forEach(c => c.onchange = () => { CHK[+c.dataset.ck].ok = c.checked; renderChk(); });
  document.querySelectorAll('[data-rc]').forEach(b => b.onclick = () => { CHK.splice(+b.dataset.rc, 1); renderChk(); });
}
function renderPausa(id) {
  const p = PAUSAS.find(x => x.ambiente_id === id && !x.fim);
  $('#pausa').innerHTML = p
    ? `<p style="margin:0 0 8px">⏸ Pausado: <b>${esc(p.motivo)}</b> desde ${fmt(p.inicio)}. O tempo parado não é contado.</p><button type="button" class="btn sec" id="retomar">Retomar</button>`
    : `<div class="linha"><select id="motivo"><option>Aguardando cliente</option><option>Aguardando material</option><option>Aguardando arquiteto</option><option>Outro</option></select><button type="button" class="btn sec" id="pausar">Pausar</button></div>`;
  const depois = async () => { await carregarPausas(); renderPausa(id); desenhar(); };
  if (p) $('#retomar').onclick = async () => {
    const { error } = await db.from('pausas').update({ fim: new Date().toISOString() }).eq('ambiente_id', id).is('fim', null);
    error ? alert(error.message) : depois();
  };
  else $('#pausar').onclick = async () => {
    const { error } = await db.from('pausas').insert({ ambiente_id: id, motivo: $('#motivo').value });
    error ? alert(error.message) : depois();
  };
}
async function renderComs(id) {
  const { data } = await db.from('comentarios').select('texto,autor_nome,criado_em').eq('ambiente_id', id).order('criado_em', { ascending: false });
  $('#coms').innerHTML = (data || []).map(c => `<div class="com"><small>${esc(c.autor_nome || '—')} · ${fmt(c.criado_em)}</small>${esc(c.texto)}</div>`).join('') || '<small>Nenhum comentário ainda.</small>';
}
async function historico(id) {
  const el = $('#historico'); el.innerHTML = '';
  if (!id) return;
  const { data } = await db.from('movimentacoes').select('etapa_id,entrou_em,saiu_em').eq('ambiente_id', id).order('entrou_em');
  if (!data?.length || $('#dlg').dataset.id !== id) return;
  const nome = x => { const e = E.find(y => y.id === x); return e ? `${esc(Q.find(q => q.id === e.quadro_id)?.nome)} · ${esc(e.nome)}` : '(lista removida)'; };
  el.innerHTML = `<h3 style="font-size:.95rem;margin:0 0 6px">Histórico (horas úteis, sem pausas)</h3><ul class="hist">${data.map(m =>
    `<li><span>${nome(m.etapa_id)}</span><b>${fmtMin(minLiq(id, m.entrou_em, m.saiu_em, m.etapa_id))}</b><small>${fmt(m.entrou_em)} → ${m.saiu_em ? fmt(m.saiu_em) : 'agora'}</small></li>`).join('')}</ul>
    <p style="font-size:.82rem;margin:0 0 14px">Total desde o início: <b>${fmtMin(data.reduce((x, m) => x + minLiq(id, m.entrou_em, m.saiu_em, m.etapa_id), 0))}</b></p>`;
}

function abrir(id, listaInicial) {
  const a = id ? A.find(x => x.id === id) : { etapa_id: listaInicial, responsavel_id: respDaLista(listaInicial) }, f = $('#formCartao');
  $('#tituloDlg').textContent = id ? 'Cartão' : 'Novo cartão';
  $('#excluir').hidden = !id;
  $('#blocoPausa').hidden = $('#blocoCom').hidden = !id;
  f.nome.value = a.nome || ''; f.pecas.value = a.qtd_pecas ?? ''; f.entrega.value = a.data_entrega || ''; f.obs.value = a.observacoes || '';
  $('#selCliente').innerHTML = opts(CL, a.cliente_id, '— escolha o cliente —');
  $('#selCliente').required = !id && CL.length > 0;
  $('#selArq').innerHTML = opts(AR, a.arquiteto_id, '— sem arquiteto —');
  $('#selResp').innerHTML = opts(CO, a.responsavel_id, '— sem responsável —');
  $('#lista').innerHTML = Q.map(q => `<optgroup label="${esc(q.nome)}">${E.filter(e => e.quadro_id === q.id)
    .map(e => `<option value="${e.id}">${esc(e.nome)}</option>`).join('')}</optgroup>`).join('');
  f.lista.value = a.etapa_id;
  ETQ = [...(a.etiquetas || [])]; CHK = (a.checklist || []).map(x => ({ ...x })); renderEtq(); renderChk();
  $('#etqSel').innerHTML = TAGS.length ? TAGS.map(t => `<option value="${t.id}">${esc(t.nome)}</option>`).join('') : '<option value="">Nenhuma tag cadastrada</option>';
  $('#dlg').dataset.id = id || ''; $('#dlg').showModal();
  if (id) { renderPausa(id); renderComs(id); }
  historico(id);
}

// ao trocar a lista no formulário, o responsável acompanha o setor dela
$('#lista').addEventListener('change', () => { const r = respDaLista($('#lista').value); if (r) $('#selResp').value = r; });

const enterVira = (campo, botao) => $(campo).addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); $(botao).click(); } });
enterVira('#chkTxt', '#chkAdd'); enterVira('#comTxt', '#comAdd');
$('#etqAdd').onclick = () => { const t = TAGS.find(x => x.id === $('#etqSel').value); if (t && !ETQ.some(e => e.nome === t.nome)) { ETQ.push({ nome: t.nome, cor: t.cor }); renderEtq(); } };
$('#chkAdd').onclick = () => { const t = $('#chkTxt').value.trim(); if (t) { CHK.push({ t, ok: false }); $('#chkTxt').value = ''; renderChk(); } };
$('#comAdd').onclick = async () => {
  const texto = $('#comTxt').value.trim(), id = $('#dlg').dataset.id; if (!texto || !id) return;
  const { error } = await db.from('comentarios').insert({ ambiente_id: id, texto, autor_nome: window.PERFIL?.nome || null });
  if (error) return alert(error.message);
  $('#comTxt').value = ''; renderComs(id);
};

$('#formCartao').addEventListener('submit', async ev => {
  ev.preventDefault();
  const f = new FormData(ev.target), id = $('#dlg').dataset.id, a = id ? A.find(x => x.id === id) : null;
  const campos = {
    nome: f.get('nome').trim(), qtd_pecas: f.get('pecas') ? parseInt(f.get('pecas'), 10) : null, data_entrega: f.get('entrega') || null,
    observacoes: f.get('obs').trim() || null, cliente_id: f.get('cliente') || null, arquiteto_id: f.get('arquiteto') || null,
    responsavel_id: f.get('responsavel') || null, etiquetas: ETQ, checklist: CHK
  };
  if (!a || f.get('lista') !== a.etapa_id) { campos.etapa_id = f.get('lista'); campos.posicao = Date.now(); }
  const { error } = a ? await db.from('ambientes').update(campos).eq('id', id) : await db.from('ambientes').insert(campos);
  if (error) return alert(error.message);
  $('#dlg').close(); carregar();
});

$('#excluir').addEventListener('click', async () => {
  if (!confirm('Excluir este cartão e o histórico de tempos dele?')) return;
  const { error } = await db.from('ambientes').delete().eq('id', $('#dlg').dataset.id);
  if (error) return alert(error.message);
  $('#dlg').close(); carregar();
});

exigirLogin().then(async s => { if (s) { await carregarJornada(); carregar(); } });
