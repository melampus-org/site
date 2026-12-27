import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

const docs = new URL('../docs/', import.meta.url);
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
test('a first visit stays under 150 KB', () => {
  const size = files.filter((f) => !/\.(png|txt)$|404|CNAME|nojekyll/.test(f)).reduce((n, f) => n + fs.statSync(new URL(f, docs)).size, 0);
  assert.ok(size < 150_000, `${size} bytes`);
});
test('Vietnamese and English pages point to each other and match', () => {
  const both = { vi: read('index.html'), en: read('en/index.html') };
  for (const [lang, html] of Object.entries(both)) {
    assert.ok(html.includes(`<html lang="${lang}">`), lang);
    for (const link of ['hreflang="vi" href="https://melampus.dev/"', 'hreflang="en" href="https://melampus.dev/en/"', 'hreflang="x-default" href="https://melampus.dev/en/"']) assert.ok(html.includes(link), `${lang}: ${link}`);
  }
  assert.ok(both.vi.includes('<a href="/en/"') && both.en.includes('<a href="/"'), 'a link to the other language');
  const shape = (html) => [...html.matchAll(/<(\w+)/g)].map(([, tag]) => tag).join(' ');
  assert.equal(shape(both.vi), shape(both.en), 'a part exists in one language only');
  assert.doesNotMatch(both.en.replace('Tiếng Việt', ''), /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i, 'Vietnamese left on the English page');
});
