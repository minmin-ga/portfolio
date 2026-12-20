/**
 * 포트폴리오 자동 발행 스크립트 (Google Apps Script, 응답 스프레드시트에 연결해서 사용)
 *
 * 흐름: Google Forms 제출 → 응답 시트(Sheets) → 이 스크립트 → GitHub(data/projects.json, assets/projects/) → GitHub Pages
 *
 * - 공개 작품만 projects.json과 웹 게시용 이미지 사본으로 발행한다. 비공개·거부·오류 행은 발행하지 않는다.
 * - 이미지와 JSON을 커밋 하나로 발행한다. 도중에 실패하면 브랜치를 옮기지 않으므로 사이트는 이전 상태 그대로다.
 * - GitHub 토큰은 스크립트 속성(Script Properties)에만 저장한다. 코드에 쓰지 않는다.
 * 설치·연동 방법은 저장소의 README.md 참고.
 */

// ---------- 설문 질문 제목 (응답 시트의 열 이름과 같아야 함) ----------

const Q = {
  title: '작품 제목',
  subtitle: '부제목',
  category: '카테고리',
  year: '제작 연도',
  description: '프로젝트 소개',
  concept: '디자인 콘셉트',
  process: '제작 과정',
  tools: '제작 도구',
  role: '역할',
  duration: '기간',
  engine: '엔진',
  facts: '추가 정보',
  cover: '대표 이미지',
  coverAlt: '대표 이미지 설명',
  images: '상세 이미지',
  captions: '이미지 캡션',
  link: '외부 링크',
  layout: '레이아웃',
  mediaType: '작품 유형',
  vimeoUrl: 'Vimeo 영상 주소',
  videoRatio: '영상 비율',
  videoDescription: '영상 설명',
  visibility: '공개 여부',
};

// 스크립트가 응답 시트 오른쪽 끝에 추가해서 관리하는 열
const SYS = { id: 'ID', created: '등록 시간', updated: '수정 시간', status: '발행 상태' };
const EMAIL_HEADERS = ['이메일 주소', 'Email Address', 'Email address'];

const LAYOUTS = { A: 'A — 비주얼 갤러리', B: 'B — 에디토리얼', C: 'C — 프로젝트 설명형' };
const MEDIA = { image: '이미지', video: '동영상', mixed: '이미지 + 동영상' };
const RATIOS = ['16:9', '9:16', '1:1'];
const VISIBILITY = { public: '공개', private: '비공개' };

const LOG_SHEET = '발행 로그';
const MAX_DETAIL = 5;
const MAX_TEXT = 3000;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;   // Drive 원본 허용 크기
const MAX_FALLBACK_BYTES = 5 * 1024 * 1024;  // 웹용 사본을 못 만들 때 원본을 그대로 올릴 수 있는 크기
const WEB_WIDTH = 2400;
const THUMB_WIDTH = 240;
const TZ = 'Asia/Seoul';

// ---------- 메뉴 ----------

function onOpen() {
  SpreadsheetApp.getUi().createMenu('포트폴리오')
    .addItem('1. 설문지 만들기', 'setupForm')
    .addItem('2. 트리거 설치', 'installTriggers')
    .addItem('3. 기존 작품 가져오기', 'importExisting')
    .addSeparator()
    .addItem('전체 동기화 (발행)', 'syncAll')
    .addToUi();
}

// ---------- 1. 설문지 만들기 ----------
// 파일 업로드 질문은 Apps Script로 만들 수 없어서 대표 이미지, 상세 이미지 두 질문만 설문지 편집 화면에서 직접 추가한다.

