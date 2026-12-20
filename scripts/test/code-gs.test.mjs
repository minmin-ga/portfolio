// Runs scripts/Code.gs against in-memory fakes of Sheets, Drive, Properties and the GitHub Git Data API.
// 실행: node scripts/test/code-gs.test.mjs .   (저장소 루트에서, Node 18 이상)
// Google·GitHub 계정 없이 Code.gs의 동기화 로직을 확인하는 테스트. 실제 저장소와 시트는 건드리지 않는다.
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';

const [repoDir = '.', outJson] = process.argv.slice(2);
const code = fs.readFileSync(path.join(repoDir, 'scripts/Code.gs'), 'utf8');

// ---------- byte helpers (Apps Script uses signed byte arrays) ----------
const toSigned = (buf) => Array.from(buf, (b) => (b > 127 ? b - 256 : b));
const toBuf = (arr) => Buffer.from(arr.map((b) => (b + 256) % 256));
const gitSha = (buf) => crypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${buf.length}\0`), buf])).digest('hex');

const Utilities = {
  DigestAlgorithm: { SHA_1: 'sha1' },
  computeDigest: (alg, bytes) => toSigned(crypto.createHash(alg).update(toBuf(bytes)).digest()),
  newBlob: (data) => {
    const buf = typeof data === 'string' ? Buffer.from(data, 'utf8') : toBuf(data);
    return { getBytes: () => toSigned(buf), getDataAsString: () => buf.toString('utf8') };
  },
  base64Encode: (bytes) => toBuf(bytes).toString('base64'),
  base64Decode: (s) => toSigned(Buffer.from(s, 'base64')),
  formatDate: (d, tz, fmt) => {
    const k = new Date(d.getTime() + 9 * 3600e3);
    const p = (n) => String(n).padStart(2, '0');
    const [Y, M, D, h, m, s] = [k.getUTCFullYear(), p(k.getUTCMonth() + 1), p(k.getUTCDate()), p(k.getUTCHours()), p(k.getUTCMinutes()), p(k.getUTCSeconds())];
    if (fmt === 'MM-dd HH:mm') return `${M}-${D} ${h}:${m}`;
    return `${Y}-${M}-${D}T${h}:${m}:${s}+09:00`;
  },
};

// ---------- fake spreadsheet ----------
class Sheet {
  constructor(name, formUrl, rows) { this.name = name; this.formUrl = formUrl; this.cells = rows || []; }
  getFormUrl() { return this.formUrl; }
  getName() { return this.name; }
  getLastRow() { let n = 0; this.cells.forEach((r, i) => { if (r && r.some((v) => v !== '' && v != null)) n = i + 1; }); return n; }
  getLastColumn() { let n = 0; this.cells.forEach((r) => r && r.forEach((v, j) => { if (v !== '' && v != null) n = Math.max(n, j + 1); })); return n; }
  appendRow(vals) { this.cells[this.getLastRow()] = vals.slice(); }
  getRange(r, c, nr = 1, nc = 1) {
    const sh = this;
    const at = (i, j) => { const row = sh.cells[r - 1 + i] || []; const v = row[c - 1 + j]; return v == null ? '' : v; };
    const put = (i, j, v) => { const ri = r - 1 + i; sh.cells[ri] = sh.cells[ri] || []; sh.cells[ri][c - 1 + j] = v; };
    return {
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => at(i, j))),
      getValue: () => at(0, 0),
      setValues: (v) => { assert.equal(v.length, nr); v.forEach((row, i) => { assert.equal(row.length, nc); row.forEach((x, j) => put(i, j, x)); }); },
      setValue: (v) => put(0, 0, v),
      setNumberFormat: () => {},
      getRow: () => r, getColumn: () => c, getNumRows: () => nr, getNumColumns: () => nc, getSheet: () => sh,
    };
  }
}
const headers = ['타임스탬프', '이메일 주소', '작품 제목', '부제목', '카테고리', '제작 연도', '프로젝트 소개', '디자인 콘셉트', '제작 과정', '제작 도구', '역할', '기간', '엔진', '추가 정보',
  '대표 이미지 설명', '이미지 캡션', '외부 링크', '레이아웃', '작품 유형', 'Vimeo 영상 주소', '영상 비율', '영상 설명', '공개 여부', '대표 이미지', '상세 이미지'];
const resp = new Sheet('설문지 응답 시트1', 'https://docs.google.com/forms/d/x/viewform', [headers.slice()]);
const sheets = [resp];
const ss = {
  getSheets: () => sheets, getSheetByName: (n) => sheets.find((s) => s.name === n) || null,
  insertSheet: (n) => { const s = new Sheet(n, null, []); sheets.push(s); return s; }, getId: () => 'ss1',
};
const props = {};
const PropertiesService = { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); } }) };

// ---------- fake Drive ----------
const drive = {};
const addDrive = (id, name, mime, size) => { drive[id] = { id, name, mime, bytes: crypto.randomBytes(size), updated: new Date('2026-12-20T10:00:00Z') }; };
let driveFetches = 0;
const DriveApp = {
  getFileById: (id) => {
    const f = drive[id]; if (!f) throw new Error('no access');
    return { getId: () => id, getName: () => f.name, getMimeType: () => f.mime, getSize: () => f.bytes.length, getLastUpdated: () => f.updated,
      getBlob: () => ({ getBytes: () => toSigned(f.bytes), getContentType: () => f.mime }) };
  },
};

// ---------- fake GitHub (Git Data API) ----------
const blobs = {}, trees = {}, commits = {};
let ref = null;
let failRefUpdate = false;
const putBlob = (buf) => { const sha = gitSha(buf); blobs[sha] = buf; return sha; };
const putTree = (map) => { const sha = crypto.createHash('sha1').update(JSON.stringify(Object.entries(map).sort())).digest('hex'); trees[sha] = map; return sha; };
const putCommit = (tree, parent, message) => { const sha = crypto.randomBytes(20).toString('hex'); commits[sha] = { tree, parent, message }; return sha; };
{
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
  const map = {};
  for (const f of [...walk(path.join(repoDir, 'assets')), path.join(repoDir, 'data/projects.json'), path.join(repoDir, 'index.html')]) {
    map[path.relative(repoDir, f).split(path.sep).join('/')] = putBlob(fs.readFileSync(f));
  }
  ref = putCommit(putTree(map), null, 'initial');
}
const headTree = () => trees[commits[ref].tree];
const res = (code, obj, blob) => ({ getResponseCode: () => code, getContentText: () => (obj === undefined ? '' : JSON.stringify(obj)), getBlob: () => blob });
const calls = [];
function github(method, p, body) {
  calls.push(method + ' ' + p);
  let m;
  if (method === 'get' && p === '/git/ref/heads/main') return res(200, { object: { sha: ref } });
  if (method === 'get' && (m = p.match(/^\/git\/commits\/(\w+)$/))) return res(200, { tree: { sha: commits[m[1]].tree } });
  if (method === 'get' && (m = p.match(/^\/git\/trees\/(\w+)\?recursive=1$/))) return res(200, { truncated: false, tree: Object.entries(trees[m[1]]).map(([path, sha]) => ({ path, sha, type: 'blob' })) });
  if (method === 'get' && (m = p.match(/^\/git\/blobs\/(\w+)$/))) return res(200, { content: blobs[m[1]].toString('base64').replace(/(.{60})/g, '$1\n'), encoding: 'base64' });
  if (method === 'post' && p === '/git/blobs') return res(201, { sha: putBlob(Buffer.from(body.content, 'base64')) });
  if (method === 'post' && p === '/git/trees') {
    const map = { ...trees[body.base_tree] };
    for (const e of body.tree) {
      if (e.sha === null) { assert.ok(map[e.path], 'deleting missing ' + e.path); delete map[e.path]; }
      else if (e.content !== undefined) map[e.path] = putBlob(Buffer.from(e.content, 'utf8'));
      else { assert.ok(blobs[e.sha], 'unknown blob'); map[e.path] = e.sha; }
    }
    return res(201, { sha: putTree(map) });
  }
  if (method === 'post' && p === '/git/commits') return res(201, { sha: putCommit(body.tree, body.parents[0], body.message) });
  if (method === 'patch' && p === '/git/refs/heads/main') {
    if (failRefUpdate) return res(422, { message: 'Update is not a fast forward' });
    assert.equal(commits[body.sha].parent, ref); assert.equal(body.force, false);
    ref = body.sha; return res(200, { object: { sha: ref } });
  }
  return res(404, { message: 'not found ' + method + ' ' + p });
}
const UrlFetchApp = {
  fetch: (url, opt = {}) => {
    const method = (opt.method || 'get').toLowerCase();
    const body = opt.payload ? JSON.parse(opt.payload) : undefined;
    let m;
    if ((m = url.match(/^https:\/\/api\.github\.com\/repos\/me\/portfolio(\/.*)$/))) {
      assert.equal(opt.headers.Authorization, 'Bearer ghp_test');
      return github(method, m[1], body);
    }
    if ((m = url.match(/^https:\/\/www\.googleapis\.com\/drive\/v3\/files\/([\w-]+)\?fields=thumbnailLink$/))) return res(200, { thumbnailLink: `https://lh3.googleusercontent.com/fake/${m[1]}=s220` });
    if ((m = url.match(/^https:\/\/lh3\.googleusercontent\.com\/fake\/([\w-]+)=w(\d+)$/))) {
      driveFetches++;
      const f = drive[m[1]];
      const out = Buffer.concat([Buffer.from('w' + m[2] + ':'), f.bytes.subarray(0, 64)]);  // stands in for a resized copy
      return res(200, undefined, { getContentType: () => 'image/jpeg', getBytes: () => toSigned(out) });
    }
    throw new Error('unexpected fetch ' + url);
  },
};

