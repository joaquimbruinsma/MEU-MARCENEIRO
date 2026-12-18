const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function exigirLogin() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) { location.href = 'index.html'; return null; }
  const { data: perfil } = await db.from('perfis').select('nome,papel').eq('id', session.user.id).single();
  window.PERFIL = perfil;
  if (window.aoEntrar) await window.aoEntrar(perfil, session);
  return session;
}

async function sair() { await db.auth.signOut(); location.href = 'index.html'; }

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
