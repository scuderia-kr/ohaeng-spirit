// 오헿 · 화면 로직 (사주는 간이 계산: 절기 평균 날짜, 시간 32분 보정 · 재미로 봐주세요)
const STORE = 'ohaeng-spirit-v1';
const todayKey = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function loadProfile() { try { const v = JSON.parse(localStorage.getItem(STORE) || 'null'); return v && v.birth ? v : null; } catch (e) { return null; } }
function ordinalKo(n) {
  if (n > 99) return String(n);
  const T = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'], O = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
  const t = Math.floor(n / 10), o = n % 10;
  if (n === 1) return '첫';
  if (n === 20) return '스무';
  return T[t] + O[o];
}
class Component {
  constructor(p) {
    this.props = p || {};
    const st = (p && p.start) || 'intro';
    const inApp = ['home', 'diary', 'map', 'saju'].indexOf(st) >= 0;
    const saved = loadProfile();
    const today = todayKey();
    let walk = 'idle', stay = 0;
    if (saved && saved.walkDay === today) { walk = saved.walk || 'idle'; stay = saved.stay || 0; }
    if (saved && saved.doneDay === today && saved.goal !== 'saju') { walk = 'done'; stay = 15; }
    if (saved && saved.walkDay !== today && saved.goal === 'saju') saved.goal = 'feed';
    this.state = {
      screen: saved ? 'app' : (inApp ? 'app' : st), tab: inApp ? st : 'home',
      nick: '', birth: '1995-06-15', time: '12:00', unknown: false, gender: 'F', since: today, doneDay: '', rec: null, walkDay: '', tgt: null, goal: 'feed', sajuOpen: false, sajuAt: null,
      ...(saved || {}),
      walk, stay, toast: '',
      pos: null, acc: 0, geo: 'idle', approx: false, places: [], placesState: 'idle', demo: false, demoPos: null
    };
    if (this.state.walk === 'walking' || this.state.walk === 'staying') setTimeout(() => this.runTimer(), 0);
  }
  showToast(t) { clearTimeout(this.tt); this.setState({ toast: t }); this.tt = setTimeout(() => this.setState({ toast: '' }), 2800); }
  // 내 위치: 앱 화면에 들어오면 한 번 권한을 묻고, 화면이 켜져 있는 동안 따라간다
  initGeo() {
    if (this.geoStarted) return;
    this.geoStarted = true;
    if (!navigator.geolocation) { this.setState({ geo: 'error' }); return; }
    this.setState({ geo: 'asking' });
    this.watch = navigator.geolocation.watchPosition((p) => {
      const pos = [p.coords.latitude, p.coords.longitude];
      const first = !this.state.pos || this.state.approx;
      this.setState({ pos, acc: p.coords.accuracy || 0, geo: 'ok', approx: false });
      if (first || !this.placesAt || Geo.meters(this.placesAt, pos) > 700) this.loadPlaces(pos);
    }, (err) => {
      this.setState({ geo: err.code === 1 ? 'denied' : 'error' });
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  }
  useCityHall() { const pos = [37.5663, 126.9779]; this.setState({ pos, approx: true, geo: 'ok' }); this.loadPlaces(pos); }
  async loadPlaces(pos) {
    this.placesAt = pos;
    const ticket = this.placesTicket = (this.placesTicket || 0) + 1;
    const live = () => ticket === this.placesTicket;
    this.setState({ placesState: 'loading' });
    try {
      const gE = this.goalE;
      let list = await Geo.findPlaces(pos[0], pos[1], 1500, { first: gE, onPartial: (v) => { if (live()) this.setState({ places: v }); } });
      if (!live()) return;
      if (!list.some(p => p.e === this.goalE)) {
        this.setState({ places: list });
        const far = await Geo.findPlaces(pos[0], pos[1], 3500, { only: [this.goalE] });
        list = list.concat(far.filter(f => !list.some(p => p.n === f.n && p.e === f.e)));
      }
      if (live()) this.setState({ places: list, placesState: 'ok' });
    } catch (e) { if (live()) this.setState({ placesState: (this.state.places || []).length ? 'ok' : 'error' }); }
  }
  resetWalk() { clearInterval(this.tm); this.releaseWake(); const fed = this.state.doneDay === todayKey(); this.setState({ goal: 'feed', walk: fed ? 'done' : 'idle', stay: fed ? 15 : 0, demo: false, demoPos: null, toast: '' }); }
  sajuWalk() { clearInterval(this.tm); this.setState({ goal: 'saju', walk: 'idle', stay: 0, tab: 'map', screen: 'app' }); if (this.state.pos && this.placesAt) setTimeout(() => { if (!(this.state.places || []).some(p => p.e === this.goalE)) this.loadPlaces(this.state.pos); }, 50); }
  curPos() { const s = this.state; return s.demo && s.demoPos ? s.demoPos : s.pos; }
  startWalk() {
    const s = this.state;
    this.setState({ screen: 'app', tab: 'map' });
    const tgt = this.target;
    if (!tgt || !this.curPos()) return;
    const start = this.curPos();
    if (s.goal !== 'saju') this.prevWalk = null;
    this.setState({ walk: 'walking', stay: 0, tgt, walkDay: todayKey(), rec: { date: todayKey(), start, tgt, goal: s.goal, need: this.need, startAt: Date.now(), arriveAt: 0, doneAt: 0, km: +(Geo.meters(start, [tgt.lat, tgt.lng]) / 1000).toFixed(2) } });
    this.showToast(this.spName + '와 출발! 명소 안에 들어가면 ' + this.need + '분이 시작돼요');
    this.runTimer();
  }
  toggleDemo() {
    const on = !this.state.demo;
    this.setState({ demo: on, demoPos: on ? this.state.pos : null });
    this.showToast(on ? '시연 모드: 정령이 혼자 걸어가고 1초가 1분이 돼요' : '시연 모드를 껐어요. 실제 위치로 돌아와요');
  }
  runTimer() {
    clearInterval(this.tm);
    let last = Date.now();
    this.tm = setInterval(() => {
      const s = this.state, now = Date.now(), dt = now - last; last = now;
      if (s.walk !== 'walking' && s.walk !== 'staying') { clearInterval(this.tm); this.releaseWake(); return; }
      const tgt = s.tgt; if (!tgt) return;
      const T = [tgt.lat, tgt.lng];
      if (s.demo) {
        const p = s.demoPos || s.pos; if (!p) return;
        const d = Geo.meters(p, T), stepM = Math.max(25, d / 10);
        const k = d <= stepM ? 1 : stepM / d;
        this.setState({ demoPos: [p[0] + (T[0] - p[0]) * k, p[1] + (T[1] - p[1]) * k] });
      }
      const me = this.curPos(); if (!me) return;
      const inside = Geo.meters(me, T) <= this.radius;
      if (s.walk === 'walking' && inside) {
        this.setState({ walk: 'staying', rec: Object.assign({}, s.rec, { arriveAt: s.rec && s.rec.arriveAt || now }) });
        this.showToast(tgt.n + ' 도착! ' + this.need + '분만 함께 머물러요');
        this.keepAwake();
      } else if (s.walk === 'staying') {
        if (!inside) { if (!this.wasOut) this.showToast('명소에서 벗어났어요. 돌아오면 이어서 쌓여요'); this.wasOut = true; return; }
        this.wasOut = false;
        const need = this.need;
        const v = Math.min(need, s.stay + dt / 60000 * (s.demo ? 60 : 1));
        if (v >= need) {
          clearInterval(this.tm); this.releaseWake();
          const rec = Object.assign({}, s.rec, { doneAt: now });
          if (s.goal === 'saju') {
            const fed = s.doneDay === todayKey() || this.goalE === this.spE;
            this.setState({ sajuOpen: true, sajuAt: { n: tgt.n, t: now }, goal: 'feed', walk: fed ? 'done' : 'idle', stay: fed ? 15 : 0, doneDay: fed ? todayKey() : s.doneDay, rec });
            this.showToast(tgt.n + '에서 ' + need + '분! 상세 사주가 열렸어요');
          } else {
            this.setState({ stay: 15, walk: 'done', doneDay: todayKey(), rec });
            this.showToast(this.spElKo + ' 기운을 가득 채웠어요!');
          }
        } else this.setState({ stay: v });
      }
    }, 1000);
  }
  async keepAwake() { try { if (navigator.wakeLock && !this.lock) this.lock = await navigator.wakeLock.request('screen'); } catch (e) {} }
  releaseWake() { try { if (this.lock) this.lock.release(); } catch (e) {} this.lock = null; }
  afterDraw(root) {
    if (this.state.screen === 'app' && this.state.tab === 'map') this.initGeo();
    if (this.state.screen === 'app' && !this.geoStarted && this.state.tab === 'home') this.initGeo();
    Geo.MainMap.sync(root.querySelector('#lmap'), this.mapV);
    Geo.DiaryMap.sync(root.querySelector('#dmap'), this.diaryRec, this.diaryImg, this.diaryColor);
  }
  renderVals() {
    const S = this.state, P = this.props || {};
    const mod = (a, b) => ((a % b) + b) % b;
    const B = '/_blob/';
    const img = (e, x) => 'assets/sprites/' + ['wood', 'fire', 'earth', 'metal', 'water'][e] + '_' + [1, 2, 3, 5, 6][x] + '.png'; // 0 기본 1 신남 2 울음 3 놀람 4 졸림
    const EL = [
      { hz: '木', ko: '나무', name: '새싹이', c: '#7BC67B', d: '#3F7A3A', soft: '#EAF5E6', g: 'rgba(123,198,123,.5)', head: ['새싹처럼,', '천천히 자라는 날.'], color: '초록', dir: '동쪽', food: '푸른 채소', place: '숲길이나 공원', tal: ['쑥쑥 자라라!', '든든한 버팀목이 생기게'], habit: ['창가 식물에 물 주기', '공원·숲길 30분 걷기', '아침 일찍 산책하기', '초록 소품 곁에 두기'] },
      { hz: '火', ko: '불', name: '불꽃이', c: '#F2776B', d: '#B5452F', soft: '#FDECE8', g: 'rgba(242,119,107,.5)', head: ['불씨처럼,', '천천히 데워지는 날.'], color: '주황', dir: '남쪽', food: '따뜻한 국물', place: '햇살 좋은 언덕', tal: ['볕 들어라!', '몸도 마음도 따끈따끈'], habit: ['아침 햇볕 10분 쬐기', '좋아하는 사람과 따뜻한 식사', '더운 날엔 그늘에서 쉬기', '따뜻한 차와 반신욕'] },
      { hz: '土', ko: '흙', name: '몽돌이', c: '#F2C14E', d: '#8F6A1E', soft: '#FBF2DC', g: 'rgba(232,184,74,.5)', head: ['흙처럼,', '천천히 다져지는 날.'], color: '노랑', dir: '가운데', food: '고구마·감자', place: '오래된 절이나 흙길', tal: ['든든해져라!', '흔들려도 안 무너지게'], habit: ['같은 시간에 밥 먹기', '방 한 칸 정리하기', '흙길 맨발로 걷기', '뿌리채소 챙겨 먹기'] },
      { hz: '金', ko: '쇠', name: '반짝이', c: '#B8BEC6', d: '#5A6370', soft: '#EEF0F3', g: 'rgba(169,177,188,.7)', head: ['보석처럼,', '천천히 빛나는 날.'], color: '흰색', dir: '서쪽', food: '배·무 같은 흰 음식', place: '궁궐 돌담이나 바위산', tal: ['돈 들어와라!', '통장이 반짝반짝'], habit: ['하루 일정 세 줄로 정리', '안 쓰는 물건 하나 비우기', '흰 옷으로 가볍게', '단단한 루틴 지키기'] },
      { hz: '水', ko: '물', name: '방울이', c: '#4AA8F0', d: '#2F78C4', soft: '#EAF3FC', g: 'rgba(74,168,240,.5)', head: ['물처럼,', '천천히 채워지는 날.'], color: '파랑', dir: '북쪽', food: '미역·검은콩', place: '강이나 물길 옆', tal: ['술술 풀려라!', '막힌 일이 물 흐르듯'], habit: ['물 여섯 잔 마시기', '강·호숫가 걷기', '찬물 세수로 정신 깨우기', '푹 자고 일찍 쉬기'] }
    ];
    const HZ = '甲乙丙丁戊己庚辛壬癸', BHZ = '子丑寅卯辰巳午未申酉戌亥';
    const STEM = [['갑', '큰 나무'], ['을', '풀·덩굴'], ['병', '태양'], ['정', '촛불'], ['무', '큰 산'], ['기', '논밭 흙'], ['경', '바위·쇠'], ['신', '보석'], ['임', '큰 강물'], ['계', '빗물']];
    const BR = [['자', '쥐·한겨울'], ['축', '소·한겨울'], ['인', '호랑이·초봄'], ['묘', '토끼·봄'], ['진', '용·늦봄'], ['사', '뱀·초여름'], ['오', '말·한여름'], ['미', '양·늦여름'], ['신', '원숭이·초가을'], ['유', '닭·가을'], ['술', '개·늦가을'], ['해', '돼지·초겨울']];
    const BE = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
    const BOWL = ['곧게 자라는 큰 나무 같은 그릇이에요. 한번 정하면 쭉 밀고 가는 힘이 있어요.', '어디든 감고 오르는 덩굴 같은 그릇이에요. 부드럽지만 끈질겨요.', '모두를 비추는 태양 같은 그릇이에요. 밝고 솔직해서 사람들이 모여요.', '어둠을 밝히는 촛불 같은 그릇이에요. 섬세하고 따뜻하게 챙겨요.', '든든한 큰 산 같은 그릇이에요. 묵직하게 버티며 믿음을 줘요.', '씨앗을 품는 논밭 같은 그릇이에요. 차분히 키워내는 힘이 있어요.', '단단한 바위 같은 그릇이에요. 결단이 빠르고 의리가 있어요.', '반짝이는 보석 같은 그릇이에요. 기준이 높고 세련됐어요.', '넓게 흐르는 큰 강 같은 그릇이에요. 생각이 크고 품이 넓어요.', '촉촉한 빗물 같은 그릇이에요. 눈치가 빠르고 마음이 깊어요.'];
    const MB = [0, 6, 4, 6, 5, 6, 6, 7, 8, 8, 8, 7, 7];

    // ---------- 사주 계산 (간이: 절기는 평균 날짜, 시간은 동경 135도 기준 32분 보정) ----------
    let [y, m, d] = String(S.birth || '1992-11-20').split('-').map(Number);
    if (!y || !m || !d) { y = 1992; m = 11; d = 20; }
    const known = !S.unknown;
    let [th, tm] = String(S.time || '01:10').split(':').map(Number);
    if (isNaN(th)) th = 8; if (isNaN(tm)) tm = 0;
    let mins = th * 60 + tm - 32, dayShift = 0;
    if (mins < 0) { mins += 1440; dayShift = -1; }
    if (mins >= 1380) dayShift += 1; // 23시 이후는 다음 날 자시로 봄
    const hb = Math.floor(((mins + 60) % 1440) / 120);
    const n = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2000, 0, 1)) / 864e5) + (known ? dayShift : 0);
    const ds = mod(4 + n, 10), db = mod(6 + n, 12);
    const yy = (m < 2 || (m === 2 && d < 4)) ? y - 1 : y;
    const ys = mod(yy - 4, 10), yb = mod(yy - 4, 12);
    let mm = d < MB[m] ? m - 1 : m; if (mm === 0) mm = 12;
    const mb = mm % 12, ms = mod((ys % 5) * 2 + 2 + mod(mb - 2, 12), 10);
    const hs = known ? mod((ds % 5) * 2 + hb, 10) : -1;
    const cnt = [0, 0, 0, 0, 0];
    [ys, ms, ds].forEach(s => cnt[Math.floor(s / 2)]++); [yb, mb, db].forEach(b => cnt[BE[b]]++);
    if (known) { cnt[Math.floor(hs / 2)]++; cnt[BE[hb]]++; }
    const total = known ? 8 : 6;
    const dmE = Math.floor(ds / 2);
    const mx = Math.max(...cnt), mn = Math.min(...cnt);
    const spE = cnt[dmE] === mx ? dmE : cnt.indexOf(mx);
    let lackE = cnt.indexOf(mn); if (lackE === spE) lackE = (spE + 2) % 5;
    const sp = EL[spE], lack = EL[lackE];
    const support = cnt[dmE] + cnt[(dmE + 4) % 5];
    const strong = support * 2 >= total;
    const winter = [11, 0, 1].indexOf(mb) >= 0, summer = [5, 6, 7].indexOf(mb) >= 0;
    const temp = winter && cnt[1] <= 1 ? 'cold' : summer && cnt[4] <= 1 ? 'hot' : 'mild';
    let yong;
    if (temp === 'cold') yong = 1;
    else if (temp === 'hot') yong = 4;
    else {
      const cand = strong ? [(dmE + 1) % 5, (dmE + 2) % 5] : [(dmE + 4) % 5, dmE];
      yong = cnt[cand[0]] <= cnt[cand[1]] ? cand[0] : cand[1];
    }
    const hee = (yong + 4) % 5, gi = (yong + 3) % 5;
    // 대운
    const male = S.gender === 'M', yang = ys % 2 === 0, fwd = (yang && male) || (!yang && !male);
    const dt = (Y, M, D) => Date.UTC(Y, M - 1, D);
    const birthT = dt(y, m, d);
    let jq;
    if (fwd) { jq = d < MB[m] ? dt(y, m, MB[m]) : (m === 12 ? dt(y + 1, 1, MB[1]) : dt(y, m + 1, MB[m + 1])); }
    else { jq = d >= MB[m] ? dt(y, m, MB[m]) : (m === 1 ? dt(y - 1, 12, MB[12]) : dt(y, m - 1, MB[m - 1])); }
    const startAge = Math.max(1, Math.min(10, Math.round(Math.abs(jq - birthT) / 864e5 / 3)));
    const now = new Date();
    const age = now.getFullYear() - y - ((now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) ? 1 : 0);
    const daeun = [];
    for (let i = 1; i <= 8; i++) {
      const s = mod(ms + (fwd ? i : -i), 10), b = mod(mb + (fwd ? i : -i), 12), a = startAge + (i - 1) * 10;
      const good = Math.floor(s / 2) === yong || BE[b] === yong || Math.floor(s / 2) === hee;
      const bad = Math.floor(s / 2) === gi && BE[b] === gi;
      daeun.push({ bg: (age >= a && age < a + 10) ? '#F3F1EC' : '#FFFFFF', bd: (age >= a && age < a + 10) ? '1.5px solid #33363B' : '1px solid #E7E4DD', a: a + '세', hz: HZ[s] + BHZ[b], ko: STEM[s][0] + BR[b][0], cur: age >= a && age < a + 10, tc: good ? '#3F8F4E' : bad ? '#C0392B' : '#33363B', tag: good ? '도움' : bad ? '조심' : '' });
    }
    const yearLuck = (Y) => {
      const s = mod(Y - 4, 10), b = mod(Y - 4, 12);
      let sc = 3;
      [Math.floor(s / 2), BE[b]].forEach(e => { if (e === yong || e === hee) sc++; if (e === gi) sc--; });
      sc = Math.max(1, Math.min(5, sc));
      return { y: Y + '년', hz: HZ[s] + BHZ[b], ko: STEM[s][0] + BR[b][0], el: EL[Math.floor(s / 2)].ko + '·' + EL[BE[b]].ko, stars: '★★★★★'.slice(0, sc) + '☆☆☆☆☆'.slice(0, 5 - sc), line: sc >= 4 ? '움직이면 잘 풀리는 해' : sc <= 2 ? '속도를 줄이고 지키는 해' : '차근차근 쌓아가는 해', tc: sc >= 4 ? '#3F8F4E' : sc <= 2 ? '#C0392B' : '#33363B' };
    };
    const ny = now.getFullYear();
    // ---------- 오늘 ----------
    const dayIdx = (dd) => Math.round((Date.UTC(dd.getFullYear(), dd.getMonth(), dd.getDate()) - Date.UTC(2000, 0, 1)) / 864e5);
    const tn = dayIdx(now), ts = mod(4 + tn, 10), tb = mod(6 + tn, 12), te = Math.floor(ts / 2);
    const relSize = (e) => (e + 2) % 5 === spE ? 0.66 : (spE + 1) % 5 === e ? 0.84 : (spE + 2) % 5 === e ? 0.92 : 1;
    const walkDone = S.walk === 'done';
    const hungryBase = P.hungry != null ? P.hungry : (relSize(te) < 1 && BE[tb] !== spE);
    const hungry = hungryBase && !walkDone;
    const base = hungryBase ? relSize(te) : 1;
    const size = walkDone ? 1 : S.walk === 'staying' && S.goal !== 'saju' ? base + (1 - base) * Math.min(1, S.stay / 15) : base;
    const pct = Math.round(size * 100);
    const week = [];
    for (let i = 6; i >= 0; i--) {
      const dd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const e = Math.floor(mod(4 + dayIdx(dd), 10) / 2);
      week.push({ v: i === 0 ? size : (i === 1 ? 1 : relSize(e)), day: '일월화수목금토'[dd.getDay()], today: i === 0 });
    }
    const diff = Math.round((size - week[5].v) * 100);
    const sizeLine = diff < 0 ? '어제보다 ' + (-diff) + '% 작아졌어요' : diff > 0 ? '어제보다 ' + diff + '% 커졌어요' : '어제와 같은 크기예요';
    const REL = te === dmE ? ['내 편이 많은 날', '비슷한 기운이 모여요. 혼자 끙끙대지 말고 친구에게 먼저 말을 걸어 보세요.']
      : te === (dmE + 1) % 5 ? ['표현이 잘 통하는 날', '마음속 말을 꺼내기 좋은 날이에요. 짧은 메모라도 남겨 보세요.']
      : te === (dmE + 2) % 5 ? ['작은 결실을 챙기는 날', '미뤄둔 일을 하나 끝내면 뿌듯함이 커지는 날이에요.']
      : dmE === (te + 2) % 5 ? ['차분히 정리하는 날', '조금 빠듯하게 느껴질 수 있어요. 한 박자 쉬고 순서대로 해요.']
      : ['도움을 받는 날', '누군가의 한마디가 힘이 되는 날이에요. 고마움을 표현해 보세요.'];
    const fortuneText = hungry ? REL[1] + ' ' + sp.ko + ' 기운이 있는 곳에서 15분이면 ' + sp.name + '가 다시 동글동글해져요.' : walkDone ? '같이 걸어줘서 ' + sp.name + '가 원래 크기로 돌아왔어요. ' + REL[1] : REL[1];
    const tv = cnt.map((c, i) => c + (i === te ? 1.5 : 0) + (i === BE[tb] ? 1.5 : 0) + 0.4);
    const tvSum = tv.reduce((a, b) => a + b, 0);
    const lowT = tv.indexOf(Math.min(...tv));
    let sx = 24;
    const seg = EL.map((e, i) => { const w = Math.round(342 * tv[i] / tvSum); const o = { x: sx, w: w - 3, c: e.c, t: e.ko, tc: i === lowT ? e.d : '#8A8F96', fw: i === lowT ? 700 : 400 }; sx += w; return o; });
    // 홈 그림 위치
    const FW = 176, FH = Math.round(FW * 161 / 176), CW = Math.round(FW * size), CH = Math.round(CW * 161 / 176), BOT = 410;
    const arcEls = [0, 1, 2, 3, 4].filter(i => i !== spE);
    const arc = arcEls.map((e, j) => { const a = [198, 236, 304, 342][j] * Math.PI / 180; return { x: Math.round(195 + 122 * Math.cos(a) - 7), y: Math.round(360 + 122 * Math.sin(a) - 7), c: EL[e].c, g: EL[e].g, dl: (j * 0.6).toFixed(1) }; });
    const wdots = week.map((w, i) => { const dd = Math.round(26 * w.v); return { x: 62 + i * 40 + 15 - Math.floor(dd / 2), y: 486 - dd, d: dd, lx: 62 + i * 40, t: w.day, bg: w.today ? sp.soft : '#DCE6EE', bd: w.today ? '1.6px solid ' + sp.c : '0', tc: w.today ? sp.d : '#8A8F96', fw: w.today ? 700 : 400 }; });
    // ---------- 지도 (실제 위치) ----------
    this.spE = spE; this.spName = sp.name; this.spElKo = sp.ko;
    const me = S.demo && S.demoPos ? S.demoPos : S.pos;
    const radius = Math.round(Math.max(50, Math.min(90, (S.acc || 0) * 0.8)));
    this.radius = radius;
    const forSaju = S.goal === 'saju', gE = forSaju ? yong : spE, gEl = EL[gE], need = forSaju ? 30 : 15;
    this.goalE = gE; this.need = need; this.yongE = yong;
    const near = (S.places || []).filter(p => p.e === gE).map(p => Object.assign({}, p, { dm: me ? Geo.meters(me, [p.lat, p.lng]) : 0 })).sort((a, b) => a.dm - b.dm);
    const tgt = (S.walk !== 'idle' && S.tgt) ? S.tgt : (near[0] || null);
    this.target = tgt;
    const distM = me && tgt ? Geo.meters(me, [tgt.lat, tgt.lng]) : 0;
    const dist = distM / 1000, walkMin = Math.max(1, Math.round(dist / 4 * 60));
    const fmtD = distM < 1000 ? Math.round(distM) + 'm' : dist.toFixed(1) + 'km';
    const staying = S.walk === 'staying';
    const smin = Math.floor(S.stay), ssec = Math.floor((S.stay - smin) * 60), mmss = (a, b) => String(a).padStart(2, '0') + ':' + String(b).padStart(2, '0');
    const demoTxt = S.demo ? '시연 모드 끄기' : '시연 모드';
    let sheet;
    const none = { pct: 0, left: '', right: '', btn: '', act: null, link: '', linkAct: null };
    if (!me && S.geo === 'denied') sheet = Object.assign({}, none, { kicker: '위치 권한이 꺼져 있어요', title: '브라우저 설정에서 위치를 허용해 주세요', side: '', left: '허용하지 않으면 서울시청 기준으로 보여드려요', btn: '서울시청 기준으로 둘러보기', act: () => this.useCityHall() });
    else if (!me && S.geo === 'error') sheet = Object.assign({}, none, { kicker: '위치를 찾지 못했어요', title: '잠시 뒤 다시 시도해 주세요', side: '', btn: '서울시청 기준으로 둘러보기', act: () => this.useCityHall() });
    else if (!me) sheet = Object.assign({}, none, { kicker: '내 위치 확인 중', title: '위치 권한을 물어보면 허용해 주세요', side: '', left: '산책할 명소를 내 주변에서 찾아요' });
    else if (S.placesState === 'loading' && !tgt) sheet = Object.assign({}, none, { kicker: '주변 기운 명소를 찾는 중', title: gEl.ko + ' 기운이 있는 곳을 살펴보고 있어요', left: '처음엔 10초쯤 걸릴 수 있어요', side: '' });
    else if (S.placesState === 'error' && !tgt) sheet = Object.assign({}, none, { kicker: '명소를 불러오지 못했어요', title: '잠시 뒤 다시 시도해 주세요', side: '', btn: '다시 찾기', act: () => this.loadPlaces(me) });
    else if (!tgt) sheet = Object.assign({}, none, { kicker: '근처 3.5km 안에는', title: gEl.ko + ' 기운 명소가 없어요', side: '', left: gEl.place + '을 찾아 조금 멀리 가 보세요', link: forSaju ? '돌아가기' : '', linkAct: forSaju ? () => this.resetWalk() : null });
    else if (S.walk === 'idle' && forSaju) sheet = Object.assign({}, none, { kicker: '상세 사주 열기 · 나에게 필요한 ' + gEl.ko + ' 기운', title: tgt.n, side: fmtD + ' · 걸어서 ' + walkMin + '분', left: '도착해서 30분 머물면 상세 사주가 열려요', right: '', btn: sp.name + ' 데리고 ' + gEl.ko + ' 기운 찾아가기', act: () => this.startWalk(), link: '그만두기', linkAct: () => this.resetWalk() });
    else if (S.walk === 'idle') sheet = Object.assign({}, none, { kicker: (hungry ? sp.name + '가 배고파해요 · ' : '') + '가장 가까운 ' + sp.ko + ' 기운', title: tgt.n, side: fmtD + ' · 걸어서 ' + walkMin + '분', left: '도착해서 15분 머물면 ' + sp.name + ' 회복', right: '지금 ' + pct + '%', btn: sp.name + ' 데리고 산책 가기', act: () => this.startWalk() });
    else if (S.walk === 'walking') sheet = Object.assign({}, none, { kicker: (forSaju ? '상세 사주 열러 가는 중' : '이동 중') + (S.approx ? ' · 서울시청 기준' : ''), title: tgt.n + '(으)로 가는 길', side: fmtD + ' 남음', pct: Math.max(0, Math.min(100, Math.round((1 - distM / Math.max(1, (S.rec && S.rec.km || dist) * 1000)) * 100))), left: '점선 원 안에 들어가면 ' + need + '분이 시작돼요', link: demoTxt, linkAct: () => this.toggleDemo() });
    else if (staying) sheet = Object.assign({}, none, { kicker: tgt.n + '에 머무는 중', title: forSaju ? gEl.ko + ' 기운으로 사주 여는 중' : sp.ko + ' 기운 채우는 중', side: forSaju ? Math.round(S.stay / need * 100) + '%' : '크기 ' + pct + '%', pct: Math.round(S.stay / need * 100), left: mmss(smin, ssec) + ' / ' + need + ':00' + (distM > radius ? ' · 원 밖이라 멈춤' : ''), link: demoTxt, linkAct: () => this.toggleDemo() });
    else sheet = Object.assign({}, none, { kicker: '충전 완료', title: sp.name + '가 원래 크기로!', side: '크기 100%', pct: 100, left: tgt.n + '에서 15분', right: '15:00 / 15:00', btn: S.sajuOpen ? '오늘 산책 일기 보기' : '상세 사주 열러 가기 (30분)', act: () => S.sajuOpen ? this.setState({ tab: 'diary' }) : this.sajuWalk() });
    const talk = !me ? '어디 있어요?' : S.walk === 'idle' ? (hungry ? '배고파요… ' + sp.ko + ' 기운!' : '산책 갈까요?') : S.walk === 'walking' ? '같이 가요!' : staying ? (distM > radius ? '여기서 멀어졌어요…' : forSaju ? gEl.ko + ' 기운이 스며들어요' : '냠냠, ' + sp.ko + ' 기운 맛있어요') : '배불러요!';
    const marker = img(spE, walkDone || S.walk === 'walking' ? 1 : staying ? 0 : hungry ? 2 : 0);
    this.mapV = { center: me || [37.5663, 126.9779], pos: me, places: S.places || [], target: tgt, spE: gE, radius, walk: S.walk, follow: S.walk === 'walking', marker, anim: S.walk === 'walking' ? 'hop' : 'squish', mscale: (S.walk === 'walking' ? 0.8 : Math.max(0.66, size)).toFixed(2), talk };
    // ---------- 다이어리 (실제 산책 기록) ----------
    const rec = S.rec && S.rec.tgt ? S.rec : null;
    const recDone = !!(rec && rec.doneAt);
    this.diaryRec = rec; this.diaryImg = img(spE, recDone ? 1 : 0); this.diaryColor = sp.c;
    const hmT = (t) => { const d = new Date(t); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
    let diaryDate = '', timeline = [];
    if (rec) {
      const d0 = new Date(rec.startAt), di = dayIdx(d0);
      diaryDate = (d0.getMonth() + 1) + '월 ' + d0.getDate() + '일 ' + '일월화수목금토'[d0.getDay()] + ' · ' + HZ[mod(4 + di, 10)] + BHZ[mod(6 + di, 12)] + '일';
      timeline = [
        { t: hmT(rec.startAt), txt: '출발 · ' + Math.round(base * 100) + '%', src: img(spE, hungryBase ? 2 : 0), on: true },
        { t: rec.arriveAt ? hmT(rec.arriveAt) : '…', txt: rec.tgt.n + (rec.arriveAt ? ' 도착' : '(으)로 가는 중'), src: '', on: false },
        { t: rec.doneAt ? hmT(rec.doneAt) : '…', txt: rec.doneAt ? (rec.need || 15) + '분 머묾' + (rec.goal === 'saju' ? ' · 사주 열림' : ' · 100%') : (rec.need || 15) + '분 머물면 ' + (rec.goal === 'saju' ? '사주 열림' : '회복'), src: rec.doneAt ? img(spE, 1) : '', on: recDone }
      ].map((it, i) => Object.assign(it, { y: 240 + i * 56, dotBg: it.on ? sp.c : '#FBF9F3' }));
    }
    // ---------- 사주 상세 ----------
    const cell = (s, isStem) => {
      if (s < 0) return { hz: '?', rd: '모름', mean: '', c: '#C9CED6', el: '' };
      const e = isStem ? Math.floor(s / 2) : BE[s];
      const r = isStem ? STEM[s] : BR[s];
      return { hz: isStem ? HZ[s] : BHZ[s], rd: r[0], mean: r[1], c: EL[e].d, el: EL[e].ko };
    };
    const pillars = [
      { label: '태어난 시', top: cell(hs, true), bot: cell(known ? hb : -1, false), me: false },
      { label: '태어난 날', top: cell(ds, true), bot: cell(db, false), me: true },
      { label: '태어난 달', top: cell(ms, true), bot: cell(mb, false), me: false },
      { label: '태어난 해', top: cell(ys, true), bot: cell(yb, false), me: false }
    ].map(p => Object.assign(p, { lc: p.me ? '#33363B' : '#8A8F96', lw: p.me ? 700 : 400, bg: p.me ? '#F3F1EC' : '#FFFFFF', bd: p.me ? '1.5px solid #33363B' : '1px solid #E7E4DD', label: p.me ? p.label + ' · 나' : p.label }));
    const countBars = EL.map((e, i) => ({ t: e.ko + ' ' + e.hz, n: cnt[i], w: Math.round(cnt[i] / Math.max(4, mx) * 100), c: e.c, tc: i === lackE ? e.d : '#33363B' }));
    const tempTxt = temp === 'cold' ? '차가운 편이에요. 겨울에 태어나 따뜻한 불 기운이 반가워요.' : temp === 'hot' ? '따뜻한 편이에요. 여름에 태어나 시원한 물 기운이 반가워요.' : '차갑지도 뜨겁지도 않은 알맞은 편이에요.';
    const balTxt = mx - mn >= 3 ? '한쪽으로 쏠린 편이에요. ' + EL[cnt.indexOf(mx)].ko + ' 기운이 ' + mx + '개로 많아요.' : mn === 0 ? '대체로 고르지만 ' + lack.ko + ' 칸이 비어 있어요.' : '다섯 기운이 골고루 있는 편이에요.';
    const useRows = [
      { k: '가장 필요한 기운', sub: '용신', e: EL[yong], why: '나를 가장 편안하게 만드는 기운' },
      { k: '도와주는 기운', sub: '희신', e: EL[hee], why: '필요한 기운을 키워 주는 기운' },
      { k: '피하면 좋은 기운', sub: '기신', e: EL[gi], why: '필요한 기운을 눌러 버리는 기운' }
    ].map(r => ({ k: r.k, sub: r.sub, name: r.e.ko + ' ' + r.e.hz, c: r.e.c, tc: r.e.d, why: r.why, how: '색 ' + r.e.color + ' · ' + r.e.dir + ' · ' + r.e.food }));
    const Y = EL[yong];
    const habits = ['매일', '매주', '여름', '겨울'].map((t, i) => ({ t, v: Y.habit[i] }));
    // ---------- 화면 공통 ----------
    const go = (o) => () => this.setState(o);
    const TABS = [['홈', 'home', 'M4 11l8-7 8 7v9h-5v-6h-6v6H4z'], ['다이어리', 'diary', 'M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5zM12 6v13.5'], ['지도', 'map', 'M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11zM12 8.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z'], ['사주', 'saju', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3a4.5 4.5 0 0 0 0 9 4.5 4.5 0 0 1 0 9']];
    const nick = (S.nick || '').trim() || '친구';
    const dateStr = (now.getMonth() + 1) + '월 ' + now.getDate() + '일 ' + '일월화수목금토'[now.getDay()] + '요일';
    const introSp = EL.map((e, i) => { const a = (200 + i * 35) * Math.PI / 180; return { src: img(i, 4), x: Math.round(195 + 120 * Math.cos(a) - 30), y: Math.round(544 + 120 * Math.sin(a) - 28), ox: Math.round(195 + 120 * Math.cos(a) - 6), oy: Math.round(544 + 120 * Math.sin(a) - 48), c: e.c, g: e.g, dl: (i * 0.35).toFixed(2) }; });
    const revealFriends = arcEls.map((e, j) => { const a = [200, 238, 302, 340][j] * Math.PI / 180; return { src: img(e, 0), x: Math.round(195 + 140 * Math.cos(a) - 22), y: Math.round(392 + 140 * Math.sin(a) - 20), dl: (j * 0.4).toFixed(1) }; });
    const togetherN = Math.max(1, Math.round((Date.parse(todayKey()) - Date.parse(S.since || todayKey())) / 864e5) + 1);
    const sj = buildSaju({ ys, yb, ms, mb, ds, db, hs, hb, known, cnt, yong, hee, gi, strong, fwd, startAge, age, ny, mon: now.getMonth() + 1, male, lackE, spE, EL });
    const headArr = hungry ? sp.head : walkDone ? ['다시 동글동글,', '가득 채운 날.'] : ['오늘은', '기운이 넉넉한 날.'];
    return {
      isIntro: S.screen === 'intro', isForm: S.screen === 'form', isReveal: S.screen === 'reveal', isApp: S.screen === 'app',
      tHome: S.tab === 'home', tDiary: S.tab === 'diary', tMap: S.tab === 'map', tSaju: S.tab === 'saju',
      toForm: go({ screen: 'form' }), toIntro: go({ screen: 'intro' }), toReveal: go({ screen: 'reveal' }), toApp: () => this.setState({ screen: 'app', tab: 'home', since: todayKey(), walk: 'idle', stay: 0, doneDay: '', rec: null, tgt: null }), reInput: () => { clearInterval(this.tm); this.setState({ screen: 'form', walk: 'idle', stay: 0 }); },
      nick, nickRaw: S.nick, birth: S.birth, time: S.time, unknown: !!S.unknown, isF: S.gender !== 'M', isM: S.gender === 'M',
      onNick: (e) => this.setState({ nick: e.target.value }), onBirth: (e) => this.setState({ birth: e.target.value || '1992-11-20' }), onTime: (e) => this.setState({ time: e.target.value || '01:10' }),
      onUnknown: (e) => this.setState({ unknown: !!e.target.checked }), setF: go({ gender: 'F' }), setM: go({ gender: 'M' }),
      fBg: S.gender !== 'M' ? '#33363B' : '#FFFFFF', fTc: S.gender !== 'M' ? '#FFFFFF' : '#33363B', mBg: S.gender === 'M' ? '#33363B' : '#FFFFFF', mTc: S.gender === 'M' ? '#FFFFFF' : '#33363B',
      timeOp: S.unknown ? '.4' : '1',
      introSp, revealFriends,
      sp, spImg: img(spE, 0), spHappy: img(spE, 1), spCur: img(spE, walkDone ? 1 : hungry ? 2 : 0),
      spCount: cnt[spE], lack, total,
      dateStr, headA: headArr[0], headB: headArr[1],
      homeCta: hungry ? (S.walk === 'idle' ? sp.ko + ' 기운 찾아 산책 가기' : '산책 이어서 보기') : walkDone ? '오늘 산책 일기 보기' : '가볍게 산책하기',
      holes: [60, 160, 260, 360, 460, 560, 660],
      legend: EL.map(e => ({ t: e.ko, c: e.c })),
      talA: EL[yong].tal[0], talB: EL[yong].tal[1],
      chip: hungry ? sp.ko + ' 채움이 필요한 날' : '기운이 넉넉한 날',
      ghost: { x: 195 - Math.round(FW / 2), y: BOT - FH, w: FW, h: FH, ly: BOT - FH - 7 }, cur: { x: 195 - Math.round(CW / 2), y: BOT - CH, w: CW, h: CH, ly: BOT - CH - 7 },
      showCur: pct < 100, gap: FH - CH, gapY: BOT - FH + Math.round((FH - CH) / 2) - 7, lessPct: 100 - pct,
      dateEn: (now.getMonth() + 1) + '. ' + now.getDate() + ' ' + ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][now.getDay()] + ' · ' + HZ[ts] + BHZ[tb],
      dayA: togetherN === 1 ? sp.name + '와 만난' : sp.name + '가 온 지', dayB: togetherN === 1 ? '첫날.' : ordinalKo(togetherN) + ' 번째 날.',
      subLine: hungry ? '오늘은 ' + sp.ko + ' 기운이 조금 모자라요' : walkDone ? '오늘 몫의 ' + sp.ko + ' 기운을 다 채웠어요' : '오늘은 ' + sp.ko + ' 기운이 넉넉해요',
      word: hungry ? '"' + sp.ko + ' 기운이 고파요…"' : walkDone ? '"배불러요, 고마워요!"' : '"오늘도 같이 놀아요!"',
      elLine: EL.map((e, i) => ({ c: e.c, t: ['목', '화', '토', '금', '수'][i] + ' ' + cnt[i], last: i === 4 ? '' : '·', fw: i === spE ? 700 : 400 })),
      arc, sizeLine, pct, wdots, seg, lowName: EL[lowT].ko + ' 기운 부족', lowC: EL[lowT].d,
      fortuneTitle: walkDone ? '기운 충전 완료' : REL[0], fortuneText,
      todayHz: HZ[ts] + BHZ[tb], todayKo: STEM[ts][0] + BR[tb][0],
      goWalk: () => (walkDone ? this.setState({ tab: 'diary' }) : S.walk !== 'idle' || !this.target ? this.setState({ tab: 'map' }) : this.startWalk()), goMap: go({ tab: 'map' }),
      sheet, toast: S.toast,
      demoOn: !!S.demo, approxOn: !!S.approx,
      recenter: () => Geo.MainMap.recenter(this.curPos()),
      resetWalk: () => this.resetWalk(), sajuWalk: () => this.sajuWalk(),
      hasRec: !!rec, noRec: !rec, diaryDate, diaryTitle: rec && rec.date === todayKey() ? '오늘의 산책' : '지난 산책',
      timeline, diaryText: rec ? (recDone ? (rec.goal === 'saju' ? rec.tgt.n + '에서 ' + (rec.need || 30) + '분. ' + EL[yong].ko + ' 기운 속에 오래 머물렀더니 숨겨진 사주가 열렸다.' : rec.tgt.n + '에서 15분. ' + sp.ko + ' 기운이 차오를수록 ' + sp.name + '가 통통해졌다.') : rec.tgt.n + '(으)로 가는 중. 조금만 더 가면 돼요.') : '',
      diaryStats: rec ? rec.km + 'km' + (recDone ? (rec.goal === 'saju' ? ' · ' + (rec.need || 30) + '분 머묾 · 사주 열림' : ' · 15분 머묾 · ' + sp.ko + ' +' + Math.max(0, 100 - Math.round(base * 100)) + '%') : '') : '',
      mapEl: { ko: EL[S.goal === 'saju' ? yong : spE].ko, c: EL[S.goal === 'saju' ? yong : spE].c }, lockList: ['글자별 역할(십신)', '성격·강점·약점', '일과 적성', '돈과 연애', '건강', '다가올 5년', '달별 흐름', '10년 대운', '띠 궁합'],
      sajuOpen: !!S.sajuOpen, sajuLocked: !S.sajuOpen, sajuGoing: S.goal === 'saju', sajuAtTxt: S.sajuAt ? S.sajuAt.n + '에서 30분 머물러 열었어요' : '', lockBtn: S.goal === 'saju' ? '지도에서 이어가기' : sp.name + ' 데리고 ' + EL[yong].ko + ' 기운 찾아가기',
      sj, pillars, countBars, bowl: BOWL[ds], dmName: HZ[ds] + '(' + STEM[ds][0] + ', ' + STEM[ds][1] + ' · ' + EL[dmE].ko + ')', tempTxt, balTxt,
      strongTxt: strong ? '내 편 기운이 넉넉한 편(신강)이라, 힘을 밖으로 쓰면 좋아요.' : '내 편 기운이 적은 편(신약)이라, 나를 채워 주는 기운이 힘이 돼요.',
      useRows, Y, yongName: Y.ko + ' ' + Y.hz, yongImg: img(yong, 1), habits,
      daeun, startAge, years: [yearLuck(ny), yearLuck(ny + 1)],
      birthLine: y + '년 ' + m + '월 ' + d + '일 · ' + (known ? S.time + ' (32분 보정)' : '시간 모름') + ' · ' + (male ? '남성' : '여성'),
      tabs: TABS.map(t => ({ t: t[0], d: t[2], c: S.tab === t[1] ? sp.d : '#9AA0A7', fill: S.tab === t[1] ? sp.soft : 'none', fw: S.tab === t[1] ? 700 : 400, pick: go({ tab: t[1] }) }))
    };
  }
}

const comp = new Component({});
comp.onState = (s) => {
  if (s.screen !== 'app') return;
  const keep = { nick: s.nick, birth: s.birth, time: s.time, unknown: s.unknown, gender: s.gender, since: s.since, doneDay: s.doneDay, rec: s.rec, walkDay: s.walkDay, walk: s.walk, stay: s.stay, tgt: s.tgt, goal: s.goal, sajuOpen: s.sajuOpen, sajuAt: s.sajuAt };
  try { localStorage.setItem(STORE, JSON.stringify(keep)); } catch (e) {}
};
const root = document.getElementById('app');
mount(root, document.getElementById('tpl'), comp);
const fit = () => { const k = Math.min(1, window.innerHeight / 844, window.innerWidth / 390); root.style.transform = k < 1 ? 'scale(' + k + ')' : ''; root.style.transformOrigin = window.innerWidth <= 430 ? 'top center' : 'center'; };
window.addEventListener('resize', fit); fit();
