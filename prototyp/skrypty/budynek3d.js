// Model 3D budynku UKEN przy ul. Podchorążych 2 w Krakowie (three.js).
// Bryła odwzorowana ze zdjęcia lotniczego. Układ sal w środku jest poglądowy.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

const WYS = 3.6;          // wysokość piętra [m]
const PLYTA = 0.3;        // grubość stropu
const KORYTARZ = 2.6;     // szerokość korytarza
const WYS_SALI = 2.4;     // wysokość bryły sali na otwartym piętrze

// Współrzędne z obrazu lotniczego (1 px = ok. 0,1 m), początek układu na dziedzińcu.
const mx = (x) => (x - 700) / 10;
const mz = (y) => (y - 650) / 10;

// napis: gdzie stoi nazwa skrzydła, poza obrysem (-1/1 = koniec długości, 0/1 = bok)
function skrzydlo(id, x1, y1, x2, y2, szer, klatka, napis) {
  const ax = mx(x1), az = mz(y1), bx = mx(x2), bz = mz(y2);
  return { id, cx: (ax + bx) / 2, cz: (az + bz) / 2, dl: Math.hypot(bx - ax, bz - az), szer, kat: Math.atan2(bz - az, bx - ax), klatka, napis };
}

// A: skośne skrzydło północno-zachodnie, B: wschodnie, C: południowe, D: blok od ulicy
const SKRZYDLA = [
  skrzydlo('A', 190, 190, 705, 455, 16, 'poczatek', [-1, 0]),
  skrzydlo('B', 890, 520, 1270, 520, 16, 'koniec', [1, 0]),
  skrzydlo('C', 785, 640, 785, 1000, 16, null, [0, 1]),
  skrzydlo('D', 190, 1110, 800, 1110, 22, 'poczatek', [-1, 0]),
];
const WEZEL = { cx: mx(795), cz: mz(510), dx: 19, dz: 26, kat: 0 };          // hol z klatkami przy załamaniu
const ROTUNDA = { cx: mx(845), cz: mz(545), r: 3.6 };                           // okrągła klatka schodowa
const AULE = { cx: mx(360), cz: mz(595), dx: 33, dz: 26, kat: Math.atan2(80, 330), wys: 9 };  // blok z dwiema aulami (parter, podwójna wysokość)
const BRYLY = [...SKRZYDLA.map((s) => ({ cx: s.cx, cz: s.cz, dx: s.dl, dz: s.szer, kat: s.kat })), WEZEL];

// [x1, y1, x2, y2] w pikselach zdjęcia
const ASFALT = [[0, 1235, 1402, 1300], [20, 770, 470, 990], [885, 615, 1010, 990], [1100, 245, 1402, 320], [1180, 600, 1250, 1235]];
const CHODNIK = [[560, 470, 700, 1000], [590, 0, 690, 250], [140, 0, 200, 600]];
const ZIELEN = [[700, 0, 1402, 240], [1280, 330, 1402, 1230], [900, 1000, 1180, 1230], [0, 1300, 1402, 1346], [0, 0, 140, 760], [0, 0, 590, 110], [880, 330, 1100, 420]];

const KOLOR = {
  tlo: 0xe8edf1, trawa: 0x9fb78c, asfalt: 0x8e9092, chodnik: 0xcdc8be, liscie: 0x5d8c4c, pien: 0x6b5440,
  beton: 0xdcd8cf, szyba: 0x41505d, plyta: 0xcfc9bd, korytarz: 0xb6afa2,
  inne: 0xefece5, techniczne: 0xd2cdc2, duch: 0x6f7a87, obrys: 0x5b6570,
  wolna: 0x3f9f6b, zajeta: 0x9ea4ab, mala: 0xd99a2b, ukryta: 0xd8d4cb, zaznaczenie: 0x1a5fb4,
};

const OPIS_RODZAJU = { inne: 'Pomieszczenie bez rezerwacji', wc: 'Toalety', klatka: 'Klatka schodowa' };

function slotySkrzydla(sk) {
  const n = Math.max(3, Math.round(sk.dl / 7));
  const krok = sk.dl / n;
  const glebokosc = (sk.szer - KORYTARZ) / 2 - 0.3;
  const koniec = sk.klatka === 'poczatek' ? 0 : n - 1;
  const sloty = [];
  for (let i = 0; i < n; i++) {
    for (const strona of [-1, 1]) {
      let rodzaj = 'inne';
      if (sk.klatka && i === koniec && strona === 1) rodzaj = 'klatka';
      else if (i === Math.floor(n / 2) && strona === 1) rodzaj = 'wc';
      sloty.push({ x: -sk.dl / 2 + krok * (i + 0.5), z: strona * (KORYTARZ / 2 + 0.15 + glebokosc / 2), dl: krok - 0.35, gl: glebokosc, rodzaj, sala: null });
    }
  }
  return sloty;
}