function setupForm() {
  const ss = SpreadsheetApp.getActive();
  if (responseSheet_(ss, true)) throw new Error('이 스프레드시트에는 이미 설문지가 연결되어 있습니다.');

  const form = FormApp.create('포트폴리오 작품 등록');
  form.setDescription('작품 정보를 입력하면 포트폴리오 사이트에 자동으로 발행됩니다. 본인만 사용합니다.');
  try { form.setEmailCollectionType(FormApp.EmailCollectionType.VERIFIED); } catch (e) { form.setCollectEmail(true); }
  form.setAllowResponseEdits(true);

  const text = (title, help, required) => form.addTextItem().setTitle(title).setHelpText(help || '').setRequired(!!required);
  const para = (title, help, required) => form.addParagraphTextItem().setTitle(title).setHelpText(help || '').setRequired(!!required);
  const choice = (title, values, help) => form.addMultipleChoiceItem().setTitle(title).setChoiceValues(values).setHelpText(help || '').setRequired(true);

  text(Q.title, '', true);
  text(Q.subtitle, '작품 목록과 상세 페이지 상단에 나오는 한 줄 소개');
  text(Q.category, '예: Open World Vista, Landmark, Level Art (같은 카테고리끼리 필터로 묶임)', true);
  text(Q.year, '숫자 4자리', true).setValidation(FormApp.createTextValidation().requireNumberBetween(1990, 2100).build());
  para(Q.description, '상세 페이지 Brief 첫 문단', true);
  para(Q.concept, 'Brief 두 번째 문단');
  para(Q.process, '한 줄에 하나씩 제목: 내용 형식 (예: Lighting: 달빛 하나를 키 라이트로 사용)');
  text(Q.tools, '쉼표로 구분 (예: Houdini, Blender, Substance 3D Designer)');
  text(Q.role, '예: Solo — layout, modeling, lighting');
  text(Q.duration, '예: 9 weeks');
  text(Q.engine, '예: Unreal Engine 5');
  para(Q.facts, '한 줄에 하나씩 항목: 값 형식 (예: Scale: 6.4 km²) — 첫 줄은 메인 목록에도 표시됨');
  text(Q.coverAlt, '대표 이미지를 볼 수 없는 사람을 위한 장면 설명');
  para(Q.captions, '상세 이미지 순서대로 한 줄에 하나씩, 비울 줄은 - 입력. 레이아웃 C는 1번 클레이, 2번 와이어프레임, 3~5번 디테일 컷');
  text(Q.link, 'https:// 로 시작하는 주소 (선택)').setValidation(FormApp.createTextValidation().requireTextIsUrl().build());
  choice(Q.layout, [LAYOUTS.C, LAYOUTS.A, LAYOUTS.B], 'C: 클레이 비교 + 브레이크다운 / A: 이미지를 크게 나열 / B: 이미지와 캡션을 번갈아 배치');
  choice(Q.mediaType, [MEDIA.image, MEDIA.video, MEDIA.mixed]);
  text(Q.vimeoUrl, '작품 유형이 동영상 또는 이미지 + 동영상일 때 (예: https://vimeo.com/123456789)');
  form.addMultipleChoiceItem().setTitle(Q.videoRatio).setChoiceValues(RATIOS);
  para(Q.videoDescription, '');
  choice(Q.visibility, [VISIBILITY.public, VISIBILITY.private], '비공개로 하면 사이트에서 내려감');

  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
  SpreadsheetApp.flush();
  log_('설문지 만들기', '완료', form.getEditUrl());
  notify_('설문지를 만들었습니다.\n\n편집 주소: ' + form.getEditUrl() +
    '\n\n편집 화면에서 파일 업로드 질문 2개를 직접 추가하세요.\n' +
    '- ' + Q.cover + ' (파일 1개, 이미지, 필수)\n- ' + Q.images + ' (최대 5개, 이미지)\n\n그다음 메뉴에서 2. 트리거 설치를 실행하세요.');
}

// ---------- 2. 트리거 설치 ----------

function installTriggers() {
  const ss = SpreadsheetApp.getActive();
  ScriptApp.getProjectTriggers()
    .filter((t) => ['onFormSubmitHandler', 'onEditHandler'].includes(t.getHandlerFunction()))
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('onFormSubmitHandler').forSpreadsheet(ss).onFormSubmit().create();
  ScriptApp.newTrigger('onEditHandler').forSpreadsheet(ss).onEdit().create();
  log_('트리거 설치', '완료', '설문 제출 시 자동 발행, 시트 수정 시 수정 시간 기록');
  notify_('트리거를 설치했습니다. 설문을 제출하면 자동으로 발행됩니다.');
}

// ---------- 3. 기존 작품 가져오기 ----------
// 사이트에 이미 있는 작품(data/projects.json)을 응답 시트에 행으로 추가한다. 이미지는 저장소 경로로 기록되어 다시 올리지 않는다.

