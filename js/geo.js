// 오헿 · 내 위치, 주변 기운 명소(OpenStreetMap), Leaflet 지도
(function () {
  const R = 6371000, rad = Math.PI / 180;
  const meters = (a, b) => {
    const dl = (b[0] - a[0]) * rad, dn = (b[1] - a[1]) * rad;
    const q = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dn / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(q));
  };

  // OpenStreetMap 태그 → 오행 (오헿 자체 기준)
  // 0 나무: 공원·정원·숲 / 1 불: 전망대·광장 / 2 흙: 절·옛터 / 3 쇠: 궁·성곽·바위산 / 4 물: 강·호수·하천·분수
  function classify(t) {
    if (t.natural === 'water' || /^(river|stream|canal)$/.test(t.waterway || '') || t.amenity === 'fountain') return 4;
    if (/^(park|garden|nature_reserve)$/.test(t.leisure || '') || t.landuse === 'forest' || t.natural === 'wood') return 0;
    if (t.amenity === 'place_of_worship' && t.religion === 'buddhist') return 2;
    if (/^(archaeological_site|tomb)$/.test(t.historic || '')) return 2;
    if (/^(castle|palace|city_gate|fort)$/.test(t.historic || '') || /^(peak|rock|cliff)$/.test(t.natural || '')) return 3;
    if (t.tourism === 'viewpoint' || t.place === 'square' || (t.man_made === 'tower' && t['tower:type'] === 'observation')) return 1;
    return -1;
  }

  function query(lat, lng, r) {
    const a = `(around:${r},${lat},${lng})`;
    const bb = `${(lat - r / 111000).toFixed(5)},${(lng - r / 88000).toFixed(5)},${(lat + r / 111000).toFixed(5)},${(lng + r / 88000).toFixed(5)}`;
    return `[out:json][timeout:25];(
nwr["name"]["natural"="water"]${a};
nwr["amenity"="fountain"]${a};
nwr["name"]["leisure"~"^(park|garden|nature_reserve)$"]${a};
nwr["name"]["landuse"="forest"]${a};
nwr["name"]["amenity"="place_of_worship"]["religion"="buddhist"]${a};
nwr["name"]["historic"~"^(archaeological_site|tomb|castle|palace|city_gate|fort)$"]${a};
node["name"]["natural"~"^(peak|rock|cliff)$"]${a};
nwr["name"]["tourism"="viewpoint"]${a};
nwr["name"]["place"="square"]${a};
nwr["man_made"="tower"]["tower:type"="observation"]${a};
)->.a;.a out tags center;
way["name"]["waterway"~"^(river|stream|canal)$"]${a}->.w;.w out tags geom(${bb});`;
  }
  // 공개 Overpass 서버는 붐비면 502/504를 돌려준다 → 간격을 늘려 가며 다시 묻는다
  const ENDPOINT = 'https://overpass-api.de/api/interpreter';
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  async function ask(q, tries = 3, ms = 30000) {
    let last, delay = 1500;
    for (let i = 0; i < tries; i++) {
      try {
        const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), ms);
        const res = await fetch(ENDPOINT, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
        clearTimeout(tm);
        const txt = await res.text();
        if (res.ok && txt.trim().charAt(0) === '{') return JSON.parse(txt);
        last = new Error('overpass ' + res.status);
        if (res.status !== 429 && res.status < 500) break;
      } catch (e) { last = e; }
      await wait(delay); delay *= 2;
    }
    throw last;
  }

  // 요소에서 내 위치와 가장 가까운 점
  function nearestPoint(el, me) {
    const pts = [];
    if (el.type === 'node') pts.push([el.lat, el.lon]);
    if (el.center) pts.push([el.center.lat, el.center.lon]);
    (el.geometry || []).forEach(g => g && pts.push([g.lat, g.lon]));
    (el.members || []).forEach(m => (m.geometry || []).forEach(g => g && pts.push([g.lat, g.lon])));
    let best = null, bd = 1e12;
    for (const p of pts) { const d = meters(me, p); if (d < bd) { bd = d; best = p; } }
    return best;
  }

  function collect(items, me) {
    const seen = {};
    for (const it of items) {
      const k = it.e + ':' + it.n, d = meters(me, [it.lat, it.lng]);
      if (seen[k] && seen[k].d <= d) continue;
      seen[k] = Object.assign({}, it, { d });
    }
    return Object.values(seen).sort((a, b) => a.d - b.d).slice(0, 80).map(({ n, e, lat, lng }) => ({ n, e, lat: +lat.toFixed(6), lng: +lng.toFixed(6) }));
  }

  // 1순위: Overpass (모양까지 받아 가장 가까운 지점을 고름). 붐비면 7초 만에 포기
  async function fromOverpass(lat, lng, r) {
    const data = await ask(query(lat, lng, r), 1, 7000);
    const me = [lat, lng], items = [];
    for (const el of data.elements || []) {
      const t = el.tags || {}, e = classify(t);
      if (e < 0) continue;
      const p = nearestPoint(el, me);
      if (!p) continue;
      items.push({ n: t['name:ko'] || t.name || (e === 4 ? '분수' : '전망대'), e, lat: p[0], lng: p[1] });
    }
    return collect(items, me);
  }

  // 2순위: Nominatim 분류 검색 (영어 분류어 + 지도 범위 제한). 초당 1회 규칙을 지키려고 하나씩 묻는다
  const PHRASES = [['park', 'garden', 'forest'], ['viewpoint'], ['place of worship', 'archaeological site'], ['castle', 'peak'], ['water', 'river', 'stream', 'fountain']];
  async function nomi(q, lat, lng, r) {
    const dy = r / 111000, dx = r / 88000;
    const u = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=40&bounded=1&extratags=1&accept-language=ko&viewbox=' +
      [(lng - dx).toFixed(4), (lat + dy).toFixed(4), (lng + dx).toFixed(4), (lat - dy).toFixed(4)].join(',') + '&q=' + encodeURIComponent(q);
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 8000);
    try { const res = await fetch(u, { signal: ctl.signal }); return res.ok ? await res.json() : []; }
    catch (e) { return []; } finally { clearTimeout(tm); }
  }
  async function fromNominatim(lat, lng, r, order, onPartial) {
    const me = [lat, lng], items = [];
    let asked = 0, got = 0;
    for (const e of order) {
      for (const q of PHRASES[e]) {
        if (asked++) await wait(1100);
        const rows = await nomi(q, lat, lng, r);
        got += rows.length ? 1 : 0;
        for (const x of rows) {
          const t = Object.assign({}, x.extratags || {}, { [x.category]: x.type });
          const ee = classify(t);
          if (ee < 0 || !x.name) continue;
          items.push({ n: x.name, e: ee, lat: +x.lat, lng: +x.lon });
        }
      }
      if (onPartial && items.length) onPartial(collect(items, me));
    }
    if (!got && !items.length) throw new Error('nominatim empty');
    return collect(items, me);
  }

  // opts.first: 먼저 찾을 기운, opts.only: 이 기운들만, opts.onPartial: 찾는 대로 먼저 알려 줌
  async function findPlaces(lat, lng, r, opts) {
    opts = opts || {};
    const only = opts.only || [0, 1, 2, 3, 4];
    const key = 'ohaeng-places2:' + lat.toFixed(3) + ',' + lng.toFixed(3) + ':' + r + ':' + only.join('');
    try {
      const c = JSON.parse(localStorage.getItem(key) || 'null');
      if (c && Date.now() - c.t < 12 * 3600e3) return c.v;
    } catch (e) {}
    let v;
    try { v = (await fromOverpass(lat, lng, r)).filter(p => only.includes(p.e)); }
    catch (e) {
      const order = only.slice().sort((a, b) => (b === opts.first) - (a === opts.first));
      v = await fromNominatim(lat, lng, r, order, opts.onPartial);
    }
    try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), v })); } catch (e) {}
    return v;
  }

  // ---------- Leaflet ----------
  const COLORS = ['#7BC67B', '#F2776B', '#F2C14E', '#B8BEC6', '#4AA8F0'];
  const orbIcon = (e, big, label) => L.divIcon({
    className: 'lf-orb', iconSize: [0, 0],
    html: `<div class="glow" style="position:absolute;left:-${big ? 18 : 11}px;top:-${big ? 18 : 11}px;width:${big ? 36 : 22}px;height:${big ? 36 : 22}px;border-radius:50%;background:radial-gradient(circle,#fff 0 18%,${COLORS[e]} 46%,rgba(255,255,255,0) 72%);box-shadow:0 0 16px 5px ${COLORS[e]}88"></div>` +
      (label ? `<span style="position:absolute;left:-70px;top:${big ? 18 : 11}px;width:140px;text-align:center;font-size:11px;color:#33363B;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 3px #fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${label}</span>` : '')
  });
  const spiritIcon = (src, anim, scale, talk) => L.divIcon({
    className: 'lf-me', iconSize: [0, 0],
    html: `<div style="position:absolute;left:-15px;top:-5px;width:30px;height:10px;border-radius:50%;background:rgba(60,50,40,.18)"></div>` +
      `<div class="${anim}" style="position:absolute;left:-34px;top:-58px;width:68px;height:62px"><img src="${src}" alt="" style="width:68px;height:62px;transform:scale(${scale});transform-origin:50% 100%;transition:transform .5s"></div>` +
      `<div style="position:absolute;left:-90px;top:-96px;width:180px;display:flex;justify-content:center"><span style="padding:5px 10px;border-radius:12px;background:#fff;border:1px solid #E7E4DD;font-size:12px;white-space:nowrap;font-family:'Gowun Dodum',sans-serif">${talk}</span></div>`
  });

  function tiles(map) {
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'base-tiles', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
  }

  const MainMap = {
    map: null, el: null, me: null, tgt: null, ring: null, line: null, orbs: null, sig: '', meSig: '', fitSig: '',
    sync(el, v) {
      if (!el) { if (this.map) { this.map.remove(); this.map = null; this.el = null; } return; }
      if (this.el !== el) {
        if (this.map) this.map.remove();
        this.el = el; this.sig = this.meSig = this.fitSig = '';
        this.map = L.map(el, { zoomControl: false, attributionControl: true }).setView(v.center, 15);
        this.map.attributionControl.setPrefix(false);
        tiles(this.map);
        this.orbs = L.layerGroup().addTo(this.map);
      }
      const m = this.map;
      // 명소 구슬
      const sig = v.places.length + ':' + (v.target ? v.target.n : '') + ':' + v.spE;
      if (sig !== this.sig) {
        this.sig = sig; this.orbs.clearLayers();
        v.places.forEach(p => {
          const isT = v.target && p.n === v.target.n && p.e === v.target.e;
          L.marker([p.lat, p.lng], { icon: orbIcon(p.e, isT || p.e === v.spE, (isT || p.e === v.spE) ? p.n : ''), interactive: false, zIndexOffset: isT ? 500 : 0 }).addTo(this.orbs);
        });
        if (this.ring) { this.ring.remove(); this.ring = null; }
        if (v.target) this.ring = L.circle([v.target.lat, v.target.lng], { radius: v.radius, color: COLORS[v.spE], weight: 1.5, dashArray: '4 6', fillColor: COLORS[v.spE], fillOpacity: .08, interactive: false }).addTo(m);
      }
      // 나(정령)
      if (v.pos) {
        const meSig = v.marker + v.anim + v.mscale + v.talk;
        if (!this.me) this.me = L.marker(v.pos, { icon: spiritIcon(v.marker, v.anim, v.mscale, v.talk), interactive: false, zIndexOffset: 1000 }).addTo(m);
        else this.me.setLatLng(v.pos);
        if (meSig !== this.meSig) { this.meSig = meSig; this.me.setIcon(spiritIcon(v.marker, v.anim, v.mscale, v.talk)); }
      }
      // 길 안내 선
      if (this.line) { this.line.remove(); this.line = null; }
      if (v.pos && v.target) this.line = L.polyline([v.pos, [v.target.lat, v.target.lng]], { color: COLORS[v.spE], weight: 4, dashArray: '1 10', lineCap: 'round', interactive: false }).addTo(m);
      // 화면 맞추기 (상태가 바뀔 때만)
      const fitSig = v.walk + ':' + (v.target ? v.target.n : '') + ':' + (v.pos ? 1 : 0);
      if (fitSig !== this.fitSig && v.pos) {
        this.fitSig = fitSig;
        if (v.target && v.walk !== 'staying' && v.walk !== 'done') m.fitBounds(L.latLngBounds([v.pos, [v.target.lat, v.target.lng]]), { paddingTopLeft: [40, 120], paddingBottomRight: [40, 240], maxZoom: 17 });
        else m.setView(v.target && v.walk !== 'idle' ? [v.target.lat, v.target.lng] : v.pos, 17);
      } else if (v.follow && v.pos) m.panTo(v.pos, { animate: true });
    },
    recenter(pos) { if (this.map && pos) this.map.setView(pos, 16); }
  };

  const DiaryMap = {
    map: null, el: null, sig: '',
    sync(el, rec, src, color) {
      if (!el || !rec) { if (this.map) { this.map.remove(); this.map = null; this.el = null; } return; }
      const sig = rec.startAt + ':' + rec.tgt.n;
      if (this.el === el && this.sig === sig) return;
      if (this.map) this.map.remove();
      this.el = el; this.sig = sig;
      const m = this.map = L.map(el, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false, attributionControl: true, zoomSnap: 0.25 });
      m.attributionControl.setPrefix(false);
      tiles(m);
      const a = rec.start, b = [rec.tgt.lat, rec.tgt.lng];
      L.polyline([a, b], { color, weight: 4, dashArray: '2 8', lineCap: 'round' }).addTo(m);
      L.circleMarker(a, { radius: 6, color: '#33363B', weight: 2, fillColor: '#fff', fillOpacity: 1 }).addTo(m);
      L.marker(b, { icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<img src="${src}" alt="" class="squish" style="position:absolute;left:-20px;top:-36px;width:40px;height:37px">` }) }).addTo(m);
      const fit = () => { if (this.map !== m) return; m.invalidateSize(false); m.fitBounds(L.latLngBounds([a, b]), { paddingTopLeft: [30, 34], paddingBottomRight: [30, 12], maxZoom: 17, animate: false }); };
      fit(); setTimeout(fit, 60); setTimeout(fit, 400);
    }
  };

  window.Geo = { meters, findPlaces, MainMap, DiaryMap };
})();