function losowe(ziarno) {
  return () => {
    ziarno = (ziarno + 0x6d2b79f5) | 0;
    let t = Math.imul(ziarno ^ (ziarno >>> 15), 1 | ziarno);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wProstokacie(x, z, b, zapas) {
  const c = Math.cos(b.kat), s = Math.sin(b.kat), dx = x - b.cx, dz = z - b.cz;
  return Math.abs(dx * c + dz * s) < b.dx / 2 + zapas && Math.abs(-dx * s + dz * c) < b.dz / 2 + zapas;
}
const wPikselach = (x, z, [x1, y1, x2, y2], zapas) => x > mx(x1) - zapas && x < mx(x2) + zapas && z > mz(y1) - zapas && z < mz(y2) + zapas;

/**
 * Wstawia scenę do elementu `pojemnik`.
 * opcje: { sale, pietra, pietro, wybrana, stanSali(sala) -> {klasa, tekst}, naWybor(id|null), naPietro(n) }
 */
export function zamontuj(pojemnik, opcje) {
  const pietra = opcje.pietra || 6;
  let aktywne = Math.min(Math.max(opcje.pietro || 0, 0), pietra - 1);
  let wybrana = opcje.wybrana || null;
  let nadMysza = null;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'scena-plotno';
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'Model 3D budynku. Strzałki w górę i w dół zmieniają piętro. Sale można też wybrać z listy.');

  const etykiety = new CSS2DRenderer();
  etykiety.domElement.className = 'scena-etykiety';
  const dymek = document.createElement('div');
  dymek.className = 'dymek';
  dymek.hidden = true;
  pojemnik.append(renderer.domElement, etykiety.domElement, dymek);

  const scena = new THREE.Scene();
  scena.background = new THREE.Color(KOLOR.tlo);
  scena.fog = new THREE.Fog(KOLOR.tlo, 200, 460);

  const kamera = new THREE.PerspectiveCamera(40, 1, 0.5, 1000);
  const sterowanie = new OrbitControls(kamera, renderer.domElement);
  sterowanie.enableDamping = true;
  sterowanie.dampingFactor = 0.08;
  sterowanie.minDistance = 20;
  sterowanie.maxDistance = 260;
  sterowanie.maxPolarAngle = Math.PI * 0.47;
  const cel = new THREE.Vector3(0, aktywne * WYS + 1, 4);
  sterowanie.target.copy(cel);
  kamera.position.set(cel.x + 88, cel.y + 92, cel.z + 118);
  let animuj = false;
  sterowanie.addEventListener('start', () => { animuj = false; });

  // Światło
  scena.add(new THREE.HemisphereLight(0xffffff, 0x8a9a7a, 1.6));
  const slonce = new THREE.DirectionalLight(0xfff6e8, 2.6);
  slonce.position.set(80, 120, 70);
  slonce.castShadow = true;
  slonce.shadow.mapSize.set(2048, 2048);
  Object.assign(slonce.shadow.camera, { left: -100, right: 100, top: 100, bottom: -100, near: 10, far: 400 });
  slonce.shadow.bias = -0.0004;
  scena.add(slonce);

  const material = (kolor, inne = {}) => new THREE.MeshStandardMaterial({ color: kolor, roughness: 0.85, ...inne });
  const m = {
    trawa: material(KOLOR.trawa), asfalt: material(KOLOR.asfalt), chodnik: material(KOLOR.chodnik),
    beton: material(KOLOR.beton), szyba: material(KOLOR.szyba, { roughness: 0.3, metalness: 0.2 }), sasiad: material(KOLOR.sasiad),
    plyta: material(KOLOR.plyta), korytarz: material(KOLOR.korytarz), inne: material(KOLOR.inne), techniczne: material(KOLOR.techniczne),
    liscie: material(KOLOR.liscie, { flatShading: true }), pien: material(KOLOR.pien),
    duch: new THREE.MeshBasicMaterial({ color: KOLOR.duch, transparent: true, opacity: 0.06, depthWrite: false }),
    duchLinia: new THREE.LineBasicMaterial({ color: KOLOR.duch, transparent: true, opacity: 0.35 }),
    obrys: new THREE.LineBasicMaterial({ color: KOLOR.obrys, transparent: true, opacity: 0.6 }),
    zaznaczenie: new THREE.LineBasicMaterial({ color: KOLOR.zaznaczenie }),
  };

  function blok(dx, dy, dz, mat, cien = true) {
    const siatka = new THREE.Mesh(new THREE.BoxGeometry(dx, dy, dz), mat);
    siatka.castShadow = cien;
    siatka.receiveShadow = true;
    return siatka;
  }
  function ustaw(obiekt, b, y) { obiekt.position.set(b.cx, y, b.cz); obiekt.rotation.y = -b.kat; return obiekt; }

  // Teren
  const ziemia = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), m.trawa);
  ziemia.rotation.x = -Math.PI / 2;
  ziemia.receiveShadow = true;
  scena.add(ziemia);
  [...ASFALT.map((p) => [p, m.asfalt]), ...CHODNIK.map((p) => [p, m.chodnik])].forEach(([[x1, y1, x2, y2], mat], i) => {
    const plaszczyzna = new THREE.Mesh(new THREE.PlaneGeometry((x2 - x1) / 10, (y2 - y1) / 10), mat);
    plaszczyzna.rotation.x = -Math.PI / 2;
    plaszczyzna.position.set(mx((x1 + x2) / 2), 0.02 + i * 0.004, mz((y1 + y2) / 2));
    plaszczyzna.receiveShadow = true;
    scena.add(plaszczyzna);
  });

  // Drzewa
  const los = losowe(7);
  const drzewa = [];
  for (let proba = 0; proba < 900 && drzewa.length < 110; proba++) {
    const strefa = ZIELEN[Math.floor(los() * ZIELEN.length)];
    const x = mx(strefa[0] + los() * (strefa[2] - strefa[0])), z = mz(strefa[1] + los() * (strefa[3] - strefa[1]));
    if ([...BRYLY, AULE].some((b) => wProstokacie(x, z, b, 3))) continue;
    if (ASFALT.some((p) => wPikselach(x, z, p, 1.5))) continue;
    if (drzewa.some((d) => Math.hypot(d.x - x, d.z - z) < 4.5)) continue;
    drzewa.push({ x, z, s: 2.4 + los() * 2.2 });
  }
  const korony = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), m.liscie, drzewa.length);
  const pnie = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 1, 6), m.pien, drzewa.length);
  const pomoc = new THREE.Object3D();
  drzewa.forEach((d, i) => {
    pomoc.position.set(d.x, d.s * 0.9, d.z); pomoc.scale.set(d.s, d.s * 1.15, d.s); pomoc.updateMatrix();
    korony.setMatrixAt(i, pomoc.matrix);
    pomoc.position.set(d.x, d.s * 0.45, d.z); pomoc.scale.set(1, d.s * 0.9, 1); pomoc.updateMatrix();
    pnie.setMatrixAt(i, pomoc.matrix);
  });
  korony.castShadow = pnie.castShadow = true;
  scena.add(korony, pnie);

  // Sala do rezerwacji: obwódka zaznaczenia, etykieta i wpis do mapy pokoi
  const pokoje = new Map();
  const celowanie = [];
  for (let p = 0; p < pietra; p++) celowanie[p] = [];
  function dodajSale(siatka, sala, poziom) {
    const wys = siatka.geometry.parameters.height;
    const obwodka = new THREE.LineSegments(new THREE.EdgesGeometry(siatka.geometry), m.zaznaczenie);
    obwodka.scale.setScalar(1.03);
    obwodka.visible = false;
    siatka.add(obwodka);
    const element = document.createElement('div');
    element.className = 'etykieta-sali';
    element.textContent = sala.nazwa || sala.numer;
    const etykieta = new CSS2DObject(element);
    etykieta.position.set(0, wys / 2 + 0.7, 0);
    siatka.add(etykieta);
    siatka.userData.sala = sala;
    celowanie[poziom].push(siatka);
    pokoje.set(sala.id, { sala, siatka, y0: siatka.position.y, obwodka, element, poziom, klasa: 'wolna', tekst: '' });
  }
  const wLokalnych = (siatka, x, y, z) => { siatka.position.set(x, y, z); return siatka; };

  // Blok z dwiema aulami: na parterze otwarty, na wyższych piętrach pełna bryła
  const aulaPelna = ustaw(new THREE.Group(), AULE, 0), aulaOtwarta = ustaw(new THREE.Group(), AULE, 0);
  aulaPelna.add(wLokalnych(blok(AULE.dx, AULE.wys, AULE.dz, m.beton), 0, AULE.wys / 2, 0));
  aulaPelna.add(wLokalnych(blok(AULE.dx + 0.1, 2.6, AULE.dz + 0.1, m.szyba, false), 0, 1.7, 0));
  [[-9, -6], [2, 5], [9, -5], [-3, 7]].forEach(([x, z]) => aulaPelna.add(wLokalnych(blok(4, 1.6, 3, m.techniczne), x, AULE.wys + 0.8, z)));
  aulaOtwarta.add(wLokalnych(blok(AULE.dx, PLYTA, AULE.dz, m.plyta), 0, PLYTA / 2, 0));
  aulaOtwarta.add(wLokalnych(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(AULE.dx, AULE.wys, AULE.dz)), m.obrys), 0, AULE.wys / 2, 0));
  aulaOtwarta.add(wLokalnych(blok(AULE.dx - 1, 0.04, 4.6, m.korytarz, false), 0, PLYTA + 0.02, AULE.dz / 2 - 2.9));
  const glebokoscAuli = AULE.dz - 6.6, szerokoscAuli = AULE.dx / 2 - 1.2, wysokoscAuli = 3.4;
  opcje.sale.filter((sala) => sala.skrzydlo === 'AU' && sala.poziom === 0).slice(0, 2).forEach((sala, j) => {
    const aula = blok(szerokoscAuli, wysokoscAuli, glebokoscAuli, material(KOLOR.wolna, { roughness: 0.6 }));
    wLokalnych(aula, (j === 0 ? -1 : 1) * AULE.dx / 4, PLYTA + wysokoscAuli / 2, -AULE.dz / 2 + 0.7 + glebokoscAuli / 2);
    aula.userData = { rodzaj: 'aula' };
    aulaOtwarta.add(aula);
    dodajSale(aula, sala, 0);
  });
  const napisAuli = document.createElement('div');
  napisAuli.className = 'etykieta-skrzydla';
  napisAuli.textContent = 'Aule';
  const etykietaAuli = new CSS2DObject(napisAuli);
  etykietaAuli.position.set(0, 0.4, AULE.dz / 2 + 3);
  aulaOtwarta.add(etykietaAuli);
  scena.add(aulaPelna, aulaOtwarta);

  // Przypisanie sal do miejsc na piętrach
  const sloty = [];
  for (let p = 0; p < pietra; p++) {
    sloty[p] = {};
    SKRZYDLA.forEach((sk) => {
      const miejsca = slotySkrzydla(sk);
      const wolneMiejsca = miejsca.filter((s) => s.rodzaj === 'inne');
      const saleTu = opcje.sale.filter((sala) => sala.skrzydlo === sk.id && sala.poziom === p);
      saleTu.slice(0, wolneMiejsca.length).forEach((sala, j) => {
        wolneMiejsca[Math.floor((j + 0.5) * wolneMiejsca.length / saleTu.length)].sala = sala;
      });
      sloty[p][sk.id] = miejsca;
    });
  }

  // Piętra: pełne (pod otwartym), otwarte (z salami), duchy (nad otwartym)
  const pietraObj = [];
  for (let p = 0; p < pietra; p++) {
    const y0 = p * WYS;
    const pelne = new THREE.Group(), otwarte = new THREE.Group(), duch = new THREE.Group();
    BRYLY.forEach((b) => {
      pelne.add(ustaw(blok(b.dx, WYS - 0.02, b.dz, m.beton), b, y0 + WYS / 2));
      pelne.add(ustaw(blok(b.dx + 0.1, 1.5, b.dz + 0.1, m.szyba, false), b, y0 + 1.95));

      const bryla = new THREE.BoxGeometry(b.dx, WYS, b.dz);
      duch.add(ustaw(new THREE.Mesh(bryla, m.duch), b, y0 + WYS / 2));
      duch.add(ustaw(new THREE.LineSegments(new THREE.EdgesGeometry(bryla), m.duchLinia), b, y0 + WYS / 2));

      otwarte.add(ustaw(blok(b.dx, PLYTA, b.dz, m.plyta), b, y0 + PLYTA / 2));
      otwarte.add(ustaw(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(b.dx, WYS, b.dz)), m.obrys), b, y0 + WYS / 2));
    });

    const rotunda = new THREE.Mesh(new THREE.CylinderGeometry(ROTUNDA.r, ROTUNDA.r, WYS_SALI, 28), m.techniczne);
    rotunda.position.set(ROTUNDA.cx, y0 + PLYTA + WYS_SALI / 2, ROTUNDA.cz);
    rotunda.castShadow = rotunda.receiveShadow = true;
    rotunda.userData = { rodzaj: 'klatka' };
    otwarte.add(rotunda);
    celowanie[p].push(rotunda);

    SKRZYDLA.forEach((sk) => {
      const g = new THREE.Group();
      g.position.set(sk.cx, y0 + PLYTA, sk.cz);
      g.rotation.y = -sk.kat;
      const korytarz = blok(sk.dl - 0.4, 0.04, KORYTARZ, m.korytarz, false);
      korytarz.position.y = 0.02;
      g.add(korytarz);

      const napis = document.createElement('div');
      napis.className = 'etykieta-skrzydla';
      napis.textContent = 'Skrzydło ' + sk.id;
      const etykietaSkrzydla = new CSS2DObject(napis);
      const [napisX, napisZ] = sk.napis;
      etykietaSkrzydla.position.set(napisX * (sk.dl / 2 + 3), 0.4, napisZ * (sk.szer / 2 + 3));
      g.add(etykietaSkrzydla);

      sloty[p][sk.id].forEach((slot) => {
        const wys = slot.sala ? WYS_SALI : WYS_SALI * 0.85;
        const mat = slot.sala ? material(KOLOR.wolna, { roughness: 0.6 }) : (slot.rodzaj === 'inne' ? m.inne : m.techniczne);
        const pomieszczenie = blok(slot.dl, wys, slot.gl, mat);
        pomieszczenie.position.set(slot.x, wys / 2, slot.z);
        pomieszczenie.userData = { rodzaj: slot.rodzaj, sala: null };
        g.add(pomieszczenie);
        if (slot.sala) dodajSale(pomieszczenie, slot.sala, p);
        else celowanie[p].push(pomieszczenie);
      });
      otwarte.add(g);
    });

    scena.add(pelne, otwarte, duch);
    pietraObj.push({ pelne, otwarte, duch });
  }

  // Stan i zaznaczenie
  function pokazPietra() {
    pietraObj.forEach((o, p) => {
      o.pelne.visible = p < aktywne;
      o.otwarte.visible = p === aktywne;
      o.duch.visible = p > aktywne;
    });
    aulaOtwarta.visible = aktywne === 0;
    aulaPelna.visible = aktywne !== 0;
  }
  function oznacz() {
    pokoje.forEach((pk, id) => {
      const czy = id === wybrana, najechana = id === nadMysza;
      pk.siatka.material.emissive.setHex(czy ? KOLOR.zaznaczenie : najechana ? 0x444444 : 0x000000);
      pk.siatka.material.emissiveIntensity = czy ? 0.5 : 0.35;
      pk.siatka.position.y = pk.y0 + (czy ? 0.4 : 0);
      pk.obwodka.visible = czy;
      pk.element.className = `etykieta-sali ${pk.klasa}${czy ? ' wybrana' : ''}`;
    });
  }
  function odswiezStan() {
    pokoje.forEach((pk) => {
      const ocena = opcje.stanSali(pk.sala);
      pk.klasa = ocena.klasa;
      pk.tekst = ocena.tekst;
      pk.siatka.material.color.setHex(KOLOR[ocena.klasa] ?? KOLOR.wolna);
      // Sale poza filtrem stają się półprzezroczyste, żeby wyróżnić pasujące.
      const ukryta = ocena.klasa === 'ukryta';
      if (pk.siatka.material.transparent !== ukryta) {
        Object.assign(pk.siatka.material, { transparent: ukryta, opacity: ukryta ? 0.25 : 1, depthWrite: !ukryta, needsUpdate: true });
        pk.siatka.castShadow = !ukryta;
      }
    });
    oznacz();
  }
  const pozycja = new THREE.Vector3();
  function ustawPietro(n) {
    const nowe = Math.min(Math.max(n, 0), pietra - 1);
    if (nowe === aktywne) return;
    aktywne = nowe;
    pokazPietra();
    cel.y = aktywne * WYS + 1;
    animuj = true;
    dymek.hidden = true;
  }
  function zaznacz(id) {
    wybrana = pokoje.has(id) ? id : null;
    if (wybrana) {
      const pk = pokoje.get(wybrana);
      ustawPietro(pk.poziom);
      pk.siatka.getWorldPosition(pozycja);
      cel.set(pozycja.x, aktywne * WYS + 1, pozycja.z);
      animuj = true;
    }
    oznacz();
  }

  // Mysz i klawiatura
  const promien = new THREE.Raycaster();
  const wskaznik = new THREE.Vector2();
  const plotno = renderer.domElement;
  function trafienie(zdarzenie) {
    const r = plotno.getBoundingClientRect();
    wskaznik.set(((zdarzenie.clientX - r.left) / r.width) * 2 - 1, -((zdarzenie.clientY - r.top) / r.height) * 2 + 1);
    promien.setFromCamera(wskaznik, kamera);
    const traf = promien.intersectObjects(celowanie[aktywne], false)[0];
    return traf ? traf.object : null;
  }
  function opisDymka(dane) {
    if (!dane.sala) return OPIS_RODZAJU[dane.rodzaj] || '';
    const pk = pokoje.get(dane.sala.id);
    return `${dane.sala.nazwa || 'Sala ' + dane.sala.numer} · do ${dane.sala.pojemnosc} os. · ${pk.tekst}`;
  }
  let start = null;
  plotno.addEventListener('pointerdown', (z) => { start = { x: z.clientX, y: z.clientY }; });
  plotno.addEventListener('pointermove', (z) => {
    if (z.buttons) { dymek.hidden = true; return; }
    const obiekt = trafienie(z);
    const id = obiekt && obiekt.userData.sala ? obiekt.userData.sala.id : null;
    plotno.style.cursor = id ? 'pointer' : '';
    if (obiekt) {
      const r = plotno.getBoundingClientRect();
      dymek.textContent = opisDymka(obiekt.userData);
      dymek.style.left = (z.clientX - r.left + 14) + 'px';
      dymek.style.top = (z.clientY - r.top + 14) + 'px';
      dymek.hidden = false;
    } else dymek.hidden = true;
    if (id !== nadMysza) { nadMysza = id; oznacz(); }
  });
  plotno.addEventListener('pointerleave', () => { dymek.hidden = true; if (nadMysza) { nadMysza = null; oznacz(); } });
  plotno.addEventListener('pointerup', (z) => {
    if (!start || Math.hypot(z.clientX - start.x, z.clientY - start.y) > 6) return;
    const obiekt = trafienie(z);
    if (obiekt && obiekt.userData.sala) opcje.naWybor(obiekt.userData.sala.id);
    else if (!obiekt) opcje.naWybor(null);
  });
  plotno.addEventListener('keydown', (z) => {
    if (z.key === 'ArrowUp' || z.key === 'PageUp') { z.preventDefault(); opcje.naPietro(Math.min(aktywne + 1, pietra - 1)); }
    if (z.key === 'ArrowDown' || z.key === 'PageDown') { z.preventDefault(); opcje.naPietro(Math.max(aktywne - 1, 0)); }
  });

  const obserwator = new ResizeObserver(() => {
    const szer = pojemnik.clientWidth, wys = pojemnik.clientHeight;
    if (!szer || !wys) return;
    renderer.setSize(szer, wys);
    etykiety.setSize(szer, wys);
    kamera.aspect = szer / wys;
    kamera.updateProjectionMatrix();
  });
  obserwator.observe(pojemnik);

  const krok = new THREE.Vector3();
  let ramka = 0;
  function rysuj() {
    ramka = requestAnimationFrame(rysuj);
    if (animuj) {
      krok.subVectors(cel, sterowanie.target).multiplyScalar(0.1);
      sterowanie.target.add(krok);
      kamera.position.add(krok);
      if (krok.lengthSq() < 1e-5) animuj = false;
    }
    sterowanie.update();
    // Z daleka numery sal zasłaniałyby się nawzajem, więc widać je dopiero po przybliżeniu.
    etykiety.domElement.classList.toggle('daleko', kamera.position.distanceTo(sterowanie.target) > 120);
    renderer.render(scena, kamera);
    etykiety.render(scena, kamera);
  }

  pokazPietra();
  odswiezStan();
  if (wybrana) zaznacz(wybrana);
  rysuj();

  function zniszcz() {
    cancelAnimationFrame(ramka);
    obserwator.disconnect();
    sterowanie.dispose();
    scena.traverse((obiekt) => {
      if (obiekt.geometry) obiekt.geometry.dispose();
      if (obiekt.material) [].concat(obiekt.material).forEach((mat) => mat.dispose());
    });
    renderer.dispose();
    plotno.remove();
    etykiety.domElement.remove();
    dymek.remove();
  }

  return { ustawPietro, zaznacz, odswiezStan, zniszcz };
}