function importExisting() {
  const cfg = config_();
  const gh = github_(cfg);
  const head = gh.head();
  const tree = gh.tree(head.tree);
  const list = tree['data/projects.json'] ? JSON.parse(gh.blobText(tree['data/projects.json'])) : [];

  const sheet = responseSheet_(SpreadsheetApp.getActive());
  ensureSystemColumns_(sheet);
  const { headers, index } = headerMap_(sheet);
  const have = new Set(columnValues_(sheet, index[SYS.id]).map(String));
  const rows = list.filter((p) => p && p.id && !have.has(p.id)).map((p) => projectToRow_(p, headers));
  if (rows.length) {
    const range = sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, headers.length);
    range.setNumberFormat('@');  // 값이 날짜·숫자로 바뀌지 않게 텍스트로 저장
    range.setValues(rows);
  }
  PropertiesService.getScriptProperties().setProperty('SEEDED', 'true');
  log_('기존 작품 가져오기', '완료', rows.length + '개 추가');
  notify_('기존 작품 ' + rows.length + '개를 시트에 추가했습니다. 이제 시트에서 수정하고 전체 동기화로 발행할 수 있습니다.');
}

// ---------- 트리거 ----------

function onFormSubmitHandler(e) {
  const sheet = e.range.getSheet();
  ensureSystemColumns_(sheet);
  const { index } = headerMap_(sheet);
  const r = e.range.getRow();
  const now = isoNow_();
  if (!sheet.getRange(r, index[SYS.created] + 1).getValue()) sheet.getRange(r, index[SYS.created] + 1).setValue(now);
  sheet.getRange(r, index[SYS.updated] + 1).setValue(now);
  try {
    syncAll_('설문 제출');
  } catch (err) {
    sheet.getRange(r, index[SYS.status] + 1).setValue('오류: ' + err.message);  // 자세한 내용은 발행 로그 시트
  }
}

// 시트에서 직접 고친 행은 수정 시간을 남기고, 전체 동기화가 필요하다고 표시한다.
function onEditHandler(e) {
  const sheet = e.range.getSheet();
  if (!sheet.getFormUrl() || e.range.getRow() < 2) return;
  const { index } = headerMap_(sheet);
  const sys = [SYS.id, SYS.created, SYS.updated, SYS.status].map((t) => index[t]);
  const c0 = e.range.getColumn() - 1, c1 = c0 + e.range.getNumColumns() - 1;
  let onlySystem = true;
  for (let c = c0; c <= c1; c++) if (!sys.includes(c)) onlySystem = false;
  if (onlySystem || index[SYS.updated] == null) return;
  const n = e.range.getNumRows();
  sheet.getRange(e.range.getRow(), index[SYS.updated] + 1, n, 1).setValues(Array(n).fill([isoNow_()]));
  sheet.getRange(e.range.getRow(), index[SYS.status] + 1, n, 1).setValues(Array(n).fill(['수정됨 — 전체 동기화 필요']));
}

// ---------- 전체 동기화 ----------

function syncAll() {
  const r = syncAll_('전체 동기화');
  notify_(r.changed ? '발행했습니다. 1~2분 뒤 사이트에 반영됩니다.\n커밋: ' + r.commit : '바뀐 내용이 없어 발행하지 않았습니다.');
}

