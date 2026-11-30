// Lector del parte de la Unidad de Pasos Fronterizos de Chile (Región de Antofagasta), decisión 47.
// Un único lector para la página /operacion/ (navegador) y para la carga automática en GitHub
// (scripts/cargar-parte.mjs): los dos leen lo mismo. Solo saca Jama y Sico; no inventa nada:
// un paso sin «Estado» reconocible no se carga.
(() => {
  const PASOS = [
    ['jama', /\bJAMA\b/i, 'Jama'],
    ['sico', /\bSICO\b/i, 'Sico'],
  ];
  const dos = (n) => String(n).padStart(2, '0');
  // Quita emojis, banderas y el formato de WhatsApp (*negrita*, _cursiva_).
  const limpio = (s) =>
    String(s)
      .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}️‍⃣]/gu, '')
      .replace(/[*_~]/g, '')
      .replace(/[ \t]+/g, ' ')
      .trim();
  const hora = (h) => {
    const [a, b] = h.split(':');
    return `${dos(a)}:${b}`;
  };
  const frase = (s) => {
    const t = limpio(s).replace(/\s+,/g, ',').replace(/[.\s]+$/, '');
    return t ? t.charAt(0).toUpperCase() + t.slice(1) + '.' : '';
  };

  function leerParteChile(texto) {
    const t = String(texto || '').replace(/\r/g, '');
    const avisos = [];
    const f = t.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
    const fecha = f ? `${f[3]}-${dos(f[2])}-${dos(f[1])}` : null;
    if (!fecha) avisos.push('No encuentro la fecha del parte (dd/mm/aaaa al principio).');
    // Cada complejo empieza en una línea con «🔹» o con «Complejo Fronterizo».
    const bloques = t.split(/\n(?=[^\n]*(?:🔹|Complejo Fronterizo))/);
    const pasos = [];
    for (const [id, re, nombre] of PASOS) {
      const b = bloques.find((x) => re.test(x.split('\n')[0]));
      if (!b) continue;
      const lineas = b.split('\n').map(limpio).filter(Boolean);
      const cuerpo = lineas.join('\n');
      // Estado: «NO HABILITADO», «CERRADO» o «SUSPENDIDO» cierran; «HABILITADO» abre.
      const est = cuerpo.match(/Estado:?\s*\n?\s*(NO\s+HABILITADO|HABILITADO|CERRADO|SUSPENDIDO)/i);
      if (!est) {
        avisos.push(`${nombre}: no encuentro «Estado: HABILITADO / NO HABILITADO»; no se carga.`);
        continue;
      }
      const habilitado = /^HABILITADO$/i.test(est[1].replace(/\s+/g, ' '));
      const h = cuerpo.match(/(\d{1,2}:\d{2})\s*h?\s*(?:a|-|–)\s*(\d{1,2}:\d{2})/i);
      const flujo = (lineas.find((l) => /^Tipos? de flujos?:/i.test(l)) || '').replace(/^Tipos? de flujos?:\s*/i, '');
      const sinCarga = /sin carga/i.test(flujo) && !/todo tipo/i.test(flujo);
      const iRuta = lineas.findIndex((l) => /^Ruta:/i.test(l));
      const ruta = iRuta >= 0 ? lineas[iRuta].replace(/^Ruta:\s*/i, '') : '';
      // Lo que sigue a la ruta hasta «Clima» son avisos de la propia ruta (obras, vehículos…).
      const extra = [];
      if (iRuta >= 0)
        for (const l of lineas.slice(iRuta + 1)) {
          if (/^(Clima|Horario|Tipos? de|Estado|Oficina|ISOTERMA)/i.test(l)) break;
          extra.push(l);
        }
      const viento = cuerpo.match(/viento entre (\d+) y (\d+) ?km\/h/i);
      const motivo = (lineas.find((l) => /^Motivo:?/i.test(l)) || '').replace(/^Motivo:?\s*/i, '');
      let valor = 'operativo';
      let afecta;
      let inicio = 'Habilitado para todo tipo de vehículos.';
      if (!habilitado) {
        valor = 'cerrado';
        inicio = `No habilitado${motivo ? `: ${limpio(motivo).replace(/[.\s]+$/, '')}` : ''}.`;
      } else if (sinCarga) {
        valor = 'restricciones';
        afecta = 'carga';
        inicio = 'Habilitado solo para vehículos de pasajeros, particulares y camiones sin carga: no habilitado para camiones con carga.';
      } else if (flujo && !/todo tipo/i.test(flujo)) {
        inicio = `Habilitado. Tipo de flujo: ${limpio(flujo).replace(/[.\s]+$/, '')}.`;
      }
      const partes = [inicio];
      if (h) partes.push(`Horario de atención del complejo (Unidad de Pasos Fronterizos): ${hora(h[1])} a ${hora(h[2])} h.`);
      if (ruta) partes.push(`Ruta ${frase(ruta)}`);
      for (const x of extra) partes.push(frase(x));
      if (viento) partes.push(`Viento de ${viento[1]} a ${viento[2]} km/h.`);
      pasos.push({
        id,
        nombre,
        valor,
        ...(afecta ? { afecta } : {}),
        horario: h ? `${hora(h[1])}–${hora(h[2])}` : null,
        ruta: ruta ? limpio(ruta) : null,
        texto: partes.filter(Boolean).join(' '),
        original: cuerpo,
      });
    }
    if (!pasos.length && !avisos.some((a) => /no se carga/.test(a))) avisos.push('El texto no trae Jama ni Sico: no hay nada que cargar.');
    return { fecha, pasos, avisos };
  }

  globalThis.leerParteChile = leerParteChile;
})();
