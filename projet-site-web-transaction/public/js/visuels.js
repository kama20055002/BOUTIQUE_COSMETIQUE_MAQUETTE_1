// Rendus de produits (style « packshot » de studio) dessinés en SVG.
// Une image de produit peut être :
//   - « rendu:type:#couleur:Mention » : rendu dessiné par ce fichier ;
//   - un chemin (/images/photo.jpg) ou une adresse https://… : vraie photo.
(function () {
  let compteur = 0;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---- couleurs ----
  const parse = (h) => {
    h = h.replace('#', '');
    if (h.length === 3) h = [...h].map((c) => c + c).join('');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  };
  const mix = (h, t, r) => {
    const a = parse(h), b = parse(t);
    return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * r).toString(16).padStart(2, '0')).join('');
  };
  const sombre = (h, r) => mix(h, '#000000', r);
  const clair = (h, r) => mix(h, '#ffffff', r);
  const valide = (h) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(h || '');

  // ---- dégradés ----
  // cylindre : ombre à gauche, reflet, ombre à droite
  const cyl = (id, c) => `<linearGradient id="${id}" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" stop-color="${sombre(c, .38)}"/><stop offset=".16" stop-color="${sombre(c, .08)}"/>
    <stop offset=".34" stop-color="${clair(c, .5)}"/><stop offset=".52" stop-color="${c}"/>
    <stop offset=".85" stop-color="${sombre(c, .3)}"/><stop offset="1" stop-color="${sombre(c, .5)}"/></linearGradient>`;
  const metal = (id, c) => `<linearGradient id="${id}" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" stop-color="${sombre(c, .5)}"/><stop offset=".2" stop-color="${c}"/>
    <stop offset=".38" stop-color="${clair(c, .78)}"/><stop offset=".6" stop-color="${c}"/>
    <stop offset=".85" stop-color="${sombre(c, .4)}"/><stop offset="1" stop-color="${sombre(c, .6)}"/></linearGradient>`;
  const vert = (id, c) => `<linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1">
    <stop offset="0" stop-color="${clair(c, .35)}"/><stop offset="1" stop-color="${sombre(c, .18)}"/></linearGradient>`;

  const OR = '#b9975b';
  const NOIR = '#2a2724';

  // ---- étiquette ----
  function etiq(x, y, w, h, marque, mention) {
    const b = esc(String(marque || '').toUpperCase());
    const m = esc(mention || '');
    const fsB = Math.min(12, (w - 14) / Math.max(1, (marque || '').length * 0.82));
    const fsM = Math.min(10.5, (w - 14) / Math.max(1, (mention || '').length * 0.56));
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#f8f4ec" stroke="#2a272422"/>
      <text x="${x + w / 2}" y="${y + h * 0.4}" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="${fsB.toFixed(1)}" letter-spacing="1.1" fill="#2b2824">${b}</text>
      <line x1="${x + w * 0.34}" x2="${x + w * 0.66}" y1="${y + h * 0.54}" y2="${y + h * 0.54}" stroke="#a68a64" stroke-width=".8"/>
      <text x="${x + w / 2}" y="${y + h * 0.76}" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-style="italic" font-size="${fsM.toFixed(1)}" fill="#5f574d">${m}</text>`;
  }
  function texteLibre(cx, y, w, marque, mention, couleur) {
    const fsB = Math.min(12, w / Math.max(1, (marque || '').length * 0.86));
    const fsM = Math.min(10, w / Math.max(1, (mention || '').length * 0.6));
    return `<text x="${cx}" y="${y}" text-anchor="middle" font-family="Georgia,serif" font-size="${fsB.toFixed(1)}" letter-spacing="1.2" fill="${couleur}">${esc(String(marque || '').toUpperCase())}</text>
      <text x="${cx}" y="${y + 17}" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="${fsM.toFixed(1)}" fill="${couleur}" opacity=".85">${esc(mention || '')}</text>`;
  }
  const reflet = (x, y, w, h, o = .4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="#fff" opacity="${o}"/>`;

  // ---- les produits ----
  const FORMES = {
    pot: (u, c, b, m) => `<defs>${cyl(u + 'a', c)}${metal(u + 'b', OR)}</defs>
      <rect x="104" y="214" width="192" height="108" rx="12" fill="url(#${u}a)"/>
      <rect x="100" y="168" width="200" height="50" rx="7" fill="url(#${u}b)"/>
      <rect x="100" y="212" width="200" height="6" fill="#00000033"/>
      ${etiq(134, 238, 132, 62, b, m)}${reflet(116, 224, 6, 88, .3)}`,

    pompe: (u, c, b, m) => `<defs>${cyl(u + 'a', c)}${metal(u + 'b', OR)}${cyl(u + 'c', NOIR)}</defs>
      <rect x="134" y="176" width="132" height="146" rx="16" fill="url(#${u}a)"/>
      <rect x="184" y="150" width="32" height="30" fill="url(#${u}b)"/>
      <rect x="180" y="146" width="40" height="10" rx="2" fill="url(#${u}b)"/>
      <rect x="194" y="104" width="12" height="44" fill="url(#${u}c)"/>
      <rect x="168" y="86" width="66" height="20" rx="7" fill="url(#${u}c)"/>
      <rect x="224" y="90" width="30" height="9" rx="4.5" fill="url(#${u}c)"/>
      ${etiq(150, 208, 100, 84, b, m)}${reflet(143, 188, 6, 120, .32)}`,

    serum: (u, c, b, m) => `<defs>${cyl(u + 'a', c)}${metal(u + 'b', OR)}${cyl(u + 'c', NOIR)}</defs>
      <path d="M142 322 V214 Q142 190 170 188 H230 Q258 190 258 214 V322 Q258 330 250 330 H150 Q142 330 142 322 Z" fill="url(#${u}a)"/>
      <rect x="178" y="166" width="44" height="26" fill="url(#${u}a)"/>
      <rect x="174" y="148" width="52" height="22" rx="3" fill="url(#${u}b)"/>
      <path d="M186 150 V112 Q186 92 200 92 Q214 92 214 112 V150 Z" fill="url(#${u}c)"/>
      ${etiq(154, 228, 92, 70, b, m)}${reflet(150, 200, 6, 112, .35)}`,

    tube: (u, c, b, m) => `<defs>${cyl(u + 'a', c)}${metal(u + 'b', OR)}${cyl(u + 'c', '#ece6dc')}</defs>
      <path d="M170 302 L134 132 H266 L230 302 Z" fill="url(#${u}a)"/>
      <rect x="132" y="108" width="136" height="26" rx="2" fill="url(#${u}a)"/>
      ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<line x1="${138 + i * 16}" x2="${138 + i * 16}" y1="110" y2="132" stroke="#00000022"/>`).join('')}
      <rect x="168" y="300" width="64" height="34" rx="4" fill="url(#${u}b)"/>
      ${texteLibre(200, 186, 112, b, m, sombre(c, .62))}${reflet(158, 142, 6, 130, .28)}`,

    bouteille: (u, c, b, m) => `<defs>${cyl(u + 'a', c)}${cyl(u + 'b', '#ece6dc')}</defs>
      <path d="M134 322 V160 Q134 136 160 132 H240 Q266 136 266 160 V322 Q266 330 258 330 H142 Q134 330 134 322 Z" fill="url(#${u}a)"/>
      <rect x="168" y="96" width="64" height="40" rx="6" fill="url(#${u}b)"/>
      <rect x="178" y="88" width="44" height="12" rx="4" fill="url(#${u}b)"/>
      ${etiq(150, 178, 100, 124, b, m)}${reflet(143, 150, 6, 160, .34)}`,

    rouge: (u, c, b) => `<defs>${metal(u + 'a', OR)}${metal(u + 'b', '#d6d2cb')}${cyl(u + 'c', c)}${cyl(u + 'd', NOIR)}</defs>
      <rect x="164" y="236" width="72" height="94" rx="4" fill="url(#${u}d)"/>
      <rect x="164" y="236" width="72" height="14" fill="url(#${u}a)"/>
      <rect x="164" y="300" width="72" height="14" fill="url(#${u}a)"/>
      <rect x="170" y="190" width="60" height="48" fill="url(#${u}b)"/>
      <path d="M176 192 V138 Q176 126 188 118 L222 98 Q226 96 226 102 V192 Z" fill="url(#${u}c)"/>
      <text x="200" y="278" text-anchor="middle" font-family="Georgia,serif" font-size="8.5" letter-spacing="1.6" fill="#d9c08b">${esc(String(b || '').toUpperCase())}</text>
      ${reflet(172, 246, 5, 78, .22)}`,

    mascara: (u, c, b) => `<defs>${cyl(u + 'a', c)}${metal(u + 'b', OR)}${cyl(u + 'c', mix(c, '#ffffff', .12))}</defs>
      <rect x="170" y="238" width="60" height="92" rx="5" fill="url(#${u}a)"/>
      <rect x="166" y="228" width="68" height="14" rx="2" fill="url(#${u}b)"/>
      <path d="M170 228 V122 Q170 100 200 100 Q230 100 230 122 V228 Z" fill="url(#${u}c)"/>
      <text transform="translate(206 215) rotate(-90)" font-family="Georgia,serif" font-size="9.5" letter-spacing="2" fill="#d9c08b">${esc(String(b || '').toUpperCase())}</text>
      ${reflet(177, 112, 5, 108, .22)}`,

    vernis: (u, c) => `<defs>${cyl(u + 'a', c)}${cyl(u + 'b', NOIR)}</defs>
      <rect x="148" y="214" width="104" height="112" rx="16" fill="url(#${u}a)"/>
      <rect x="184" y="198" width="32" height="20" fill="url(#${u}a)"/>
      <rect x="180" y="90" width="40" height="112" rx="7" fill="url(#${u}b)"/>
      ${[0, 1, 2, 3, 4, 5].map((i) => `<line x1="180" x2="220" y1="${110 + i * 14}" y2="${110 + i * 14}" stroke="#ffffff14"/>`).join('')}
      ${reflet(158, 226, 7, 84, .4)}`,

    parfum: (u, c, b, m) => `<defs>${cyl(u + 'a', c)}${metal(u + 'b', OR)}${vert(u + 'v', c)}</defs>
      <rect x="116" y="176" width="168" height="152" rx="10" fill="#ffffff" opacity=".5" stroke="#00000026"/>
      <rect x="126" y="186" width="148" height="132" rx="5" fill="url(#${u}a)"/>
      <rect x="126" y="186" width="148" height="12" fill="#ffffff" opacity=".25"/>
      <rect x="182" y="162" width="36" height="18" fill="#ffffff" opacity=".7" stroke="#00000022"/>
      <rect x="164" y="98" width="72" height="68" rx="6" fill="url(#${u}b)"/>
      ${etiq(150, 238, 100, 56, b, m)}${reflet(133, 192, 6, 120, .38)}`,

    poudrier: (u, c, b) => `<defs>${metal(u + 'a', OR)}${vert(u + 'v', c)}</defs>
      <path d="M96 232 V256 A104 38 0 0 0 304 256 V232 Z" fill="url(#${u}a)"/>
      <ellipse cx="200" cy="232" rx="104" ry="38" fill="url(#${u}a)"/>
      <ellipse cx="200" cy="230" rx="94" ry="32" fill="url(#${u}v)"/>
      <ellipse cx="200" cy="230" rx="76" ry="25" fill="none" stroke="#ffffff66" stroke-width="1.2"/>
      <text x="200" y="233" text-anchor="middle" font-family="Georgia,serif" font-size="10" letter-spacing="2.4" fill="${sombre(c, .62)}">${esc(String(b || '').toUpperCase())}</text>`,

    pinceau: (u, c) => `<defs>${cyl(u + 'a', c)}${metal(u + 'b', '#cfcfcf')}<radialGradient id="${u}p" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#fbf6ee"/><stop offset="1" stop-color="#d8cdbb"/></radialGradient></defs>
      <g transform="rotate(-12 200 220)">
        <path d="M188 336 Q190 252 192 208 H208 Q210 252 212 336 Q200 342 188 336 Z" fill="url(#${u}a)"/>
        <rect x="186" y="158" width="28" height="54" rx="3" fill="url(#${u}b)"/>
        <path d="M187 160 Q176 120 190 82 Q200 62 210 82 Q224 120 213 160 Z" fill="url(#${u}p)"/>
        ${reflet(193, 216, 4, 100, .3)}
      </g>`,

    brosse: (u, c) => `<defs>${cyl(u + 'a', c)}<pattern id="${u}d" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#2b2622"/><circle cx="6" cy="6" r="2.6" fill="#d9d1c4"/></pattern></defs>
      <g transform="rotate(-10 200 220)">
        <path d="M186 332 Q184 270 190 232 H210 Q216 270 214 332 Q200 342 186 332 Z" fill="url(#${u}a)"/>
        <ellipse cx="200" cy="160" rx="66" ry="86" fill="url(#${u}a)"/>
        <ellipse cx="200" cy="160" rx="54" ry="74" fill="url(#${u}d)" stroke="#00000030"/>
        ${reflet(139, 120, 5, 70, .22)}
      </g>`,

    eponge: (u, c) => `<defs><radialGradient id="${u}e" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="${clair(c, .55)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${sombre(c, .28)}"/></radialGradient></defs>
      <path d="M200 112 C250 176 276 210 273 252 C269 304 234 330 200 330 C166 330 131 304 127 252 C124 210 150 176 200 112 Z" fill="url(#${u}e)"/>
      ${Array.from({ length: 46 }, (_, i) => `<circle cx="${(150 + ((i * 53) % 100)).toFixed(0)}" cy="${(150 + ((i * 37) % 160)).toFixed(0)}" r="${(0.8 + (i % 3) * 0.5).toFixed(1)}" fill="${sombre(c, .22)}" opacity=".22"/>`).join('')}`
  };
  const OMBRE = { pot: 112, pompe: 80, serum: 74, tube: 84, bouteille: 74, rouge: 52, mascara: 46, vernis: 62, parfum: 92, poudrier: 112, pinceau: 40, brosse: 52, eponge: 78 };

  function rendu(type, couleur, marque, mention, etiquette) {
    const u = 'v' + (++compteur) + '_';
    const forme = FORMES[type] || FORMES.pot;
    const c = valide(couleur) ? couleur : '#d8cbb6';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="40 55 320 320" role="img" aria-label="${esc(etiquette)}" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="${u}bg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f8f5ef"/><stop offset=".78" stop-color="#ece5da"/><stop offset="1" stop-color="#e2d9cb"/></linearGradient>
        <radialGradient id="${u}lum" cx=".5" cy=".38" r=".6"><stop offset="0" stop-color="#ffffff" stop-opacity=".85"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
        <filter id="${u}f" x="-30%" y="-300%" width="160%" height="700%"><feGaussianBlur stdDeviation="6"/></filter>
      </defs>
      <rect x="0" y="0" width="400" height="400" fill="url(#${u}bg)"/><rect x="0" y="0" width="400" height="400" fill="url(#${u}lum)"/>
      <ellipse cx="200" cy="334" rx="${(OMBRE[type] || 80) + 14}" ry="10" fill="#1f1d1a" opacity=".22" filter="url(#${u}f)"/>
      ${forme(u, c, marque, mention)}
    </svg>`;
  }

  // Retourne le code HTML de l'image d'un produit (rendu dessiné ou vraie photo).
  function produitVisuel(p) {
    const img = (p && p.image) || '';
    if (img.startsWith('rendu:')) {
      const [, type, couleur, ...reste] = img.split(':');
      return rendu(type, couleur, p.marque || '', reste.join(':'), p.nom);
    }
    if (img.startsWith('/') || img.startsWith('https://') || img.startsWith('http://')) {
      return `<img src="${esc(img)}" alt="${esc(p.nom)}" loading="lazy">`;
    }
    return rendu('pot', '#d8cbb6', p.marque || '', '', (p && p.nom) || 'Produit');
  }

  window.Visuels = { produitVisuel };
})();