function syncAll_(reason) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(60 * 1000)) throw new Error('다른 동기화가 진행 중입니다. 잠시 후 다시 실행하세요.');
  try {
    const cfg = config_();
    const props = PropertiesService.getScriptProperties();
    const sheet = responseSheet_(SpreadsheetApp.getActive());
    ensureSystemColumns_(sheet);
    const { headers, index } = headerMap_(sheet);
    const last = sheet.getLastRow();
    const rows = last > 1 ? sheet.getRange(2, 1, last - 1, headers.length).getValues() : [];

    const gh = github_(cfg);
    const head = gh.head();
    const tree = gh.tree(head.tree);
    const current = tree['data/projects.json'] ? JSON.parse(gh.blobText(tree['data/projects.json'])) : [];
    const currentById = {};
    current.forEach((p) => { if (p && p.id) currentById[p.id] = p; });

    // 행마다 변하지 않는 ID를 한 번만 붙인다.
    const ids = new Set(rows.map((row) => String(row[index[SYS.id]] || '').trim()).filter(Boolean));
    rows.forEach((row, k) => {
      if (String(row[index[SYS.id]] || '').trim()) return;
      const id = uniqueId_(cell_(row, index, Q.title), ids);
      ids.add(id);
      row[index[SYS.id]] = id;
      sheet.getRange(k + 2, index[SYS.id] + 1).setValue(id);
      if (!row[index[SYS.created]]) { row[index[SYS.created]] = isoNow_(); sheet.getRange(k + 2, index[SYS.created] + 1).setValue(row[index[SYS.created]]); }
    });

    // 기존 작품을 시트로 가져오지 않은 채 동기화하면 사이트의 작품이 지워지므로 막는다.
    if (props.getProperty('SEEDED') !== 'true' && current.some((p) => !ids.has(p.id))) {
      throw new Error('사이트에 시트에 없는 작품이 있습니다. 먼저 메뉴의 3. 기존 작품 가져오기를 실행하세요.');
    }

    const ctx = { tree, keep: new Set(), uploads: {}, cache: JSON.parse(props.getProperty('IMAGE_CACHE') || '{}'), used: {} };
    const projects = [];
    const status = [];
    const allowed = allowedEmails_();

    rows.forEach((row, k) => {
      const id = String(row[index[SYS.id]]).trim();
      const get = (title) => cell_(row, index, title);
      const email = EMAIL_HEADERS.map(get).find(Boolean);
      if (email && !allowed.includes(String(email).toLowerCase())) { status[k] = '거부: 허용되지 않은 응답자'; return; }
      try {
        const r = rowToProject_(get, id);
        if (r.visibility !== 'public') { status[k] = '비공개'; return; }
        if (projects.some((p) => p.id === id)) throw new Error('ID가 다른 행과 겹침');
        placeImages_(r, ctx);
        projects.push(r.project);
        status[k] = '발행됨' + (r.warnings.length ? ' (확인: ' + r.warnings.join(', ') + ')' : '');
      } catch (err) {
        const old = currentById[id];
        if (old && !projects.some((p) => p.id === id)) {
          keepProjectFiles_(old, ctx);
          projects.push(old);
          status[k] = '오류 (이전 버전 유지): ' + err.message;
        } else {
          status[k] = '오류: ' + err.message;
        }
      }
    });

    if (!projects.length && current.length && props.getProperty('ALLOW_EMPTY') !== 'true') {
      throw new Error('공개 작품이 0개가 되어 발행을 멈췄습니다. 의도한 것이면 스크립트 속성 ALLOW_EMPTY를 true로 설정하세요.');
    }

    let result;
    try {
      result = publish_(gh, head, projects, ctx, '포트폴리오 자동 발행: ' + reason);
    } catch (err) {
      writeStatus_(sheet, index, rows.map(() => '오류: 발행 실패, 사이트는 이전 상태 유지 (' + err.message.slice(0, 120) + ')'));
      throw err;
    }

    const cache = {};
    Object.keys(ctx.used).forEach((k) => { cache[k] = ctx.cache[k]; });
    props.setProperty('IMAGE_CACHE', JSON.stringify(cache));
    writeStatus_(sheet, index, status);
    log_(reason, result.changed ? '발행' : '변경 없음',
      result.changed ? `작품 ${projects.length}개, 파일 추가·변경 ${result.written}개, 삭제 ${result.removed}개, 커밋 ${result.commit.slice(0, 7)}` : `작품 ${projects.length}개`);
    return result;
  } catch (err) {
    log_(reason, '실패', err.message);
    throw err;
  } finally {
    lock.releaseLock();
  }
}

// ---------- 행 ↔ 작품 데이터 ----------

