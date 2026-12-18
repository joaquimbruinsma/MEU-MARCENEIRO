// Menu lateral + barra superior. Cada página só inclui este script (com data-ativo e data-titulo) no fim do <body>.
(function () {
  const MENU = [
    ['dashboard', 'Painel', 'dashboard.html'],
    ['kanban', 'Kanban', 'kanban.html'],
    ['clientes', 'Clientes', 'cadastro.html?p=clientes'],
    ['arquitetos', 'Arquitetos', 'cadastro.html?p=arquitetos'],
    ['colaboradores', 'Colaboradores', 'cadastro.html?p=colaboradores'],
    ['estoque', 'Estoque de materiais', 'em-breve.html?p=estoque'],
    ['calendario', 'Calendário', 'em-breve.html?p=calendario'],
    ['relatorios', 'Relatórios', 'em-breve.html?p=relatorios'],
    ['config', 'Configurações', 'em-breve.html?p=config']
  ];
  const s = document.currentScript;
  const ativo = s.dataset.ativo || new URLSearchParams(location.search).get('p');
  const item = MENU.find(m => m[0] === ativo);
  window.TITULO = s.dataset.titulo || (item ? item[1] : '');

  const conteudo = [...document.body.children].filter(e => !['SCRIPT', 'DIALOG'].includes(e.tagName));
  const app = document.createElement('div');
  app.className = 'app';
  app.innerHTML = `
    <aside class="menu">
      <div class="marca"><span class="logo" id="logo">M</span><span id="empresa">Marcenaria</span></div>
      ${MENU.map(m => `<a href="${m[2]}" class="${m[0] === ativo ? 'on' : ''}">${m[1]}</a>`).join('')}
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
    const { data } = await db.from('empresas').select('nome').limit(1);
    if (data?.[0]) {
      document.getElementById('empresa').textContent = data[0].nome;
      document.getElementById('logo').textContent = data[0].nome[0];
    }
  };
})();
