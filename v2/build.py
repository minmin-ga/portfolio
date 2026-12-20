"""Builds v2/index.html and v2/work/*.html from the data below.
Run: python build.py   (from this folder)
"""
import html
import os

ROOT = os.path.dirname(os.path.abspath(__file__))
E = html.escape

WORKS = [
    dict(
        slug='colossus-vale', key='w1', title='Colossus Vale', cat='Open World Vista', year='2026', weeks='9 weeks',
        story='신이 쓰러진 자리에 사람들이 도시를 세웠다. 수백 년이 지난 지금도, 거신의 눈에서는 물이 흐른다.',
        alt='달빛 아래 안개 낀 계곡에 쓰러진 거대한 석상과 그 위에 세워진 도시',
        brief=['쓰러진 거신의 몸 위에 수백 년에 걸쳐 쌓인 도시를 하나의 오픈월드 비스타로 설계했습니다. 플레이어가 절벽 순례길 끝에서 처음 계곡을 내려다보는 순간을 목표 장면으로 정하고, 그 한 컷에서 세계의 역사와 규모가 동시에 읽히도록 만들었습니다.',
               '거신의 실루엣이 먼저 읽히고, 그다음 도시, 마지막으로 폭포와 순례자가 보이도록 명도 단계를 세 겹으로 나눴습니다.'],
        facts=[('Role', 'Solo — layout, modeling, lighting'), ('Duration', '9 weeks'), ('Engine', 'Unreal Engine 5'),
               ('Tools', 'Houdini · Gaea · Blender · Substance 3D Designer'), ('Scale', '6.4 km²'), ('Triangles', '1.2B · Nanite'),
               ('Render', 'Lumen · real-time')],
        notes=[('Composition', '거신의 얼굴과 폭포를 화면 오른쪽 3분의 1에 두고, 전경 순례자의 작은 실루엣으로 규모를 읽히게 했습니다.'),
               ('Lighting', '달빛 하나를 키 라이트로 쓰고, 도시 창문의 따뜻한 점광은 시선이 머물 곳에만 남겨 개수를 제한했습니다.'),
               ('Production', 'Houdini로 거신의 등 곡면을 따라 건물을 절차적으로 배치하고, 42종 모듈 키트로 도시 전체를 구성했습니다.')],
        cuts=['물이 흘러내리는 거신의 얼굴. 균열과 이끼는 Substance Designer 타일 머티리얼 3종을 블렌딩.',
              '거신의 어깨 위 거리. 계단과 아치는 같은 모듈 키트에서 조합.',
              '순례길의 작은 사당. 촛불 하나로 전경과 원경의 색 온도를 대비.'],
    ),
    dict(
        slug='the-drowned-bell', key='w2', title='The Drowned Bell', cat='Landmark', year='2026', weeks='7 weeks',
        story='바다가 도시를 삼킨 뒤에도 종은 매일 저녁 울린다. 들을 사람이 남아 있지 않아도.',
        alt='흐린 저녁 거친 바다 위로 솟은 거대한 고딕 종탑 요새',
        brief=['레벨의 최종 목적지로 쓰일 랜드마크입니다. 어디서든 보이는 실루엣이 필요했기 때문에 종탑의 수직선을 최대한 단순하게 유지하고, 디테일은 사람 눈높이 아래로 몰았습니다.',
               '폭풍 장면이 과장되지 않도록 하늘은 청회색과 따뜻한 회색 두 톤만 섞고, 빛은 구름 틈 한 곳에서만 새어 나오게 했습니다.'],
        facts=[('Role', 'Solo — landmark design, modeling, lighting'), ('Duration', '7 weeks'), ('Engine', 'Unreal Engine 5'),
               ('Tools', 'Blender · Substance 3D Painter · Houdini'), ('Scale', 'Tower 1,140 m'), ('Triangles', '820M · Nanite'),
               ('Render', 'Lumen · real-time')],
        notes=[('Silhouette', '먼 거리에서도 종루가 읽히도록 탑의 외곽선을 세 단계 계단형으로 단순화했습니다.'),
               ('Sky & Water', '채도를 올리지 않고 두 하늘 톤의 명도 차이만으로 깊이를 냈습니다. 바다는 FFT 파도에 스플라인 거품을 얹었습니다.'),
               ('Production', '60종 고딕 모듈과 데칼로 파사드를 조립하고, 침수 높이에 따라 젖은 머티리얼을 마스크로 전환했습니다.')],
        cuts=['종루 안쪽. 녹청은 채도를 낮춘 레이어 두 장으로만 표현.',
              '물에 잠긴 회랑. 장미창을 지나는 확산광 하나로 공간을 정리.',
              '탑을 붙든 닻사슬. 파도 충돌부에만 거품 디테일을 집중.'],
    ),
    dict(
        slug='frost-archive', key='w3', title='Frost Archive', cat='Vista · Interior', year='2025', weeks='8 weeks',
        story='빙하가 녹지 않는 한 기록은 사라지지 않는다. 서기관들은 그렇게 믿었다.',
        alt='눈 내리는 밤 빙하 협곡 벽면에 새겨진 거대한 도서관과 줄다리',
        brief=['외부 비스타와 내부 서가가 하나로 이어지는 환경입니다. 협곡을 건너는 동안 도서관의 규모를 보여주고, 입구를 지나면 사람 크기의 공간으로 급격히 줄어드는 대비를 설계했습니다.',
               '얼음이 유리처럼 반짝이면 장면이 가벼워지기 때문에, 탁하고 오래된 빙하 얼음으로 머티리얼 방향을 잡았습니다.'],
        facts=[('Role', 'Solo — layout, materials, lighting'), ('Duration', '8 weeks'), ('Engine', 'Unreal Engine 5'),
               ('Tools', 'Gaea · Blender · Substance 3D Designer'), ('Scale', 'Canyon 3.2 km'), ('Triangles', '640M · Nanite'),
               ('Render', 'Lumen · real-time')],
        notes=[('Material', '얼음은 스페큘러를 낮춘 레이어드 머티리얼로 만들고, 서브서피스는 가장자리에만 제한해 반짝임을 없앴습니다.'),
               ('Lighting', '등불 수를 줄여 따뜻한 빛을 길과 입구에만 두고, 나머지는 차가운 환경광으로 남겼습니다.'),
               ('Scale shift', '협곡의 1km 스케일에서 서가 회랑의 3m 스케일로 넘어가는 지점을 입구 석상 두 개로 표시했습니다.')],
        cuts=['얼음벽 안의 서가 회랑. 성에는 디테일 노멀 하나로만 표현.',
              '입구를 지키는 서기관 석상. 눈이 쌓인 면만 밝게 읽히도록 조정.',
              '협곡을 건너는 줄다리. 흔들리는 등불 하나가 이 컷의 유일한 광원.'],
    ),
    dict(
        slug='cinder-causeway', key='w4', title='Cinder Causeway', cat='Level Art', year='2025', weeks='6 weeks',
        story='물이 끊긴 지 천 년, 수로교는 이제 상단이 걷는 길이 되었다.',
        alt='먼지 낀 해질녘 사막 협곡을 가로질러 무너진 거대 돔으로 이어지는 수로교',
        brief=['끝없이 이어지는 수로교를 따라 걷는 선형 레벨입니다. 반복되는 아치가 지루해지지 않도록 교각마다 풍화 정도와 부조를 다르게 두고, 원경의 무너진 돔을 계속 목표 지점으로 보이게 했습니다.',
               '해질녘 빛이 주황으로 치우치지 않도록 먼지 안개로 태양을 가려 황토색의 부드러운 빛을 만들었습니다.'],
        facts=[('Role', 'Solo — level art, terrain, lighting'), ('Duration', '6 weeks'), ('Engine', 'Unreal Engine 5'),
               ('Tools', 'Houdini · Gaea · Substance 3D Designer'), ('Scale', 'Bridge 9.6 km'), ('Triangles', '910M · Nanite'),
               ('Render', 'Lumen · real-time')],
        notes=[('Terrain', 'Gaea 침식 시뮬레이션으로 협곡 층리를 만들고, 수로교가 지나는 선을 따라 지형을 깎았습니다.'),
               ('Atmosphere', '볼류메트릭 포그 두 겹으로 먼지 폭풍과 원경 헤이즈를 나눠, 거리감을 색이 아닌 명도로 만들었습니다.'),
               ('Production', '부조는 트림 시트 4장과 하이폴리 베이크 6종으로 반복 없이 9.6km를 채웠습니다.')],
        cuts=['교각 아래를 지나는 상단. 사람 키로 교각의 높이를 비교.',
              '모래가 들어찬 돔 내부. 부서진 모자이크는 데칼로 배치.',
              '교각 부조 클로즈업. 바람 방향에 맞춰 풍화 마스크를 그렸습니다.'],
    ),
]
N = len(WORKS)