// 응답 시트의 한 행을 projects.json 항목으로 바꾼다. 이미지 경로(src)는 placeImages_가 채운다.
function rowToProject_(get, id) {
  const s = (title) => clean_(get(title));
  const warnings = [];
  const title = s(Q.title);
  if (!title) throw new Error('작품 제목이 비어 있음');
  const description = s(Q.description);
  if (!description) throw new Error('프로젝트 소개가 비어 있음');
  const visibility = choiceKey_(get(Q.visibility), VISIBILITY, 'public');

  const covers = imageRefs_(get(Q.cover));
  if (!covers.length) throw new Error('대표 이미지가 없음');
  let details = imageRefs_(get(Q.images));
  if (details.length > MAX_DETAIL) { warnings.push('상세 이미지는 5장까지만 사용'); details = details.slice(0, MAX_DETAIL); }
  const captions = clean_(get(Q.captions)).split('\n').map((t) => t.trim()).map((t) => (t === '-' ? '' : t));

  let mediaType = choiceKey_(get(Q.mediaType), MEDIA, 'image');
  let vimeoUrl = '';
  if (mediaType !== 'image') {
    vimeoUrl = vimeoEmbed_(s(Q.vimeoUrl));
    if (!vimeoUrl) { warnings.push('Vimeo 주소가 올바르지 않아 영상 제외'); mediaType = 'image'; }
  }
  let link = s(Q.link);
  if (link && !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(link)) { warnings.push('외부 링크 형식이 올바르지 않아 제외'); link = ''; }
  const y = parseInt(s(Q.year), 10);
  const layoutKey = s(Q.layout).charAt(0).toUpperCase();

  const project = {
    id,
    title,
    subtitle: s(Q.subtitle),
    category: s(Q.category),
    year: y >= 1900 && y <= 2100 ? y : '',
    description,
    concept: s(Q.concept),
    process: pairs_(get(Q.process), 'title', 'text'),
    tools: s(Q.tools).split(/[,·\n]/).map((t) => t.trim()).filter(Boolean),
    role: s(Q.role),
    duration: s(Q.duration),
    engine: s(Q.engine),
    facts: pairs_(get(Q.facts), 'label', 'value').filter((f) => f.label && f.value),
    cover: { src: '', alt: s(Q.coverAlt) || title },
    thumb: '',
    images: details.map((ref, i) => ({ src: '', caption: captions[i] || '' })),
    link,
    layout: LAYOUTS[layoutKey] ? layoutKey : 'C',
    mediaType,
    vimeoUrl,
    videoRatio: RATIOS.includes(s(Q.videoRatio)) ? s(Q.videoRatio) : '16:9',
    videoDescription: mediaType === 'image' ? '' : s(Q.videoDescription),
    visibility: 'public',
    createdAt: iso_(get(SYS.created)) || isoNow_(),
    updatedAt: iso_(get(SYS.updated)) || iso_(get(SYS.created)) || isoNow_(),
  };
  return { project, visibility, cover: covers[0], details, warnings };
}

// projects.json 항목을 응답 시트 행으로 바꾼다 (기존 작품 가져오기용).
function projectToRow_(p, headers) {
  const v = {};
  v[Q.title] = p.title || '';
  v[Q.subtitle] = p.subtitle || '';
  v[Q.category] = p.category || '';
  v[Q.year] = p.year == null ? '' : String(p.year);
  v[Q.description] = p.description || '';
  v[Q.concept] = p.concept || '';
  v[Q.process] = (p.process || []).map((n) => (n.title ? n.title + ': ' : '') + n.text).join('\n');
  v[Q.tools] = (p.tools || []).join(', ');
  v[Q.role] = p.role || '';
  v[Q.duration] = p.duration || '';
  v[Q.engine] = p.engine || '';
  v[Q.facts] = (p.facts || []).map((f) => f.label + ': ' + f.value).join('\n');
  v[Q.cover] = (p.cover && p.cover.src) || '';
  v[Q.coverAlt] = (p.cover && p.cover.alt) || '';
  v[Q.images] = (p.images || []).map((im) => im.src).join(', ');
  v[Q.captions] = (p.images || []).map((im) => im.caption || '-').join('\n');
  v[Q.link] = p.link || '';
  v[Q.layout] = LAYOUTS[p.layout] || LAYOUTS.C;
  v[Q.mediaType] = MEDIA[p.mediaType] || MEDIA.image;
  v[Q.vimeoUrl] = p.vimeoUrl || '';
  v[Q.videoRatio] = p.videoRatio || '16:9';
  v[Q.videoDescription] = p.videoDescription || '';
  v[Q.visibility] = VISIBILITY.public;
  v[SYS.id] = p.id;
  v[SYS.created] = p.createdAt || isoNow_();
  v[SYS.updated] = p.updatedAt || p.createdAt || isoNow_();
  v[SYS.status] = '가져옴';
  return headers.map((h) => (h in v ? v[h] : ''));
}

// ---------- 이미지 ----------

// 대표 이미지, 썸네일, 상세 이미지를 assets/projects/<id>/ 에 둘 경로를 정하고, 새로 올릴 파일을 ctx.uploads에 모은다.
function placeImages_(r, ctx) {
  const p = r.project;
  const base = 'assets/projects/' + p.id + '/';
  p.cover.src = placeImage_(r.cover, base + 'cover', WEB_WIDTH, ctx);
  if (r.cover.kind === 'repo') {
    const thumb = r.cover.path.replace(/[^/]+$/, 'thumb.jpg');
    p.thumb = ctx.tree[thumb] ? keepPath_(thumb, ctx) : p.cover.src;
  } else {
    p.thumb = placeImage_(r.cover, base + 'thumb', THUMB_WIDTH, ctx);
  }
  r.details.forEach((ref, i) => { p.images[i].src = placeImage_(ref, base + 'detail-' + (i + 1), WEB_WIDTH, ctx); });
}

