// Menu lateral + barra superior. Cada página inclui este script (data-ativo / data-titulo) no fim do <body>.
(function () {
  const s = document.currentScript;
  if (new URLSearchParams(location.search).has('tv')) { document.body.classList.add('tv'); return; } // modo TV: sem menu
  const TOPO = [
    ['dashboard', 'Painel', 'dashboard.html'],
    ['kanban', 'Kanban', 'kanban.html'],
    ['pendencias', 'Pendências', 'pendencias.html'],
    ['calendario', 'Calendário', 'calendario.html'],
    ['estoque', 'Estoque de materiais', 'estoque.html'],
    ['relatorios', 'Relatórios', 'relatorios.html'],
    ['tv', 'Modo TV', 'tv.html']
  ];
  const FIM = [
    ['cadastros', 'Cadastros Gerais', 'cadastro.html'],
    ['config', 'Configurações', 'configuracoes.html']
  ];
  const ativo = s.dataset.ativo || new URLSearchParams(location.search).get('p');
  const item = [...TOPO, ...FIM].find(m => m[0] === ativo);
  window.TITULO = s.dataset.titulo || (item ? item[1] : '');
  const link = m => `<a href="${m[2]}" class="${m[0] === ativo ? 'on' : ''}">${m[1]}</a>`;

  const conteudo = [...document.body.children].filter(e => !['SCRIPT', 'DIALOG'].includes(e.tagName));
  const app = document.createElement('div');
  app.className = 'app';
  app.innerHTML = `
    <aside class="menu">
      <div class="marca"><img id="logoImg" src="img/logo-escuro.jpg" alt="Meu Marceneiro"></div>
      ${TOPO.map(link).join('')}<div class="vao"></div>${FIM.map(link).join('')}
    </aside>
    <div class="conteudo">
      <div class="topo-app"><h1>${window.TITULO}</h1>
        <div class="usr"><span class="av" id="av"></span><span id="usuario"></span><button onclick="sair()">Sair</button></div>
      </div>
      <div class="pagina" id="pagina"></div>
    </div>`;
  conteudo.forEach(e => app.querySelector('#pagina').appendChild(e));
  document.body.prepend(app);

  window.aoEntrar = async perfil => {
    const nome = perfil?.nome || '';
    document.getElementById('usuario').textContent = nome;
    document.getElementById('av').textContent = nome.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
    const { data } = await db.from('empresas').select('nome,logo_escuro').limit(1);
    const e = data?.[0];
    if (e?.logo_escuro) { const i = document.getElementById('logoImg'); i.src = e.logo_escuro; i.alt = e.nome; }
  };
})();
