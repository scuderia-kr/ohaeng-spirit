// 오헿 · 사주 상세 풀이 (쉬운 말 · 재미로 봐주세요)
(function () {
  const mod = (a, b) => ((a % b) + b) % b;
  const HZ = '甲乙丙丁戊己庚辛壬癸', BHZ = '子丑寅卯辰巳午未申酉戌亥';
  const SK = '갑을병정무기경신임계', BK = '자축인묘진사오미신유술해';
  const ANIMAL = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
  const ELK = ['나무', '불', '흙', '쇠', '물'];
  const BE = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  const BMAIN = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8]; // 지지 속 대표 천간

  // 십신
  const TG = {
    비견: ['비견', '나란히 선 친구', '내 편·자존심'], 겁재: ['겁재', '경쟁하는 친구', '승부욕·추진력'],
    식신: ['식신', '먹고 즐기는 힘', '재주·여유'], 상관: ['상관', '말과 표현의 힘', '창의·반항심'],
    편재: ['편재', '크게 굴리는 돈', '사업·활동성'], 정재: ['정재', '차곡차곡 모으는 돈', '성실·현실감'],
    편관: ['편관', '나를 단련하는 압박', '카리스마·책임'], 정관: ['정관', '바른 규칙과 명예', '신뢰·조직'],
    편인: ['편인', '남다른 생각', '직관·전문성'], 정인: ['정인', '나를 품는 도움', '배움·보살핌']
  };
  const GROUP = ['비겁', '식상', '재성', '관성', '인성'];
  function tenGod(dm, stem) {
    const de = Math.floor(dm / 2), te = Math.floor(stem / 2), same = dm % 2 === stem % 2;
    const g = mod(te - de, 5);
    return [['비견', '겁재'], ['식신', '상관'], ['편재', '정재'], ['편관', '정관'], ['편인', '정인']][g][same ? 0 : 1];
  }
  const groupOf = (dm, stem) => mod(Math.floor(stem / 2) - Math.floor(dm / 2), 5);

  const DM_TEXT = [
    ['곧게 위로 자라는 큰 나무(甲)', '한번 정한 길은 끝까지 밀고 가는 뚝심이 있어요. 앞장서서 길을 여는 걸 좋아하고, 거짓말을 잘 못 하는 솔직한 성격이에요.', '꺾이는 걸 싫어해서 고집이 세 보일 수 있어요. 가끔은 바람에 휘는 나무처럼 한발 물러서도 괜찮아요.'],
    ['부드럽게 감고 오르는 풀·덩굴(乙)', '어디서든 적응하고 살아남는 생활력이 있어요. 사람 마음을 잘 읽고 부드럽게 다가가서 주변에 도와주는 사람이 많아요.', '남 눈치를 많이 봐서 속으로 끙끙 앓기 쉬워요. 내 뜻을 조금 더 또렷하게 말해 보세요.'],
    ['모두를 비추는 한낮의 태양(丙)', '밝고 시원시원해서 있는 것만으로 분위기를 띄워요. 숨기는 게 없고, 사람들 앞에 서는 걸 두려워하지 않아요.', '뜨겁게 시작했다가 금방 식을 때가 있어요. 끝까지 가는 힘을 길러 주면 더 오래 빛나요.'],
    ['어둠을 밝히는 촛불·등불(丁)', '조용하지만 따뜻하게 사람을 챙겨요. 섬세하고 집중력이 좋아서 한 가지를 깊게 파고드는 데 강해요.', '마음에 상처가 오래 남는 편이에요. 서운한 일은 그때그때 꺼내서 말하는 연습이 필요해요.'],
    ['든든하게 버티는 큰 산(戊)', '묵직하고 믿음직해서 사람들이 기대러 와요. 쉽게 흔들리지 않고, 큰 그림을 보며 판을 정리하는 힘이 있어요.', '변화가 느리고 속마음을 잘 안 보여서 무뚝뚝해 보일 수 있어요. 가끔은 먼저 마음을 열어 주세요.'],
    ['씨앗을 품어 키우는 논밭(己)', '차분하고 꼼꼼해서 맡은 일을 알뜰하게 키워 내요. 사람과 일을 돌보는 능력이 뛰어나고 실속을 잘 챙겨요.', '걱정이 많고 생각이 길어서 결정을 미룰 때가 있어요. 완벽하지 않아도 먼저 시작해 보세요.'],
    ['단단한 바위·원석(庚)', '결단이 빠르고 의리가 있어요. 옳다고 믿는 일에는 망설임 없이 나서고, 어려운 일을 맡으면 오히려 힘이 나요.', '말이 날카롭게 나가 상대가 상처받을 수 있어요. 같은 말도 한 번 다듬어 건네면 훨씬 잘 통해요.'],
    ['갈고닦은 보석(辛)', '감각이 섬세하고 기준이 높아요. 깔끔하고 세련된 걸 좋아하고, 자기만의 분명한 취향과 원칙이 있어요.', '예민해서 작은 말에도 쉽게 지쳐요. 스스로에게도 조금 너그러워지면 더 반짝여요.'],
    ['넓게 흐르는 큰 강·바다(壬)', '생각의 크기가 크고 품이 넓어요. 지혜롭고 적응이 빨라서 새로운 환경에서도 금방 길을 찾아요.', '자유를 좋아해서 얽매이면 답답해해요. 흘러가다 보면 방향을 잃기 쉬우니 목표 하나는 꼭 붙잡아 두세요.'],
    ['촉촉하게 스미는 빗물·이슬(癸)', '눈치가 빠르고 마음이 깊어요. 조용히 주변을 살피며 필요한 곳에 스며드는 배려심이 있어요.', '생각이 많아 혼자 고민을 쌓아 두기 쉬워요. 고민은 고이기 전에 흘려보내는 게 좋아요.']
  ];
  const GROUP_TEXT = [
    { trait: '내 편과 자존심의 힘(비겁)이 커요. 독립심이 강하고, 남에게 기대기보다 스스로 해내려는 사람이에요.', job: '자기 이름을 걸고 하는 일, 프리랜서, 운동·코칭, 팀을 이끄는 일', money: '같이 버는 만큼 같이 나가기 쉬워요. 동업이나 돈 빌려주는 일은 꼭 문서로 남기세요.' },
    { trait: '표현하고 만드는 힘(식상)이 커요. 말재주와 손재주가 있고, 아이디어를 바로 결과물로 만드는 사람이에요.', job: '콘텐츠·디자인·글쓰기, 요리, 교육·강의, 영업·마케팅', money: '재주가 곧 돈이 되는 구조예요. 하고 싶은 걸 꾸준히 쌓으면 수입이 따라와요.' },
    { trait: '돈과 현실을 다루는 힘(재성)이 커요. 계산이 빠르고 실속을 잘 챙기며, 일을 굴려서 결과를 내는 사람이에요.', job: '사업·장사, 금융·회계, 유통·무역, 기획·운영', money: '돈 흐름을 읽는 눈이 있어요. 다만 크게 벌려다 무리하지 않게, 지킬 돈을 먼저 떼어 두세요.' },
    { trait: '규칙과 책임의 힘(관성)이 커요. 맡은 자리에서 믿음을 쌓고, 조직 안에서 인정받는 걸 중요하게 여기는 사람이에요.', job: '공무원·공공기관, 대기업·조직 관리, 법·행정, 군경·안전', money: '월급처럼 꾸준한 수입이 잘 맞아요. 자리가 올라갈수록 돈도 함께 따라오는 편이에요.' },
    { trait: '배우고 받아들이는 힘(인성)이 커요. 생각이 깊고 공부를 좋아하며, 사람들에게 도움과 사랑을 잘 받는 사람이에요.', job: '연구·학문, 교육, 상담·의료·복지, 문서·출판', money: '자격증이나 전문 지식이 돈이 돼요. 직접 벌기보다 지식과 신용을 쌓아 두면 길이 열려요.' }
  ];
  const HEALTH = [
    ['간과 쓸개, 눈, 근육·힘줄', '눈이 쉽게 피로하거나 어깨·목이 뭉치기 쉬워요. 스트레칭과 푸른 채소를 챙기세요.'],
    ['심장과 혈액순환, 소장, 혀', '쉽게 달아오르거나 잠이 얕아질 수 있어요. 늦은 밤 카페인을 줄이고 땀나는 운동을 해 보세요.'],
    ['위와 비장, 소화기, 입술', '끼니를 거르거나 걱정이 많으면 바로 소화가 안 돼요. 정해진 시간에 따뜻하게 드세요.'],
    ['폐와 대장, 피부, 코', '환절기에 목·코·피부가 먼저 반응해요. 깊은 호흡과 실내 습도 관리가 도움이 돼요.'],
    ['신장과 방광, 귀, 허리·뼈', '몸이 쉽게 붓거나 허리가 뻐근할 수 있어요. 물을 자주 마시고 충분히 자는 게 보약이에요.']
  ];
  const DAY_BRANCH_LOVE = [
    '겉으로는 쿨해 보여도 속정이 깊어요. 마음을 천천히 여는 만큼, 한번 정하면 오래 가요.',
    '안정감을 주는 사람에게 끌려요. 화려한 이벤트보다 꾸준한 연락이 마음을 움직여요.',
    '함께 성장할 수 있는 관계를 원해요. 서로의 꿈을 응원해 주는 사람이 잘 맞아요.',
    '다정하고 섬세한 연애를 해요. 작은 말 한마디에 크게 기뻐하고 크게 서운해해요.',
    '든든하게 기대고 기댈 수 있는 관계를 좋아해요. 한번 믿으면 끝까지 챙기는 편이에요.',
    '처음엔 뜨겁게 끌리고 빠르게 가까워져요. 속도를 맞춰 줄 수 있는 사람이 좋아요.',
    '솔직하고 열정적인 연애를 해요. 감정 표현이 분명해서 밀당보다 직진이 어울려요.',
    '배려심이 많아 상대를 먼저 챙겨요. 내 마음도 똑같이 챙겨 주는 사람을 만나세요.',
    '재미있고 대화가 잘 통하는 사람에게 끌려요. 함께 새로운 걸 해 보는 데이트가 좋아요.',
    '기준이 분명해서 아무나 쉽게 마음에 들이지 않아요. 대신 고른 사람에게는 진심이에요.',
    '의리 있고 책임감 있는 연애를 해요. 친구 같은 연인이 오래 가요.',
    '마음이 넓고 정이 많아요. 상대의 부족한 점도 품어 주지만, 혼자 참지는 마세요.'
  ];
  const LUCK_NUM = ['3, 8', '2, 7', '5, 10', '4, 9', '1, 6'];
  const LUCK_COLOR = ['초록·민트', '빨강·주황', '노랑·베이지', '흰색·은색', '검정·남색'];
  const LUCK_DIR = ['동쪽', '남쪽', '가운데(집 중심)', '서쪽', '북쪽'];
  const LUCK_SEASON = ['봄', '여름', '환절기', '가을', '겨울'];
  const LUCK_ITEM = ['작은 화분, 나무 소품', '향초, 따뜻한 조명', '도자기 컵, 흙 화분', '금속 액세서리, 시계', '텀블러, 물병, 어항'];

  const SIX_HE = { 0: 1, 1: 0, 2: 11, 11: 2, 3: 10, 10: 3, 4: 9, 9: 4, 5: 8, 8: 5, 6: 7, 7: 6 };
  const TRIO = [[8, 0, 4], [11, 3, 7], [2, 6, 10], [5, 9, 1]];
  const clash = (b) => (b + 6) % 12;

  window.buildSaju = function (c) {
    // c: { ys,yb,ms,mb,ds,db,hs,hb,known,cnt,yong,hee,gi,strong,fwd,startAge,age,ny,male,nick,EL }
    const dm = c.ds, dmE = Math.floor(dm / 2);
    const chars = [
      { pos: '태어난 해 위', s: c.ys }, { pos: '태어난 해 아래', b: c.yb },
      { pos: '태어난 달 위', s: c.ms }, { pos: '태어난 달 아래', b: c.mb },
      { pos: '태어난 날 아래', b: c.db }
    ];
    if (c.known) chars.push({ pos: '태어난 시 위', s: c.hs }, { pos: '태어난 시 아래', b: c.hb });
    const gcnt = [0, 0, 0, 0, 0];
    const tgRows = chars.map(ch => {
      const stem = ch.s != null ? ch.s : BMAIN[ch.b];
      const name = tenGod(dm, stem), info = TG[name];
      gcnt[groupOf(dm, stem)]++;
      const hz = ch.s != null ? HZ[ch.s] : BHZ[ch.b], rd = ch.s != null ? SK[ch.s] : BK[ch.b];
      const e = ch.s != null ? Math.floor(ch.s / 2) : BE[ch.b];
      return { pos: ch.pos, hz, rd, c: c.EL[e].d, tg: info[0], mean: info[1], kw: info[2] };
    });
    const topG = gcnt.indexOf(Math.max(...gcnt));
    const lowG = gcnt.indexOf(Math.min(...gcnt));
    const gBars = GROUP.map((g, i) => ({ t: g, n: gcnt[i], w: Math.round(gcnt[i] / Math.max(3, Math.max(...gcnt)) * 100), on: i === topG }));
    const groupLack = ['나를 지키는 힘(비겁)이 적어서 남의 부탁을 거절하기 어려워요. 내 몫을 챙기는 연습을 해 보세요.',
      '표현하는 힘(식상)이 적어서 마음을 말로 꺼내는 게 어색할 수 있어요. 글이나 기록으로 먼저 표현해 보세요.',
      '돈을 다루는 힘(재성)이 적어서 돈 관리에 관심이 덜 가요. 자동이체 저축처럼 저절로 모이는 장치를 만들어 두세요.',
      '규칙과 틀(관성)이 적어서 자유롭지만 마감에 약할 수 있어요. 스스로 작은 마감을 정해 두면 좋아요.',
      '배움과 도움(인성)이 적어서 혼자 다 해결하려 해요. 막힐 땐 먼저 도움을 청해도 괜찮아요.'][lowG];

    // 어려운 시기 · 대운 해설
    const DA_TEXT = ['내 힘으로 밀고 나가는 10년. 독립하거나 새로 시작하기 좋아요.', '표현하고 만드는 10년. 재능을 세상에 꺼내 보이기 좋아요.', '돈과 성과를 굴리는 10년. 일의 결과가 숫자로 보이기 시작해요.', '책임과 자리가 커지는 10년. 인정받는 만큼 부담도 함께 와요.', '배우고 채우는 10년. 공부와 자격, 좋은 어른의 도움이 따라요.'];
    const daeun = [];
    for (let i = 1; i <= 8; i++) {
      const s = mod(c.ms + (c.fwd ? i : -i), 10), b = mod(c.mb + (c.fwd ? i : -i), 12), a = c.startAge + (i - 1) * 10;
      const se = Math.floor(s / 2), bel = BE[b];
      let sc = 3; [se, bel].forEach(e => { if (e === c.yong || e === c.hee) sc++; if (e === c.gi) sc--; });
      sc = Math.max(1, Math.min(5, sc));
      const g = groupOf(dm, s);
      daeun.push({ a: a + '~' + (a + 9) + '세', hz: HZ[s] + BHZ[b], ko: SK[s] + BK[b], tg: tenGod(dm, s), text: DA_TEXT[g], cur: c.age >= a && c.age < a + 10, stars: '★★★★★'.slice(0, sc) + '☆☆☆☆☆'.slice(0, 5 - sc), sc, tc: sc >= 4 ? '#3F8F4E' : sc <= 2 ? '#C0392B' : '#33363B', bg: (c.age >= a && c.age < a + 10) ? '#F3F1EC' : 'transparent' });
    }
    const hard = daeun.filter(d => d.sc <= 2);
    const good = daeun.filter(d => d.sc >= 4);
    const hardTxt = hard.length ? hard.map(d => d.a).join(', ') + '에는 피해야 할 ' + ELK[c.gi] + ' 기운이 강하게 들어와요. 이때는 큰 투자나 무리한 확장보다 건강과 관계를 지키는 데 힘을 쓰세요. 지나고 나면 단단해진 나를 보게 될 거예요.' : '크게 흔들리는 10년 구간은 보이지 않아요. 다만 해마다 오는 작은 고비는 아래 해별 흐름에서 살펴보세요.';
    const goodTxt = good.length ? good.map(d => d.a).join(', ') + '에는 도움이 되는 ' + ELK[c.yong] + '·' + ELK[c.hee] + ' 기운이 들어와 일이 잘 풀리는 편이에요. 이 시기에 하고 싶던 일을 크게 벌여 보세요.' : '';

    // 다가올 5년
    const yearText = (g, sc) => {
      const base = ['나를 앞세우는 해', '표현하고 알리는 해', '돈과 결과를 챙기는 해', '자리와 책임이 생기는 해', '배우고 준비하는 해'][g];
      return base + (sc >= 4 ? ' · 움직이면 잘 풀려요' : sc <= 2 ? ' · 속도를 줄이고 지켜요' : ' · 차근차근 쌓아요');
    };
    const years = [];
    for (let k = 0; k < 5; k++) {
      const Y = c.ny + k, s = mod(Y - 4, 10), b = mod(Y - 4, 12);
      let sc = 3; [Math.floor(s / 2), BE[b]].forEach(e => { if (e === c.yong || e === c.hee) sc++; if (e === c.gi) sc--; });
      if (b === clash(c.db)) sc--; if (SIX_HE[c.db] === b) sc++;
      sc = Math.max(1, Math.min(5, sc));
      const note = b === clash(c.db) ? '내 자리(태어난 날)와 부딪히는 해라 이사·이직 같은 변화가 생기기 쉬워요.' : SIX_HE[c.db] === b ? '내 자리와 손잡는 해라 좋은 인연이 들어오기 쉬워요.' : '';
      years.push({ y: Y + '년', hz: HZ[s] + BHZ[b], ko: SK[s] + BK[b] + ' · ' + ANIMAL[b] + '띠 해', tg: tenGod(dm, s), line: yearText(groupOf(dm, s), sc), note, stars: '★★★★★'.slice(0, sc) + '☆☆☆☆☆'.slice(0, 5 - sc), tc: sc >= 4 ? '#3F8F4E' : sc <= 2 ? '#C0392B' : '#33363B' });
    }

    // 올해 달별 흐름 (양력 달 기준 근사)
    const MY = c.ny + (c.mon >= 11 ? 1 : 0), ys2 = mod(MY - 4, 10);
    const months = [];
    for (let m = 1; m <= 12; m++) {
      const b = m % 12, ms2 = mod((ys2 % 5) * 2 + 2 + mod(b - 2, 12), 10);
      let sc = 3; [Math.floor(ms2 / 2), BE[b]].forEach(e => { if (e === c.yong || e === c.hee) sc++; if (e === c.gi) sc--; });
      sc = Math.max(1, Math.min(5, sc));
      months.push({ m: m + '월', h: 8 + sc * 8, c: sc >= 4 ? c.EL[c.yong].c : sc <= 2 ? '#E2B4AE' : '#D6D9DE', tc: sc >= 4 ? c.EL[c.yong].d : '#8A8F96' });
    }
    const bestM = months.map((x, i) => [x.h, i]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => (x[1] + 1) + '월').join(', ');

    // 띠 궁합 (태어난 해 기준)
    const yb = c.yb, trio = TRIO.find(t => t.includes(yb)).filter(b => b !== yb);
    const matchB = [SIX_HE[yb]].concat(trio);
    const compat = matchB.map(b => ANIMAL[b] + '띠').join(', ');
    const clashB = ANIMAL[clash(yb)] + '띠';

    const Y = c.EL[c.yong];
    const summary = [
      DM_TEXT[dm][0] + ' 같은 사람이에요.',
      GROUP_TEXT[topG].trait.split('.')[0] + '.',
      ELK[c.yong] + ' 기운이 보약이니 ' + LUCK_COLOR[c.yong] + ' 색과 ' + LUCK_DIR[c.yong] + '을 가까이 하세요.',
      (c.yong === c.spE ? '' : '') + (hard.length ? hard[0].a + '는 속도를 줄이고, ' : '') + (good.length ? good[0].a + '에 크게 움직이세요.' : '해마다 흐름을 보며 차근차근 가세요.')
    ];

    return {
      tgRows, gBars, topGroup: GROUP[topG],
      who: DM_TEXT[dm][0], whoGood: DM_TEXT[dm][1], whoWeak: DM_TEXT[dm][2],
      groupTrait: GROUP_TEXT[topG].trait, groupLack,
      jobTxt: GROUP_TEXT[topG].job, jobPlus: ELK[c.yong] + ' 기운과 닿는 분야(' + ['교육·출판·식물·패션', '방송·미디어·조명·뷰티', '부동산·건축·상담·농업', '금융·법·IT·기계', '물류·여행·음료·연구'][c.yong] + ')면 더 잘 풀려요.',
      moneyTxt: GROUP_TEXT[topG].money,
      loveTxt: DAY_BRANCH_LOVE[c.db], loveBranch: BHZ[c.db] + '(' + BK[c.db] + ', ' + ANIMAL[c.db] + ')',
      healthPart: HEALTH[c.lackE][0], healthTip: HEALTH[c.lackE][1], healthEl: ELK[c.lackE],
      hardTxt, goodTxt, daeun2: daeun, years5: years, months, bestM, monthYear: MY + '년',
      compat, clashB, myAnimal: ANIMAL[yb] + '띠',
      luck: [
        { k: '행운의 색', v: LUCK_COLOR[c.yong] }, { k: '행운의 숫자', v: LUCK_NUM[c.yong] },
        { k: '좋은 방향', v: LUCK_DIR[c.yong] }, { k: '힘이 나는 계절', v: LUCK_SEASON[c.yong] },
        { k: '곁에 두면 좋은 것', v: LUCK_ITEM[c.yong] }, { k: '도와주는 기운', v: ELK[c.hee] }
      ].map(o => Object.assign(o, { bg: Y.soft, tc: Y.d })),
      summary: summary.filter(Boolean),
      timeNote: c.known ? '' : '태어난 시를 몰라서 시주 두 글자는 빼고 풀었어요. 성격·자녀·말년 운은 확실하지 않음.'
    };
  };
})();