function placeImage_(ref, pathNoExt, width, ctx) {
  if (ref.kind === 'repo') {
    if (!ctx.tree[ref.path]) throw new Error('저장소에 없는 이미지: ' + ref.path);
    return keepPath_(ref.path, ctx);
  }
  let file;
  try { file = DriveApp.getFileById(ref.id); } catch (e) { throw new Error('Drive 파일을 열 수 없음'); }
  if (!/^image\//.test(file.getMimeType())) throw new Error('이미지가 아닌 파일: ' + file.getName());
  if (file.getSize() > MAX_IMAGE_BYTES) throw new Error('이미지가 20MB를 넘음: ' + file.getName());

  const key = ref.id + ':' + file.getLastUpdated().getTime() + ':' + width + ':' + pathNoExt;
  const hit = ctx.cache[key];
  ctx.used[key] = true;
  if (hit && ctx.tree[hit.path] === hit.sha) return keepPath_(hit.path, ctx);  // 이미 올라간 같은 사본

  const blob = webCopy_(file, width);
  const type = String(blob.getContentType() || file.getMimeType());
  const ext = /png/.test(type) ? 'png' : /webp/.test(type) ? 'webp' : /gif/.test(type) ? 'gif' : 'jpg';
  const path = pathNoExt + '.' + ext;
  const bytes = blob.getBytes();
  const sha = gitBlobSha_(bytes);
  if (ctx.tree[path] !== sha) ctx.uploads[path] = bytes;  // 내용이 같으면 다시 올리지 않음
  ctx.cache[key] = { path, sha };
  return keepPath_(path, ctx);
}

// Drive가 만들어 두는 크기별 사본(thumbnailLink)을 받아 웹 게시용 사본으로 쓴다. 원본 파일은 바꾸지 않는다.
function webCopy_(file, width) {
  const auth = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  const meta = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(file.getId()) + '?fields=thumbnailLink',
    { headers: auth, muteHttpExceptions: true });
  if (meta.getResponseCode() === 200) {
    const link = JSON.parse(meta.getContentText()).thumbnailLink;
    if (link) {
      const res = UrlFetchApp.fetch(link.replace(/=s\d+$/, '') + '=w' + width, { headers: auth, muteHttpExceptions: true });
      if (res.getResponseCode() === 200 && /^image\//.test(String(res.getBlob().getContentType()))) return res.getBlob();
    }
  }
  if (file.getSize() > MAX_FALLBACK_BYTES) throw new Error('웹용 사본을 아직 만들 수 없음, 몇 분 뒤 다시 동기화: ' + file.getName());
  return file.getBlob();
}

function keepPath_(path, ctx) { ctx.keep.add(path); return path; }

function keepProjectFiles_(p, ctx) {
  [p.cover && p.cover.src, p.thumb].concat((p.images || []).map((im) => im.src))
    .filter((path) => path && ctx.tree[path]).forEach((path) => ctx.keep.add(path));
}

// 응답 시트의 이미지 칸 값: Forms 업로드는 Drive 주소, 가져온 기존 작품은 저장소 경로
function imageRefs_(cell) {
  return String(cell == null ? '' : cell).split(/[,\n]/).map((v) => v.trim()).filter(Boolean).map((v) => {
    if (/^assets\/projects\/[a-z0-9-]+\/[a-z0-9._-]+\.(jpe?g|png|webp|gif)$/i.test(v)) return { kind: 'repo', path: v };
    const m = v.match(/[?&]id=([\w-]{10,})/) || v.match(/\/d\/([\w-]{10,})/);
    if (m) return { kind: 'drive', id: m[1] };
    throw new Error('이미지 주소를 알 수 없음: ' + v.slice(0, 60));
  });
}

// ---------- GitHub 발행 (커밋 하나) ----------

function publish_(gh, head, projects, ctx, message) {
  const json = JSON.stringify(projects, null, 2) + '\n';
  const entries = planEntries_(ctx.tree, ctx.keep, Object.keys(ctx.uploads), gitBlobSha_(utf8_(json)));
  if (!entries.length) return { changed: false };
  entries.forEach((e) => {
    if (e.path === 'data/projects.json') e.content = json;
    else if (e.sha === undefined) e.sha = gh.createBlob(ctx.uploads[e.path]);
  });
  const tree = gh.createTree(head.tree, entries);
  const commit = gh.createCommit(message, tree, head.commit);
  gh.updateRef(commit);  // 여기서 실패하면 브랜치는 이전 커밋 그대로
  return {
    changed: true, commit,
    written: entries.filter((e) => e.sha !== null).length,
    removed: entries.filter((e) => e.sha === null).length,
  };
}

// 바뀐 파일만 고른다: projects.json(내용이 다를 때), 새 이미지, 더 이상 쓰지 않는 assets/projects/ 파일 삭제
function planEntries_(tree, keep, uploadPaths, jsonSha) {
  const entries = [];
  if (tree['data/projects.json'] !== jsonSha) entries.push({ path: 'data/projects.json', mode: '100644', type: 'blob' });
  uploadPaths.forEach((path) => entries.push({ path, mode: '100644', type: 'blob' }));
  Object.keys(tree).forEach((path) => {
    if (path.indexOf('assets/projects/') === 0 && !keep.has(path)) entries.push({ path, mode: '100644', type: 'blob', sha: null });
  });
  return entries;
}

function github_(cfg) {
  const api = 'https://api.github.com/repos/' + cfg.owner + '/' + cfg.repo;
  const call = (method, path, body) => {
    const opt = {
      method,
      muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    };
    if (body) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(body); }
    const res = UrlFetchApp.fetch(api + path, opt);
    const code = res.getResponseCode();
    const text = res.getContentText();
    if (code >= 300) throw new Error('GitHub ' + method.toUpperCase() + ' ' + path.split('?')[0] + ' ' + code + ' ' + text.slice(0, 160));
    return text ? JSON.parse(text) : {};
  };
  return {
    head() {
      const ref = call('get', '/git/ref/heads/' + cfg.branch);
      const commit = call('get', '/git/commits/' + ref.object.sha);
      return { commit: ref.object.sha, tree: commit.tree.sha };
    },
    tree(sha) {
      const t = call('get', '/git/trees/' + sha + '?recursive=1');
      if (t.truncated) throw new Error('저장소 파일 목록이 너무 커서 읽을 수 없음');
      const map = {};
      t.tree.forEach((e) => { if (e.type === 'blob') map[e.path] = e.sha; });
      return map;
    },
    blobText(sha) {
      const b = call('get', '/git/blobs/' + sha);
      return Utilities.newBlob(Utilities.base64Decode(String(b.content).replace(/\n/g, ''))).getDataAsString('UTF-8');
    },
    createBlob(bytes) { return call('post', '/git/blobs', { content: Utilities.base64Encode(bytes), encoding: 'base64' }).sha; },
    createTree(base, entries) { return call('post', '/git/trees', { base_tree: base, tree: entries }).sha; },
    createCommit(message, tree, parent) { return call('post', '/git/commits', { message, tree, parents: [parent] }).sha; },
    updateRef(sha) { call('patch', '/git/refs/heads/' + cfg.branch, { sha, force: false }); },
  };
}

