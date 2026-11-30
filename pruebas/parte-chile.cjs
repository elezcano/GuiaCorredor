// Prueba sin navegador. Se ejecuta con: npm run pruebas (ver pruebas/LEEME.md).
// Decisión 47: el parte de Chile que se pega en /operacion/ se lee y se carga igual que a mano.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const f = [];
const ok = (c, m) => c || f.push(m);
const raiz = path.join(__dirname, '..');
const parte = (n) => fs.readFileSync(path.join(__dirname, 'datos/partes', n), 'utf8');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'parte-'));
for (const a of ['pasos.json', 'site.json']) fs.copyFileSync(path.join(__dirname, 'datos', a), path.join(dir, a));
const cargar = (texto, hoy) => {
  const r = spawnSync('node', [path.join(raiz, 'scripts/cargar-parte.mjs'), '--datos', dir, '--hoy', hoy], { env: { ...process.env, PARTE_TEXTO: texto, AVISO: '7' }, encoding: 'utf8' });
  return { ok: r.status === 0, salida: r.stdout + r.stderr, pasos: JSON.parse(fs.readFileSync(path.join(dir, 'pasos.json'), 'utf8')) };
};
const delPaso = (doc, id) => ((doc.pasos || doc).find((p) => p.id === id).partes || []).filter((x) => x.fuente === 'upf-chile-canal' && x.publicado === '2026-11-28');

// 1. El parte real del 28/11, dentro del bloque ``` como lo envía la página.
let r = cargar('Texto del parte:\n\n```\n' + parte('chile-2026-11-28.txt') + '\n```\n', '2026-11-29');
ok(r.ok, 'El parte del 28/11 debe cargarse: ' + r.salida);
const jama = delPaso(r.pasos, 'jama');
const sico = delPaso(r.pasos, 'sico');
ok(jama.length === 1 && jama[0].valor === 'operativo' && /08:00 a 20:00/.test(jama[0].texto) && jama[0].lado === 'CL', 'Jama: habilitado de 08:00 a 20:00 ' + JSON.stringify(jama));
ok(sico.length === 1 && sico[0].valor === 'restricciones' && sico[0].afecta === 'carga' && /09:00 a 18:00/.test(sico[0].texto), 'Sico: sin paso para carga de 09:00 a 18:00 ' + JSON.stringify(sico));
ok(!/Ollag|Hito Caj|San Pedro/i.test(JSON.stringify([jama, sico])), 'No mezcla otros complejos (Ollagüe, Hito Cajón, San Pedro)');
ok(/aviso #7/.test(jama[0]?.verificacion?.alcance || ''), 'La verificación dice de qué aviso viene');
ok(JSON.parse(fs.readFileSync(path.join(dir, 'site.json'), 'utf8')).canalesParte.CL.revisado >= '2026-11-28', 'El canal de Chile queda revisado el día del parte');
// 2. Reenviar el mismo parte lo sustituye, no lo duplica.
r = cargar(parte('chile-2026-11-28.txt'), '2026-11-29');
ok(delPaso(r.pasos, 'jama').length === 1 && delPaso(r.pasos, 'sico').length === 1, 'Reenviar el mismo parte no lo duplica');
// 3. Sin Jama ni Sico, o con fecha vieja: no carga nada.
const antes = fs.readFileSync(path.join(dir, 'pasos.json'), 'utf8');
r = cargar(parte('chile-sin-jama.txt'), '2026-12-01');
ok(!r.ok && /no trae Jama ni Sico/.test(r.salida) && fs.readFileSync(path.join(dir, 'pasos.json'), 'utf8') === antes, 'Un parte sin Jama ni Sico no inventa nada');
r = cargar(parte('chile-2026-11-28.txt'), '2026-12-20');
ok(!r.ok && /últimos 7 días/.test(r.salida), 'Un parte de hace más de 7 días no se carga');
// 4. «NO HABILITADO» con motivo.
r = cargar(parte('chile-cerrado.txt'), '2026-12-02');
const cerr = ((r.pasos.pasos || r.pasos).find((p) => p.id === 'jama').partes || []).find((x) => x.publicado === '2026-12-02');
ok(r.ok && cerr && cerr.valor === 'cerrado' && /nieve/.test(cerr.texto), 'Jama no habilitado, con su motivo: ' + JSON.stringify(cerr));
fs.rmSync(dir, { recursive: true, force: true });

if (f.length) {
  console.log(`✗ Parte de Chile (decisión 47): ${f.length} fallo(s)`);
  f.forEach((m) => console.log('  - ' + m));
  process.exit(1);
}
console.log('✓ Parte de Chile (decisión 47): lee Jama y Sico, no duplica, no inventa y respeta los 7 días');