const ctx = vm.createContext({
  Utilities, PropertiesService, DriveApp, UrlFetchApp, console,
  SpreadsheetApp: { getActive: () => ss, flush: () => {}, getUi: () => { throw new Error('no ui in tests'); } },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'me@example.com' }) },
  ScriptApp: { getOAuthToken: () => 'oauth' },
});
vm.runInContext(code, ctx, { filename: 'Code.gs' });
const run = (expr) => vm.runInContext(expr, ctx);
const H = (t) => resp.cells[0].indexOf(t);
const rowOf = (id) => resp.cells.findIndex((r, i) => i > 0 && r[H('ID')] === id);
const siteJson = () => JSON.parse(blobs[headTree()['data/projects.json']].toString('utf8'));
const original = JSON.parse(fs.readFileSync(path.join(repoDir, 'data/projects.json'), 'utf8'));
let n = 0; const ok = (name) => console.log(`ok ${++n} - ${name}`);

// 0. blob sha matches git's own algorithm
{
  const f = path.join(repoDir, 'assets/projects/colossus-vale/thumb.jpg');
  const bytes = toSigned(fs.readFileSync(f));
  assert.equal(run('gitBlobSha_')(bytes), gitSha(fs.readFileSync(f)));
  ok('gitBlobSha_ equals git blob sha');
}
Object.assign(props, { GITHUB_TOKEN: 'ghp_test', GITHUB_OWNER: 'me', GITHUB_REPO: 'portfolio' });