// git이 파일을 구분하는 값(blob SHA-1). 같으면 이미 올라간 파일과 내용이 같다.
function gitBlobSha_(bytes) {
  const header = utf8_('blob ' + bytes.length + '\0');
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1, header.concat(Array.from(bytes)));
  return digest.map((b) => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
}

// ---------- 시트 도우미 ----------

function responseSheet_(ss, optional) {
  const sheet = ss.getSheets().find((s) => s.getFormUrl());
  if (!sheet && !optional) throw new Error('설문지에 연결된 응답 시트가 없습니다. 먼저 1. 설문지 만들기를 실행하세요.');
  return sheet || null;
}

function headerMap_(sheet) {
  const headers = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0].map((v) => String(v).trim());
  const index = {};
  headers.forEach((t, i) => { if (t && !(t in index)) index[t] = i; });
  return { headers, index };
}

function ensureSystemColumns_(sheet) {
  const { index } = headerMap_(sheet);
  [SYS.id, SYS.created, SYS.updated, SYS.status].forEach((t) => {
    if (index[t] == null) sheet.getRange(1, sheet.getLastColumn() + 1).setValue(t);
  });
}

function columnValues_(sheet, col) {
  const n = sheet.getLastRow() - 1;
  return n > 0 && col != null ? sheet.getRange(2, col + 1, n, 1).getValues().map((r) => r[0]).filter((v) => v !== '') : [];
}

