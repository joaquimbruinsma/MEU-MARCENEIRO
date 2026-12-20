// Tempo contado só dentro da jornada de trabalho (manhã e tarde), descontando as pausas do cartão.
const PADRAO = [0, 1, 2, 3, 4, 5, 6].map(d => ({
  dia: d, trabalha: d >= 1 && d <= 5,
  manha_inicio: '08:00', manha_fim: '12:00', tarde_inicio: '13:00', tarde_fim: '18:00'
}));
let JORNADA = PADRAO, PAUSAS = [], SEM_TEMPO = new Set();

async function carregarJornada() {
  const { data } = await db.from('jornada').select('dia,trabalha,manha_inicio,manha_fim,tarde_inicio,tarde_fim');
  JORNADA = PADRAO.map(p => data?.find(x => x.dia === p.dia) || p);
  const { data: sem } = await db.from('etapas').select('id').eq('conta_tempo', false);
  SEM_TEMPO = new Set((sem || []).map(x => x.id));
}
async function carregarPausas() {
  const { data } = await db.from('pausas').select('ambiente_id,motivo,inicio,fim');
  PAUSAS = data || [];
}
const hm = s => { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
const periodos = j => [[j.manha_inicio, j.manha_fim], [j.tarde_inicio, j.tarde_fim]]
  .filter(([a, b]) => a && b && hm(b) > hm(a)).map(([a, b]) => [hm(a), hm(b)]);

// minutos de trabalho entre duas datas (b vazio = agora)
function minUteis(a, b) {
  const ini = new Date(a), fim = b ? new Date(b) : new Date(); let total = 0;
  if (fim <= ini) return 0;
  for (let d = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate()); d <= fim; d.setDate(d.getDate() + 1)) {
    const j = JORNADA[d.getDay()]; if (!j.trabalha) continue;
    for (const [de, ate] of periodos(j)) {
      const abre = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, de);
      const fecha = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, ate);
      const x = Math.max(ini, abre), y = Math.min(fim, fecha);
      if (y > x) total += (y - x) / 6e4;
    }
  }
  return Math.round(total);
}
// o mesmo, menos o tempo em que o cartão esteve pausado
function minLiq(amb, a, b, etapa) {
  if (etapa && SEM_TEMPO.has(etapa)) return 0;          // coluna marcada como "não conta tempo"
  const fim = b ? new Date(b) : new Date(); let t = minUteis(a, fim);
  PAUSAS.filter(p => p.ambiente_id === amb).forEach(p => {
    const x = Math.max(new Date(a), new Date(p.inicio)), y = Math.min(fim, p.fim ? new Date(p.fim) : new Date());
    if (y > x) t -= minUteis(x, y);
  });
  return Math.max(0, t);
}
const fmtMin = m => m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
const durUtil = (a, b) => fmtMin(minUteis(a, b));
const mediaDiaMin = () => {
  const t = JORNADA.filter(j => j.trabalha).map(j => periodos(j).reduce((s, [a, b]) => s + b - a, 0)).filter(x => x > 0);
  return t.length ? t.reduce((x, y) => x + y, 0) / t.length : 480;
};
const limiteLento = () => 3 * mediaDiaMin();           // "parado" = mais de 3 dias de trabalho
const tempo = d => durUtil(d), dur = (a, b) => durUtil(a, b);