FONTS = '''  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=JetBrains+Mono:wght@400;500&display=swap">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">'''


def head(title, desc, base):
    return f'''<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{E(title)}</title>
  <meta name="description" content="{E(desc)}">
{FONTS}
  <link rel="stylesheet" href="{base}style.css">
</head>'''


def header(base, home):
    w = '#work' if home else f'{base}index.html#work'
    a = '#about' if home else f'{base}index.html#about'
    c = '#contact' if home else f'{base}index.html#contact'
    return f'''  <canvas id="atmos" aria-hidden="true"></canvas>
  <header class="bar">
    <a class="logo" href="{base}index.html">Minji Kim</a>
    <nav aria-label="주 메뉴">
      <a href="{w}">Work</a>
      <a href="{a}">About</a>
      <a href="{c}">Contact</a>
    </nav>
    <p class="status mono"><i class="dot" aria-hidden="true"></i>Open to internships 2027</p>
  </header>'''


def footer(base):
    return f'''  <footer class="foot mono">
    <span>© 2026 Minji Kim</span>
    <span>Seoul <span class="clock">--:--</span></span>
    <a href="#top">Top ↑</a>
  </footer>
  <dialog class="lightbox" aria-label="이미지 크게 보기"><img alt=""><button type="button" class="lb-close mono" aria-label="닫기">Close ✕</button></dialog>
  <script src="{base}script.js"></script>
</body>
</html>
'''