// 1. guard: syncing before importing existing works must not wipe the site
assert.throws(() => run('syncAll_("test")'), /기존 작품 가져오기/);
assert.deepEqual(siteJson(), original);
ok('sync refuses to run before existing works are imported');

// 2. import → sync is a no-op: the round trip through the sheet keeps the site byte-identical
run('importExisting()');
assert.equal(resp.getLastRow(), 5);
const before = ref;
let r = run('syncAll_("test")');
assert.equal(r.changed, false, 'round trip changed the site');
assert.equal(ref, before);
assert.ok(resp.cells.slice(1, 5).every((row) => String(row[H('발행 상태')]).startsWith('발행됨')));
ok('imported works round-trip unchanged (no commit)');

// 3. form submission with Drive images, layout B, video, link
addDrive('DRIVEcover0001', 'cover.png', 'image/png', 4000);
['DRIVEdetail001', 'DRIVEdetail002', 'DRIVEdetail003'].forEach((id) => addDrive(id, id + '.jpg', 'image/jpeg', 3000));
const formRow = (over) => {
  const v = {
    '타임스탬프': new Date('2026-12-21T01:00:00Z'), '이메일 주소': 'me@example.com', '작품 제목': 'Test Work', '부제목': '테스트 부제목',
    '카테고리': 'Landmark', '제작 연도': 2026, '프로젝트 소개': '소개 문단', '디자인 콘셉트': '콘셉트 문단',
    '제작 과정': 'Composition: 구도 설명\nLighting: 조명: 달빛 하나', '제작 도구': 'Blender, Houdini', '역할': 'Solo', '기간': '3 weeks', '엔진': 'Unreal Engine 5',
    '추가 정보': 'Scale: 1 km\nRender: Lumen · real-time', '대표 이미지 설명': '대표 장면', '이미지 캡션': '첫 캡션\n-\n셋째 캡션', '외부 링크': 'https://www.artstation.com/artwork/abc',
    '레이아웃': 'B — 에디토리얼', '작품 유형': '이미지 + 동영상', 'Vimeo 영상 주소': 'https://vimeo.com/76979871', '영상 비율': '16:9', '영상 설명': '영상 설명 문장', '공개 여부': '공개',
    '대표 이미지': 'https://drive.google.com/open?id=DRIVEcover0001',
    '상세 이미지': 'https://drive.google.com/open?id=DRIVEdetail001, https://drive.google.com/open?id=DRIVEdetail002, https://drive.google.com/open?id=DRIVEdetail003',
    ...over,
  };
  return resp.cells[0].map((h) => (h in v ? v[h] : ''));
};
resp.cells.push(formRow({}));
const newRow = resp.cells.length;
run('onFormSubmitHandler')({ range: resp.getRange(newRow, 1, 1, resp.cells[0].length) });
let site = siteJson();
assert.equal(site.length, 5);
const t = site[4];
assert.equal(t.id, 'test-work');
assert.equal(t.layout, 'B');
assert.equal(t.mediaType, 'mixed');
assert.equal(t.vimeoUrl, 'https://player.vimeo.com/video/76979871');
assert.equal(t.cover.src, 'assets/projects/test-work/cover.jpg');
assert.equal(t.thumb, 'assets/projects/test-work/thumb.jpg');
assert.deepEqual(t.images.map((i) => i.src), [1, 2, 3].map((k) => `assets/projects/test-work/detail-${k}.jpg`));
assert.deepEqual(t.images.map((i) => i.caption), ['첫 캡션', '', '셋째 캡션']);
assert.deepEqual(t.process, [{ title: 'Composition', text: '구도 설명' }, { title: 'Lighting', text: '조명: 달빛 하나' }]);
assert.deepEqual(t.tools, ['Blender', 'Houdini']);
assert.equal(t.year, 2026);
assert.ok(headTree()['assets/projects/test-work/detail-3.jpg']);
assert.ok(blobs[headTree()['assets/projects/test-work/thumb.jpg']].toString().startsWith('w240:'));
assert.ok(blobs[headTree()['assets/projects/test-work/cover.jpg']].toString().startsWith('w2400:'));
assert.equal(commits[ref].parent, before, 'one commit per publish');
assert.deepEqual(site.slice(0, 4), original);
ok('form submission publishes JSON + 5 web copies in one commit, existing works untouched');

