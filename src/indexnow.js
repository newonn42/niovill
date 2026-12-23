/* IndexNow: 내용이 바뀌면 Bing(→ ChatGPT 검색) 등에 "새로 읽어 가세요" 알림
   - 키는 처음 쓸 때 만들어 settings에 저장, /indexnow/<키>.txt 로 확인 파일 제공
   - 대표 주소(site_url)가 있을 때만 보냄 */
import { getSetting, setSetting } from './telegram.js';
import { PAGES } from './home.js';

export async function indexNowKey(db) {
  let key = await getSetting(db, 'indexnow_key');
  if (!key || !/^[a-f0-9]{32}$/.test(key)) {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    key = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    await setSetting(db, 'indexnow_key', key, 'system');
  }
  return key;
}

export async function pingIndexNow(env) {
  try {
    const site = await getSetting(env.DB, 'site_url');
    if (!site || !site.startsWith('https://')) return { ok: false, skipped: 'no site_url' };
    const key = await indexNowKey(env.DB);
    const host = new URL(site).host;
    const urlList = PAGES.filter((p) => p !== '/apply' && p !== '/privacy').map((p) => site + p).concat([site + '/llms.txt']);
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key, keyLocation: site + '/indexnow/' + key + '.txt', urlList }),
      signal: ctl.signal
    });
    clearTimeout(t);
    return { ok: r.status === 200 || r.status === 202, status: r.status };
  } catch (e) {
    console.log('indexnow failed:', e && e.message);
    return { ok: false };
  }
}