def make_thumbs():
    from PIL import Image
    src = os.path.join(ROOT, '..', 'images', 'works')
    out = os.path.join(src, 'thumbs')
    os.makedirs(out, exist_ok=True)
    for w in WORKS:
        im = Image.open(os.path.join(src, w['key'] + '.jpg')).convert('RGB')
        im.thumbnail((240, 160), Image.LANCZOS)
        im.save(os.path.join(out, w['key'] + '.jpg'), quality=82, optimize=True)


def rail(i):
    prv, nxt = WORKS[i - 1], WORKS[(i + 1) % N]
    items = []
    for j, w in enumerate(WORKS):
        cur = ' aria-current="page"' if j == i else ''
        items.append(f'''      <li><a class="rail-item" href="{w['slug']}.html"{cur} data-title="{E(w['title'])}">
        <img src="../../images/works/thumbs/{w['key']}.jpg" alt="">
        <span class="rail-no mono">{j + 1:02d}</span><span class="rail-title">{E(w['title'])}</span>
      </a></li>''')
    return f'''  <nav class="rail" aria-label="작업 이동">
    <a class="rail-step" href="{prv['slug']}.html" rel="prev" aria-label="이전 작업: {E(prv['title'])}">←</a>
    <ol>
{chr(10).join(items)}
    </ol>
    <a class="rail-step" href="{nxt['slug']}.html" rel="next" aria-label="다음 작업: {E(nxt['title'])}">→</a>
    <a class="rail-all mono" href="../index.html#work">All</a>
  </nav>'''


def img(base, name):
    return f'{base}../images/works/{name}.jpg'