// 4. sync again: nothing re-downloaded or re-committed
const fetches = driveFetches, refBefore = ref;
r = run('syncAll_("again")');
assert.equal(r.changed, false); assert.equal(ref, refBefore); assert.equal(driveFetches, fetches);
ok('repeat sync skips unchanged images (no download, no commit)');

// 5. edit in sheet: change subtitle → onEdit marks row, sync republishes JSON only
resp.cells[newRow - 1][H('부제목')] = '바뀐 부제목';
run('onEditHandler')({ range: resp.getRange(newRow, H('부제목') + 1) });
assert.match(String(resp.cells[newRow - 1][H('발행 상태')]), /수정됨/);
const blobPosts = calls.filter((c) => c === 'post /git/blobs').length;
r = run('syncAll_("edit")');
assert.equal(r.changed, true);
assert.equal(siteJson()[4].subtitle, '바뀐 부제목');
assert.equal(calls.filter((c) => c === 'post /git/blobs').length, blobPosts, 'images re-uploaded on text edit');
ok('sheet edit is recorded and republished without re-uploading images');

// 6. private → removed from JSON and its files deleted from the repo
resp.cells[newRow - 1][H('공개 여부')] = '비공개';
run('syncAll_("private")');
site = siteJson();
assert.equal(site.length, 4);
assert.ok(!Object.keys(headTree()).some((p) => p.startsWith('assets/projects/test-work/')));
assert.ok(headTree()['assets/projects/colossus-vale/detail-5.jpg']);
assert.match(String(resp.cells[newRow - 1][H('발행 상태')]), /^비공개/);
ok('private work is unpublished and its images removed');