function writeStatus_(sheet, index, status) {
  if (!status.length) return;
  const stamp = Utilities.formatDate(new Date(), TZ, 'MM-dd HH:mm');
  const values = [];
  for (let k = 0; k < status.length; k++) values.push([status[k] ? status[k] + ' · ' + stamp : '']);
  sheet.getRange(2, index[SYS.status] + 1, values.length, 1).setValues(values);
}

function cell_(row, index, title) { return index[title] == null ? '' : row[index[title]]; }

function log_(action, result, detail) {
  try {
    const ss = SpreadsheetApp.getActive();
    const sheet = ss.getSheetByName(LOG_SHEET) || ss.insertSheet(LOG_SHEET);
    if (sheet.getLastRow() === 0) sheet.appendRow(['시간', '작업', '결과', '내용']);
    sheet.appendRow([isoNow_(), action, result, String(detail || '').slice(0, 500)]);
  } catch (e) { console.error(e); }
}

function notify_(msg) {
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { console.log(msg); }  // 트리거로 실행되면 알림창 없이 기록만
}

// ---------- 값 정리 ----------

function config_() {
  const p = PropertiesService.getScriptProperties();
  const cfg = {
    token: p.getProperty('GITHUB_TOKEN'),
    owner: p.getProperty('GITHUB_OWNER'),
    repo: p.getProperty('GITHUB_REPO'),
    branch: p.getProperty('GITHUB_BRANCH') || 'main',
  };
  if (!cfg.token || !cfg.owner || !cfg.repo) throw new Error('스크립트 속성 GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO를 설정하세요 (README 참고).');
  if (![cfg.owner, cfg.repo, cfg.branch].every((v) => /^[A-Za-z0-9._-]+$/.test(v))) throw new Error('GitHub 저장소 설정 값에 쓸 수 없는 문자가 있습니다.');
  return cfg;
}

function allowedEmails_() {
  const list = (PropertiesService.getScriptProperties().getProperty('ALLOWED_EMAILS') || '').split(',').map((v) => v.trim().toLowerCase()).filter(Boolean);
  if (!list.length) list.push(String(Session.getEffectiveUser().getEmail()).toLowerCase());
  return list;
}

function uniqueId_(title, taken) {
  const base = String(title || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'project';
  let id = base;
  for (let n = 2; taken.has(id); n++) id = base + '-' + n;
  return id;
}

function clean_(v) {
  if (v == null) return '';
  return String(v).replace(/\r\n?/g, '\n').trim().slice(0, MAX_TEXT);
}

function pairs_(v, a, b) {
  return clean_(v).split('\n').map((t) => t.trim()).filter(Boolean).map((line) => {
    const i = line.indexOf(':');
    const o = {};
    o[a] = i > 0 ? line.slice(0, i).trim() : '';
    o[b] = i > 0 ? line.slice(i + 1).trim() : line;
    return o;
  });
}

function choiceKey_(v, map, fallback) {
  const t = clean_(v);
  const key = Object.keys(map).find((k) => map[k] === t || k === t);
  return key || fallback;
}

function vimeoEmbed_(raw) {
  const m = String(raw || '').trim().match(/^https:\/\/(?:www\.)?vimeo\.com\/(\d+)(?:\/([a-zA-Z0-9]+))?\/?(?:\?(.*))?$/) ||
    String(raw || '').trim().match(/^https:\/\/player\.vimeo\.com\/video\/(\d+)\/?(?:\?(.*))?$/);
  if (!m) return '';
  const query = m.length === 4 ? m[3] : m[2];
  let hash = m.length === 4 ? m[2] : '';
  if (!hash && query) { const h = query.match(/(?:^|&)h=([^&]*)/); if (h) hash = h[1]; }
  if (hash && !/^[a-zA-Z0-9]+$/.test(hash)) return '';
  return 'https://player.vimeo.com/video/' + m[1] + (hash ? '?h=' + hash : '');
}

function iso_(v) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, TZ, "yyyy-MM-dd'T'HH:mm:ssXXX");
  return clean_(v);
}

function isoNow_() { return iso_(new Date()); }

function utf8_(s) { return Utilities.newBlob(s).getBytes(); }