def build_index():
    b = ''
    first = WORKS[0]
    items = []
    for i, w in enumerate(WORKS):
        facts = dict(w['facts'])
        lazy = '' if i == 0 else ' loading="lazy"'
        items.append(f'''      <li class="project reveal">
        <a class="p-media" href="work/{w['slug']}.html" aria-label="{E(w['title'])} 케이스 스터디">
          <img src="{img(b, w['key'])}" alt="{E(w['alt'])}"{lazy}>
          <img class="p-wire" src="{img(b, w['key'] + '-wire')}" alt="" loading="lazy">
          <span class="p-lens mono" aria-hidden="true">Wireframe</span>
        </a>
        <div class="p-meta">
          <span class="p-no mono">{i + 1:02d}</span>
          <div class="p-head">
            <h3><a href="work/{w['slug']}.html">{E(w['title'])}</a></h3>
            <p>{E(w['story'])}</p>
          </div>
          <dl class="p-facts">
            <div><dt>Type</dt><dd>{E(w['cat'])}</dd></div>
            <div><dt>Scale</dt><dd>{E(facts['Scale'])}</dd></div>
            <div><dt>Year</dt><dd>{w['year']}</dd></div>
          </dl>
          <a class="p-link mono" href="work/{w['slug']}.html">Case study →</a>
        </div>
      </li>''')
    page = f'''{head('Minji Kim — Environment Designer', 'Environment designer based in Seoul. Large-scale worlds, landscapes and landmarks in Unreal Engine 5.', b)}
<body class="home">
{header(b, True)}
  <main id="top">
    <section class="hero">
      <img class="hero-img" src="{img(b, 'hero')}" alt="{E(first['alt'])}" fetchpriority="high">
      <div class="hero-shade" aria-hidden="true"></div>
      <div class="hero-copy">
        <p class="eyebrow mono">Environment Designer — Seoul</p>
        <h1 class="hero-name"><span>Minji</span> <span>Kim</span></h1>
      </div>
      <a class="hero-caption" href="work/{first['slug']}.html">
        <span class="mono">Featured · 01 / {N:02d}</span>
        <strong>{E(first['title'])}</strong>
        <span class="mono">Unreal Engine 5 · Lumen · {first['year']}</span>
        <span class="hc-link mono">Case study →</span>
      </a>
      <a class="scroll-cue mono" href="#statement">Scroll</a>
    </section>

    <section id="statement" class="statement reveal">
      <p class="label mono">Statement</p>
      <p class="statement-text">신화의 규모로 세계를 짓고,<br>그 세계를 믿게 만드는 디테일을 다듬습니다.</p>
      <p class="statement-sub">지형부터 랜드마크, 빛과 대기까지 한 장면이 플레이어에게 처음 읽히는 순서를 설계하는 환경 디자이너입니다. 모든 작업은 Unreal Engine 5에서 실시간으로 렌더했습니다.</p>
    </section>

    <section id="work" class="work">
      <div class="sec-head reveal">
        <h2>Selected Work</h2>
        <span class="mono">{N:02d} environments</span>
      </div>
      <ol class="projects">
{chr(10).join(items)}
      </ol>
    </section>

    <section id="about" class="about">
      <div class="sec-head reveal">
        <h2>About</h2>
        <span class="mono">Seoul, KR</span>
      </div>
      <div class="about-grid">
        <div class="about-lead reveal">
          <p>시각디자인을 전공하며 사진과 지도에서 출발해 3D 환경으로 넘어왔습니다. 하나의 장면을 만들 때 그곳에 누가 살았고 무엇이 무너졌는지부터 정합니다. 이야기가 정해지면 형태와 빛은 그 이야기를 따라갑니다.</p>
        </div>
        <div class="reveal">
          <h3 class="mono">Focus</h3>
          <ul class="rows">
            <li><span>World &amp; vista layout</span><span class="mono">Composition</span></li>
            <li><span>Procedural terrain</span><span class="mono">Gaea · Houdini</span></li>
            <li><span>Modular kits</span><span class="mono">Blender</span></li>
            <li><span>Lighting &amp; atmosphere</span><span class="mono">UE5 Lumen</span></li>
            <li><span>Materials</span><span class="mono">Substance Designer</span></li>
          </ul>
        </div>
        <div class="reveal">
          <h3 class="mono">Experience</h3>
          <ul class="rows">
            <li><span>졸업 준비 전시 — 3D 부문</span><span class="mono">2026</span></li>
            <li><span>가구 브랜드 상세 렌더 외주</span><span class="mono">2025</span></li>
            <li><span>Blender Korea 월간 챌린지 선정</span><span class="mono">2025</span></li>
            <li><span>시각디자인 전공</span><span class="mono">2023—</span></li>
          </ul>
        </div>
      </div>
    </section>

    <section id="contact" class="contact reveal">
      <p class="label mono">Contact</p>
      <a class="mail" href="mailto:hello@minjikim.kr">hello@minjikim.kr</a>
      <ul class="links mono">
        <li><a href="https://www.artstation.com/" target="_blank" rel="noopener">ArtStation ↗</a></li>
        <li><a href="https://www.behance.net/" target="_blank" rel="noopener">Behance ↗</a></li>
        <li><a href="https://www.instagram.com/" target="_blank" rel="noopener">Instagram ↗</a></li>
      </ul>
    </section>
  </main>
{footer(b)}'''
    open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='\n').write(page)


