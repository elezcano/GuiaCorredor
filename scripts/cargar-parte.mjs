// Carga el parte de Chile (Unidad de Pasos Fronterizos) que Ernesto envía desde /operacion/ (decisión 47).
// Lo usa .github/workflows/parte-chile.yml: lee el texto del aviso de GitHub, lo pasa por el mismo lector
// que la página (src/assets/parte-chile.js) y añade el parte de Jama y Sico a data/pasos.json, igual que
// se cargaban a mano: solo en `partes`, sin tocar horarios, estado ni reglas (decisión 46).
// Uso: PARTE_TEXTO="…" AVISO=123 node scripts/cargar-parte.mjs [--datos data] [--hoy AAAA-MM-DD] [--resumen archivo]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';

await import('../src/assets/parte-chile.js');

const arg = (n, def) => {
  const i = process.argv.indexOf(n);
  return i > 0 ? process.argv[i + 1] : def;
};
const DATOS = path.resolve(ROOT, arg('--datos', 'data'));
const HOY = arg('--hoy', new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10)); // hora de Chile/Argentina
const RESUMEN = arg('--resumen', process.env.PARTE_RESUMEN || '');
const aviso = process.env.AVISO || '';
const FUENTE = 'upf-chile-canal';
const EMISOR = 'Unidad de Pasos Fronterizos de Chile (Región de Antofagasta)';

// El aviso trae el texto dentro de un bloque ``` (así lo envía la página); si no, se usa entero.
const cuerpo = process.env.PARTE_TEXTO || '';
const texto = (cuerpo.match(/```[a-z]*\n([\s\S]*?)```/) || [, cuerpo])[1];

const salida = [];
const terminar = (ok) => {
  const t = salida.join('\n');
  console.log(t);
  if (RESUMEN) fs.writeFileSync(RESUMEN, t);
  process.exit(ok ? 0 : 1);
};

const r = globalThis.leerParteChile(texto);
const dmy = (f) => f.split('-').reverse().join('/');
if (!r.fecha || !r.pasos.length) {
  salida.push('**No se ha cargado nada.**', '', ...r.avisos.map((a) => `- ${a}`), '', 'Revisa que hayas pegado el parte entero y vuelve a enviarlo desde /operacion/.');
  terminar(false);
}
const dias = (Date.parse(HOY) - Date.parse(r.fecha)) / 864e5;
if (dias < -1 || dias > 7) {
  salida.push(`**No se ha cargado nada.** El parte es del ${dmy(r.fecha)} y hoy es ${dmy(HOY)}: solo se cargan partes de los últimos 7 días.`);
  terminar(false);
}

const archivoPasos = path.join(DATOS, 'pasos.json');
const doc = JSON.parse(fs.readFileSync(archivoPasos, 'utf8'));
const lista = doc.pasos || doc;
const cargados = [];
for (const p of r.pasos) {
  const paso = lista.find((x) => x.id === p.id);
  if (!paso) {
    salida.push(`- ${p.nombre}: no está en pasos.json; no se carga.`);
    continue;
  }
  const resumenOriginal = p.original.replace(/\n+/g, ' · ');
  const nuevo = {
    lado: 'CL',
    emisor: EMISOR,
    fuente: FUENTE,
    publicado: r.fecha,
    actualizado: HOY,
    evidencia: 'oficial',
    validacion: 'verificado',
    valor: p.valor,
    ...(p.afecta ? { afecta: p.afecta } : {}),
    texto: p.texto,
    verificacion: {
      verificadoPor: 'responsable-editorial',
      rol: 'responsable-editorial',
      fecha: HOY,
      alcance: `Cargado el ${dmy(HOY)}${aviso ? ` desde el aviso #${aviso} de GitHub` : ''}, que el responsable editorial abrió desde /operacion/ con el texto del parte oficial de la Unidad de Pasos Fronterizos de Chile (Región de Antofagasta, canal de WhatsApp) del ${dmy(r.fecha)}, sin hora de publicación: ${resumenOriginal}`,
    },
  };
  paso.partes = paso.partes || [];
  // El mismo parte (mismo día y fuente) se sustituye: reenviarlo corrige, no duplica.
  const i = paso.partes.findIndex((x) => x.lado === 'CL' && x.fuente === FUENTE && x.publicado === r.fecha);
  if (i >= 0) paso.partes[i] = nuevo;
  else paso.partes.push(nuevo);
  cargados.push(`- **${p.nombre}:** ${p.texto}${i >= 0 ? ' _(sustituye al que ya había de ese día)_' : ''}`);
}
if (!cargados.length) terminar(false);
fs.writeFileSync(archivoPasos, JSON.stringify(doc, null, 2) + '\n');

// Revisar el canal también cuenta para «Sin avisos desde…» (decisión 31).
const archivoSite = path.join(DATOS, 'site.json');
const site = JSON.parse(fs.readFileSync(archivoSite, 'utf8'));
const cl = site.canalesParte?.CL;
if (cl && (!cl.revisado || cl.revisado < r.fecha)) {
  cl.revisado = r.fecha;
  fs.writeFileSync(archivoSite, JSON.stringify(site, null, 2) + '\n');
}

salida.unshift(`**Parte de Chile del ${dmy(r.fecha)} cargado.**`, '', ...cargados);
if (r.avisos.length) salida.push('', ...r.avisos.map((a) => `- ⚠️ ${a}`));
terminar(true);
