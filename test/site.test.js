import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const docs = process.env.DOCS ? pathToFileURL(`${process.env.DOCS}/`) : new URL('../docs/', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, docs), 'utf8');
const files = fs.readdirSync(docs, { recursive: true }).map(String).filter((f) => fs.statSync(new URL(f, docs)).isFile());
const pages = files.filter((f) => f.endsWith('.html'));

test('every page is locked to our own files', () => {
  assert.ok(pages.length >= 2);
  for (const f of pages) {
    const html = read(f);
    const rule = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] ?? '';
    for (const part of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "base-uri 'none'", "form-action 'none'"]) assert.ok(rule.includes(part), `${f}: ${part}`);
    assert.doesNotMatch(rule, /unsafe|https?:|\*/, f);
    assert.ok(html.indexOf('Content-Security-Policy') < html.search(/<(script|link)/), `${f}: the rule must come first`);
    assert.doesNotMatch(html, /<script(?![^>]*\ssrc="\/)|<style|\sstyle="|\son\w+="|<form|<iframe/, `${f}: inline code or a form`);
    assert.doesNotMatch(html, /<(script|img|link rel="stylesheet")[^>]*(src|href)="(https?:)?\/\//, `${f}: a file from another site`);
  }
});
test('every file a page points to exists', () => {
  for (const f of pages) for (const [, path] of read(f).matchAll(/(?:src|href)="\/([^"#]*)"/g)) assert.ok(files.includes(path.replace(/^$|(?<=\/)$/, 'index.html')), `${f}: /${path}`);
  for (const [, path] of read('style.css').matchAll(/url\(([^)]+)\)/g)) assert.ok(files.includes(path), path);
});
test('scripts store nothing and send nothing', () => {
  for (const f of files.filter((f) => f.endsWith('.js'))) assert.doesNotMatch(read(f), /cookie|localStorage|sessionStorage|indexedDB|fetch\(|sendBeacon|XMLHttpRequest|WebSocket|eval\(|innerHTML/, f);
});
test('nothing unfinished, private or secret is shipped', () => {
  for (const f of files.filter((f) => /\.(html|js|css|txt)$/.test(f) && !f.startsWith('fonts/'))) {
    assert.doesNotMatch(read(f), /bản nháp|sắp có|coming soon|lorem|TODO/i, f);
    assert.doesNotMatch(read(f), /PRIVATE KEY|AKIA[0-9A-Z]{16}|gh[pousr]_\w{30}|[\w.]+@[\w-]+\.\w+/, f);
  }
});
test('the address and the security contact are right', () => {
  assert.equal(read('CNAME').trim(), 'melampus.dev');
  assert.ok(files.includes('.nojekyll'), '.nojekyll keeps .well-known online');
  assert.ok(new Date(read('.well-known/security.txt').match(/^Expires: (.*)$/m)[1]) > new Date(), 'renew security.txt');
});
test('a first visit to any page stays under 260 KB, and all but the covers under 150 KB', () => {
  const size = (f) => fs.statSync(new URL(f, docs)).size;
  const shared = files.filter((f) => /\.(css|woff2|js|svg)$/.test(f)).reduce((n, f) => n + size(f), 0);
  for (const f of pages) {
    const first = [...read(f).matchAll(/<img src="\/([^"]+)"(?![^>]*loading="lazy")/g)].reduce((n, [, i]) => n + size(i), 0);
    assert.ok(shared + size(f) < 150_000, `${f}: ${shared + size(f)} bytes`);
    assert.ok(shared + size(f) + first < 260_000, `${f}: ${shared + size(f) + first} bytes with covers`);
  }
});
test('every page exists in Vietnamese and English, and the two match', () => {
  const link = (html, lang) => html.match(new RegExp(`hreflang="${lang}" href="https://melampus.dev(/[^"]*)"`))?.[1];
  const file = (at) => `${at.slice(1)}index.html`;
  const shape = (html) => [...html.matchAll(/<(\w+)/g)].map(([, tag]) => tag).filter((tag) => tag !== 'mark').join(' ');
  for (const f of pages.filter((f) => f !== '404.html')) {
    const html = read(f), en = f.startsWith('en/'), at = `/${f.replace('index.html', '')}`;
    assert.ok(html.includes(`<html lang="${en ? 'en' : 'vi'}">`), f);
    assert.equal(link(html, en ? 'en' : 'vi'), at, f);
    const twin = read(file(link(html, en ? 'vi' : 'en')));
    assert.equal(link(twin, en ? 'en' : 'vi'), at, `${f}: the other language doesn't point back`);
    assert.equal(shape(html).replace(' p div section article', ' div section article'), shape(twin).replace(' p div section article', ' div section article'), `${f}: a part exists in one language only`);
    if (!en) continue;
    // Vietnamese words the English pages talk about.
    const text = html.replace(/<(\w+)[^>]* lang="vi"[^>]*>.*?<\/\1>/gs, '').replace(/ệ|phở|bún|Việt|Chào bạn/gi, '');
    assert.doesNotMatch(text, /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i, `${f}: Vietnamese left on an English page`);
  }
});
test('links to other sites go only where we mean them to', () => {
  for (const f of pages) for (const [, url] of read(f).matchAll(/<a [^>]*href="(https?:[^"]+)"/g)) assert.match(url, /^https:\/\//, `${f}: ${url}`);
  const list = pages.map((f) => `/${f.replace('index.html', '')}`).filter((p) => p !== '/404.html');
  const map = [...read('sitemap.xml').matchAll(/<loc>https:\/\/melampus\.dev([^<]+)/g)].map(([, p]) => p);
  assert.deepEqual(map.sort(), list.sort(), 'sitemap.xml lists every page');
});
