// Operación (decisión 45): lo vivo se lee de GitHub al abrir la página. Solo lectura, sin datos personales.
(() => {
  const raiz = document.querySelector('.operacion');
  if (!raiz) return;
  const repo = raiz.dataset.repo;
  const raw = (f) => `https://raw.githubusercontent.com/${repo}/datos-vigilancia/${f}`;
  const api = (f) => `https://api.github.com/repos/${repo}/${f}`;
  const $ = (s) => raiz.querySelector(s);
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // Hora de Argentina (UTC−3, sin horario de verano).
  const horaAR = (iso) => {
    if (!iso) return '—';
    const d = new Date(Date.parse(iso) - 3 * 36e5);
    return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  };
  const hace = (iso) => {
    const m = Math.round((Date.now() - Date.parse(iso)) / 6e4);
    return m < 60 ? `hace ${m} min` : m < 2880 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`;
  };
  const json = (url) => fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))));
  const texto = (url) => fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : ''));
  const acciones = [];
  const kpi = (id, valor, tono, pie = '') => {
    const k = raiz.querySelector(`[data-op-k="${id}"]`);
    if (!k) return;
    k.dataset.tono = tono;
    k.querySelector('.op-kpi-valor').textContent = valor;
    k.querySelector('.op-kpi-pie').textContent = pie;
  };
  const accion = () => {
    const p = $('[data-op-accion]');
    p.hidden = !acciones.length;
    p.textContent = acciones.join(' · ');
  };

  json(raw('vigilancia.json'))
    .then((v) => {
      const viejo = (Date.now() - Date.parse(v.ultimaPasada)) / 36e5 > 2;
      kpi('vigilante', hace(v.ultimaPasada), viejo ? 'rojo' : 'verde', `última pasada ${horaAR(v.ultimaPasada)}`);
      if (viejo) acciones.push('El vigilante no pasa desde hace más de 2 h: mira Actions.');
      const lista = Object.entries(v.fuentes || {});
      const malas = lista.filter(([, f]) => f.fallosSeguidos).length;
      const atrasadas = lista.filter(([, f]) => !f.fallosSeguidos && f.atrasada).length;
      kpi('fuentes', `${lista.length - malas - atrasadas}/${lista.length}`, malas ? 'rojo' : atrasadas ? 'ambar' : 'verde', [malas && `${malas} fallan`, atrasadas && `${atrasadas} atrasadas`].filter(Boolean).join(' · ') || 'todas bien');
      $('[data-op-fuentes-resumen]').textContent = malas + atrasadas ? `${malas + atrasadas} con problemas` : 'todas bien';
      // Decisión 47: solo se ven las que tienen problemas; las que van bien, plegadas en una línea.
      const fila = ([id, f]) => {
        const estado = f.fallosSeguidos ? ['cerrado', `falla ×${f.fallosSeguidos}`] : f.atrasada ? ['restricciones', 'atrasada'] : ['abierto', 'bien'];
        if (f.fallosSeguidos >= 3) acciones.push(`${f.nombre || id}: ${f.fallosSeguidos} fallos seguidos.`);
        return `<details class="op-fila${f.fallosSeguidos ? ' op-mal' : ''}"><summary><b>${esc(f.nombre || id)}</b><span class="op-chip op-${estado[0]}">${estado[1]}</span></summary><div class="op-fila-cuerpo"><p>Última lectura buena: ${esc(horaAR(f.ultimaLecturaBuena))}${f.ultimoError ? ` · ${esc(f.ultimoError)}` : ''}${f.url ? ` · <a href="${esc(f.url)}" rel="noopener">abrir la fuente</a>` : ''}</p></div></details>`;
      };
      const conProblema = lista.filter(([, f]) => f.fallosSeguidos || f.atrasada);
      const bien = lista.filter(([, f]) => !f.fallosSeguidos && !f.atrasada);
      $('[data-op-fuentes]').innerHTML = conProblema.map(fila).join('') + (bien.length ? `<details class="op-fila"><summary><b>${bien.length} van bien</b><span class="op-chip op-abierto">bien</span></summary><div class="op-filas">${bien.map(fila).join('')}</div></details>` : '');
      $('[data-op-leido]').textContent = `datos de las ${horaAR(new Date().toISOString())}`;
      accion();
    })
    .catch((e) => {
      kpi('vigilante', 'sin dato', 'gris', `no se pudo leer (${e.message})`);
      kpi('fuentes', 'sin dato', 'gris');
      $('[data-op-fuentes]').innerHTML = `<p>No se pudo leer vigilancia.json (${esc(e.message)}).</p>`;
    });

  json(api('actions/workflows/vigia.yml/runs?per_page=1'))
    .then((r) => {
      const c = r.workflow_runs?.[0];
      if (!c) throw new Error('sin ejecuciones');
      const ok = c.conclusion === 'success';
      kpi('vigia', ok ? 'en verde' : c.conclusion ? 'en rojo' : 'en marcha', ok ? 'verde' : c.conclusion ? 'rojo' : 'gris', horaAR(c.created_at));
      if (c.conclusion && !ok) { acciones.push('El Vigía está en rojo: es un fallo nuestro.'); accion(); }
    })
    .catch((e) => kpi('vigia', 'sin dato', 'gris', `no se pudo leer (${e.message})`));

  json(api('issues?state=open&per_page=30'))
    .then((l) => {
      const solo = l.filter((i) => !i.pull_request);
      kpi('issues', String(solo.length), solo.length ? 'ambar' : 'verde', solo[0] ? `#${solo[0].number} ${solo[0].title}`.slice(0, 60) : 'ninguno abierto');
    })
    .catch((e) => kpi('issues', 'sin dato', 'gris', `no se pudo leer (${e.message})`));

  // Registro: hoy y ayer (UTC, como los nombra el vigilante).
  const dia = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  Promise.all([texto(raw(`registro/${dia(0)}.jsonl`)), texto(raw(`registro/${dia(1)}.jsonl`))]).then(([a, b]) => {
    const filas = `${b}\n${a}`
      .split('\n')
      .filter(Boolean)
      .map((l) => { try { return JSON.parse(l); } catch { return null; } })
      .filter(Boolean)
      .reverse();
    const sel = $('[data-op-paso]');
    [...new Set(filas.map((f) => f.paso).filter(Boolean))].sort().forEach((p) => sel.insertAdjacentHTML('beforeend', `<option>${esc(p)}</option>`));
    const pintar = () => {
      const paso = sel.value;
      const err = $('[data-op-errores]').checked;
      const cam = $('[data-op-cambios]').checked;
      const ver = filas.filter((f) => (!paso || f.paso === paso) && (!err || f.error || f.http !== 'ok') && (!cam || f.cambio)).slice(0, 60);
      $('[data-op-registro] tbody').innerHTML =
        ver
          .map((f) => `<tr class="${f.error || f.http !== 'ok' ? 'op-mal' : ''}"><td>${esc(horaAR(f.consultado || f.ejecucion))}</td><td>${esc(f.paso || f.fuente)}</td><td>${esc(f.http)}</td><td>${esc(f.error || Object.entries(f.lectura || {}).map(([k, v]) => `${k}: ${v}`).join(' · '))}</td><td>${esc(f.calculado ?? '—')} → ${esc(f.publicado ?? '—')}${f.cambio ? ' ●' : ''}</td></tr>`)
          .join('') || '<tr><td colspan="5">Nada con ese filtro.</td></tr>';
    };
    raiz.querySelectorAll('[data-op-paso], [data-op-errores], [data-op-cambios]').forEach((x) => x.addEventListener('change', pintar));
    pintar();
  });

  // Parte de Chile (decisión 47): se lee aquí con el mismo lector que usa GitHub y se envía como aviso.
  const caja = $('[data-parte-texto]');
  const vista = $('[data-parte-vista]');
  const enviar = $('[data-parte-enviar]');
  const ESTADO = { operativo: ['abierto', 'Habilitado'], restricciones: ['restricciones', 'Sin paso para carga'], cerrado: ['cerrado', 'No habilitado'] };
  const leer = () => {
    const t = caja.value.trim();
    enviar.setAttribute('aria-disabled', 'true');
    enviar.href = '#parte-chile';
    if (!t) { vista.innerHTML = ''; return; }
    const r = globalThis.leerParteChile ? globalThis.leerParteChile(t) : { fecha: null, pasos: [], avisos: ['No se pudo cargar el lector.'] };
    const dmy = r.fecha ? r.fecha.split('-').reverse().join('/') : '';
    vista.innerHTML =
      (r.pasos.length
        ? `<p class="op-parte-fecha">Parte del <b>${esc(dmy || '¿?')}</b> · esto es lo que se cargará:</p><table class="op-tabla"><tbody>${r.pasos
            .map((p) => `<tr><td><b>${esc(p.nombre)}</b></td><td><span class="op-chip op-${ESTADO[p.valor][0]}">${ESTADO[p.valor][1]}</span></td><td class="num">${esc(p.horario || '—')}</td><td><small>${esc(p.ruta || '')}</small></td></tr>`)
            .join('')}</tbody></table>`
        : '') + (r.avisos.length ? `<ul class="op-parte-avisos">${r.avisos.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : '');
    if (!r.fecha || !r.pasos.length) return;
    const cuerpo = `Texto del parte, tal cual (no lo edites):\n\n\`\`\`\n${t}\n\`\`\`\n`;
    enviar.href = `https://github.com/${repo}/issues/new?title=${encodeURIComponent(`Parte de Chile ${dmy}`)}&body=${encodeURIComponent(cuerpo)}`;
    enviar.setAttribute('aria-disabled', 'false');
  };
  caja.addEventListener('input', leer);
  enviar.addEventListener('click', (e) => { if (enviar.getAttribute('aria-disabled') === 'true') e.preventDefault(); else enviar.target = '_blank'; });
  leer();
})();