def build_work(i, w):
    b = '../'
    nxt = WORKS[(i + 1) % N]
    k = w['key']
    facts = '\n'.join(f'          <div><dt>{E(a)}</dt><dd>{E(v)}</dd></div>' for a, v in w['facts'])
    brief = '\n'.join(f'        <p>{E(p)}</p>' for p in w['brief'])
    notes = '\n'.join(f'''        <li class="reveal"><span class="mono">{j + 1:02d}</span><h3>{E(t)}</h3><p>{E(d)}</p></li>''' for j, (t, d) in enumerate(w['notes']))
    c = w['cuts']
    page = f'''{head(f"{w['title']} — Minji Kim", w['story'], b)}
<body class="case">
{header(b, False)}
  <main id="top">
    <section class="cs-hero">
      <img class="hero-img" src="{img(b, k)}" alt="{E(w['alt'])}" fetchpriority="high">
      <div class="hero-shade" aria-hidden="true"></div>
      <div class="cs-title">
        <p class="eyebrow mono">{i + 1:02d} / {N:02d} — {E(w['cat'])} · {w['year']}</p>
        <h1>{E(w['title'])}</h1>
        <p class="cs-story">{E(w['story'])}</p>
      </div>
    </section>

    <section class="cs-overview">
      <div class="cs-brief reveal">
        <p class="label mono">Brief</p>
{brief}
      </div>
      <dl class="cs-facts reveal">
{facts}
      </dl>
    </section>

    <section class="cs-break">
      <div class="sec-head reveal">
        <h2>Breakdown</h2>
        <span class="mono">Clay → Final</span>
      </div>
      <div class="compare reveal" style="--x: 50%">
        <img src="{img(b, k)}" alt="{E(w['title'])} 최종 렌더">
        <img class="c-clay" src="{img(b, k + '-clay')}" alt="{E(w['title'])} 클레이 렌더" loading="lazy">
        <span class="c-tag mono c-l">Clay</span><span class="c-tag mono c-r">Final</span>
        <span class="c-handle" aria-hidden="true"></span>
        <input type="range" min="0" max="100" value="50" aria-label="클레이와 최종 렌더 비교">
      </div>
      <figure class="shot reveal">
        <img src="{img(b, k + '-wire')}" alt="{E(w['title'])} 와이어프레임" loading="lazy" data-zoom>
        <figcaption class="mono">Wireframe — Nanite meshes · modular kit</figcaption>
      </figure>
      <ol class="notes">
{notes}
      </ol>
    </section>

    <section class="cs-details">
      <div class="sec-head reveal">
        <h2>Details</h2>
        <span class="mono">03 shots</span>
      </div>
      <figure class="shot wide reveal">
        <img src="{img(b, k + '-d1')}" alt="{E(c[0])}" loading="lazy" data-zoom>
        <figcaption><span class="mono">D1</span>{E(c[0])}</figcaption>
      </figure>
      <div class="pair">
        <figure class="shot reveal">
          <img src="{img(b, k + '-d2')}" alt="{E(c[1])}" loading="lazy" data-zoom>
          <figcaption><span class="mono">D2</span>{E(c[1])}</figcaption>
        </figure>
        <figure class="shot reveal">
          <img src="{img(b, k + '-d3')}" alt="{E(c[2])}" loading="lazy" data-zoom>
          <figcaption><span class="mono">D3</span>{E(c[2])}</figcaption>
        </figure>
      </div>
    </section>

    <a class="cs-next" href="{nxt['slug']}.html">
      <img src="{img(b, nxt['key'])}" alt="" loading="lazy">
      <span class="cs-next-copy">
        <span class="mono">Next project — {(i + 1) % N + 1:02d} / {N:02d}</span>
        <strong>{E(nxt['title'])}</strong>
      </span>
    </a>
  </main>
{rail(i)}
{footer(b)}'''
    open(os.path.join(ROOT, 'work', w['slug'] + '.html'), 'w', encoding='utf-8', newline='\n').write(page)


if __name__ == '__main__':
    make_thumbs()
    build_index()
    for i, w in enumerate(WORKS):
        build_work(i, w)
    print('built', 1 + N, 'pages')
