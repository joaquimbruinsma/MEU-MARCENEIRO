let Q = [], E = [], A = [], M = {}, CL = [], AR = [], CO = [];
const aberto = new Set();
const slug = new URLSearchParams(location.search).get('quadro') || 'projeto';
const $ = s => document.querySelector(s);
const quadro = () => Q.find(x => x.slug === slug) || Q[0];
const SETORES = ['Projeto', 'Corte', 'Laminação', 'Acabamento', 'Usinagem', 'Pré-montagem', 'Logística', 'Montagem'];

const dataBR = d => d ? new Date(d + 'T12:00').toLocaleDateString('pt-BR') : '—';
const ultimaEtapa = () => { const q = Q[Q.length - 1]; return E.filter(e => e.quadro_id === q?.id).sort((x, y) => y.ordem - x.ordem)[0]; };
const atrasado = a => a.data_entrega && a.data_entrega < new Date().toLocaleDateString('sv-SE') && a.etapa_id !== ultimaEtapa()?.id;

function tempo(d) {
  const m = Math.floor((Date.now() - new Date(d)) / 6e4);
  if (m < 60) return m + ' min';
  const h = Math.floor(m / 60);
  return h < 24 ? h + ' h' : Math.floor(h / 24) + ' d ' + (h % 24) + ' h';
}
const opts = (lista, sel, vazio) => `<option value="">${vazio}</option>` +
  lista.map(x => `<option value="${x.id}"${x.id === sel ? ' selected' : ''}>${esc(x.nome)}</option>`).join('');
// responsável automático: primeiro colaborador do setor da lista
const respDaLista = id => { const s = E.find(e => e.id === id)?.setor; return s ? CO.find(c => c.setor === s)?.id : undefined; };

async function carregar() {
  const r = await Promise.all([
    db.from('quadros').select('*').order('ordem'),
    db.from('etapas').select('*').eq('arquivada', false).order('ordem'),
    db.from('ambientes').select('id,nome,qtd_pecas,data_entrega,observacoes,etapa_id,cliente_id,arquiteto_id,responsavel_id,clientes(nome),arquitetos(nome),colaboradores(nome)')
      .order('posicao', { nullsFirst: true }).order('criado_em'),
    db.from('movimentacoes').select('ambiente_id,entrou_em').is('saiu_em', null),
    db.from('clientes').select('id,nome').order('nome'),
    db.from('arquitetos').select('id,nome').order('nome'),
    db.from('colaboradores').select('id,nome,setor').order('nome')
  ]);
  const falha = r.find(x => x.error);
  if (falha) return alert(falha.error.message);
  [Q, E, A] = [r[0].data, r[1].data, r[2].data]; [CL, AR, CO] = [r[4].data, r[5].data, r[6].data]; M = {};
  r[3].data.forEach(x => M[x.ambiente_id] = x.entrou_em);
  desenhar();
}

function card(a) {
  const ini = M[a.id], lento = ini && Date.now() - new Date(ini) > 72 * 36e5, ab = aberto.has(a.id);
  return `<article class="card ${lento ? 'lento' : ''} ${atrasado(a) ? 'atrasado' : ''}" draggable="true" data-id="${a.id}">
    <div class="resumo"><span><b>${esc(a.clientes?.nome || 'Sem cliente')}</b> | ${esc(a.nome)}</span>
      <button class="mini" data-mais="${a.id}" aria-label="${ab ? 'Recolher' : 'Expandir'}">${ab ? '−' : '+'}</button></div>
    ${ab ? `<dl class="det"><dt>Responsável</dt><dd>${esc(a.colaboradores?.nome || '—')}</dd>
      <dt>Arquiteto</dt><dd>${esc(a.arquitetos?.nome || '—')}</dd>
      <dt>Peças</dt><dd>${a.qtd_pecas ?? '—'}</dd>
      <dt>Entrega</dt><dd>${dataBR(a.data_entrega)}</dd>
      <dt>Observações</dt><dd>${esc(a.observacoes || '—')}</dd>
      <dt>Nesta lista</dt><dd>${ini ? tempo(ini) : '-'}</dd></dl>` : ''}</article>`;
}