// 7. other respondent is rejected; invalid Vimeo falls back to image with a warning; missing cover is an error
resp.cells[newRow - 1][H('공개 여부')] = '공개';
resp.cells.push(formRow({ '이메일 주소': 'stranger@example.com', '작품 제목': 'Spam' }));
resp.cells.push(formRow({ '작품 제목': 'Bad Video', '레이아웃': 'A — 비주얼 갤러리', 'Vimeo 영상 주소': 'https://evil.example.com/1', '외부 링크': 'javascript:alert(1)' }));
resp.cells.push(formRow({ '작품 제목': 'No Cover', '대표 이미지': '' }));
run('syncAll_("mixed")');
site = siteJson();
const ids = site.map((p) => p.id);
assert.ok(ids.includes('test-work') && ids.includes('bad-video') && !ids.includes('spam') && !ids.includes('no-cover'));
const bad = site.find((p) => p.id === 'bad-video');
assert.equal(bad.mediaType, 'image'); assert.equal(bad.vimeoUrl, ''); assert.equal(bad.link, ''); assert.equal(bad.layout, 'A');
const st = (id) => String(resp.cells[rowOf(id)][H('발행 상태')]);
assert.match(st('spam'), /^거부/); assert.match(st('bad-video'), /^발행됨 \(확인: Vimeo/); assert.match(st('no-cover'), /^오류: 대표 이미지/);
ok('rejected respondent, invalid video/link and missing cover are handled');

// 8. a broken edit to a published work keeps its previous version on the site
resp.cells[rowOf('frost-archive')][H('대표 이미지')] = 'assets/projects/frost-archive/missing.jpg';
run('syncAll_("broken")');
assert.deepEqual(siteJson().find((p) => p.id === 'frost-archive'), original.find((p) => p.id === 'frost-archive'));
assert.ok(headTree()['assets/projects/frost-archive/detail-1.jpg']);
assert.match(st('frost-archive'), /^오류 \(이전 버전 유지\)/);
resp.cells[rowOf('frost-archive')][H('대표 이미지')] = 'assets/projects/frost-archive/cover.jpg';
ok('row error keeps the previously published version');

// 9. GitHub failure at the last step leaves the site exactly as it was
const refKeep = ref, jsonKeep = JSON.stringify(siteJson());
resp.cells[newRow - 1][H('부제목')] = '실패할 수정';
failRefUpdate = true;
assert.throws(() => run('syncAll_("fail")'), /GitHub PATCH/);
failRefUpdate = false;
assert.equal(ref, refKeep); assert.equal(JSON.stringify(siteJson()), jsonKeep);
assert.match(st('test-work'), /발행 실패, 사이트는 이전 상태 유지/);
ok('failed publish keeps the previous site state');

// 10. all private → refuses to empty the site
const savedVis = resp.cells.map((row) => row[H('공개 여부')]);
resp.cells.forEach((row, i) => { if (i > 0) row[H('공개 여부')] = '비공개'; });
assert.throws(() => run('syncAll_("empty")'), /0개/);
assert.equal(ref, refKeep);
resp.cells.forEach((row, i) => { row[H('공개 여부')] = savedVis[i]; });
ok('refuses to publish an empty site');

// 11. final publish for the render test
run('syncAll_("final")');
const log = sheets.find((s) => s.name === '발행 로그');
assert.ok(log && log.getLastRow() > 5);
ok('log sheet records runs (' + (log.getLastRow() - 1) + ' entries)');
if (outJson) fs.writeFileSync(outJson, JSON.stringify({ json: siteJson(), files: Object.fromEntries(Object.entries(headTree()).filter(([p]) => p.startsWith('assets/projects/test-work/') || p.startsWith('assets/projects/bad-video/')).map(([p, sha]) => [p, sha])) }, null, 2));
console.log('all passed');