function coluna(e) {
  const cs = A.filter(a => a.etapa_id === e.id);
  return `<section class="col" data-etapa="${e.id}">
    <div class="cab">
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
  $('#colunas').innerHTML = E.filter(e => e.quadro_id === q.id).map(coluna).join('') +
    '<div class="col nova"><button class="add" id="addLista">+ Adicionar outra lista</button></div>';
  ligar();
}

async function gravar(promessa) { const { error } = await promessa; if (error) alert(error.message); carregar(); }

function ligar() {
  document.querySelectorAll('.card').forEach(c => {
    c.addEventListener('dragstart', ev => ev.dataTransfer.setData('text', c.dataset.id));
    c.addEventListener('click', () => abrir(c.dataset.id));
  });
  document.querySelectorAll('[data-mais]').forEach(b => b.addEventListener('click', ev => {
    ev.stopPropagation();
    const id = b.dataset.mais; aberto.has(id) ? aberto.delete(id) : aberto.add(id); desenhar();
  }));
  document.querySelectorAll('.col[data-etapa]').forEach(c => {
    c.addEventListener('dragover', ev => { ev.preventDefault(); c.classList.add('alvo'); });
    c.addEventListener('dragleave', () => c.classList.remove('alvo'));
    c.addEventListener('drop', ev => { ev.preventDefault(); mover(ev.dataTransfer.getData('text'), c.dataset.etapa); });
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

function mover(id, etapa) {
  const a = A.find(x => x.id === id);
  if (!a || a.etapa_id === etapa) return desenhar();
  const r = respDaLista(etapa);
  gravar(db.from('ambientes').update({ etapa_id: etapa, posicao: Date.now(), ...(r && { responsavel_id: r }) }).eq('id', id));
}

const dur = (a, b) => {
  const m = Math.max(0, Math.floor((new Date(b || Date.now()) - new Date(a)) / 6e4));
  if (m < 60) return m + ' min';
  const h = Math.floor(m / 60);
  return h < 24 ? h + ' h' : Math.floor(h / 24) + ' d ' + (h % 24) + ' h';
};
const fmt = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

async function historico(id) {
  const el = $('#historico'); el.innerHTML = '';
  if (!id) return;
  const { data } = await db.from('movimentacoes').select('etapa_id,entrou_em,saiu_em').eq('ambiente_id', id).order('entrou_em');
  if (!data?.length || $('#dlg').dataset.id !== id) return;
  const nome = x => { const e = E.find(y => y.id === x); return e ? `${esc(Q.find(q => q.id === e.quadro_id)?.nome)} · ${esc(e.nome)}` : '(lista removida)'; };
  el.innerHTML = `<h3 style="font-size:.95rem;margin:0 0 6px">Histórico</h3><ul class="hist">${data.map(m =>
    `<li><span>${nome(m.etapa_id)}</span><b>${dur(m.entrou_em, m.saiu_em)}</b><small>${fmt(m.entrou_em)} → ${m.saiu_em ? fmt(m.saiu_em) : 'agora'}</small></li>`).join('')}</ul>
    <p style="font-size:.82rem;margin:0 0 14px">Total desde o início: <b>${dur(data[0].entrou_em)}</b></p>`;
}

function abrir(id, listaInicial) {
  const a = id ? A.find(x => x.id === id) : { etapa_id: listaInicial, responsavel_id: respDaLista(listaInicial) }, f = $('#formCartao');
  $('#tituloDlg').textContent = id ? 'Cartão' : 'Novo cartão';
  $('#excluir').hidden = !id;
  f.nome.value = a.nome || ''; f.pecas.value = a.qtd_pecas ?? ''; f.entrega.value = a.data_entrega || ''; f.obs.value = a.observacoes || '';
  $('#selCliente').innerHTML = opts(CL, a.cliente_id, '— escolha o cliente —');
  $('#selCliente').required = !id && CL.length > 0;
  $('#selArq').innerHTML = opts(AR, a.arquiteto_id, '— sem arquiteto —');
  $('#selResp').innerHTML = opts(CO, a.responsavel_id, '— sem responsável —');
  $('#lista').innerHTML = Q.map(q => `<optgroup label="${esc(q.nome)}">${E.filter(e => e.quadro_id === q.id)
    .map(e => `<option value="${e.id}">${esc(e.nome)}</option>`).join('')}</optgroup>`).join('');
  f.lista.value = a.etapa_id;
  $('#dlg').dataset.id = id || ''; $('#dlg').showModal(); historico(id);
}

// ao trocar a lista no formulário, o responsável acompanha o setor dela
$('#lista').addEventListener('change', () => {
  const r = respDaLista($('#lista').value);
  if (r) $('#selResp').value = r;
});

$('#formCartao').addEventListener('submit', async ev => {
  ev.preventDefault();
  const f = new FormData(ev.target), id = $('#dlg').dataset.id, a = id ? A.find(x => x.id === id) : null;
  const campos = {
    nome: f.get('nome').trim(), qtd_pecas: f.get('pecas') ? parseInt(f.get('pecas'), 10) : null, data_entrega: f.get('entrega') || null, observacoes: f.get('obs').trim() || null,
    cliente_id: f.get('cliente') || null, arquiteto_id: f.get('arquiteto') || null, responsavel_id: f.get('responsavel') || null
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

exigirLogin().then(s => s && carregar());
