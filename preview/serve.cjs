// Local preview of the Home Screen widget. Never published.
const fs = require('fs');
const http = require('http');
const path = require('path');

const files = {
  '/': [path.join(__dirname, 'index.html'), 'text/html'],
  '/widget.js': [path.join(__dirname, '..', 'public', 'LanguagesWidget.js'), 'text/javascript'],
};

http
  .createServer((req, res) => {
    const found = files[req.url.split('?')[0]];
    if (!found) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': `${found[1]}; charset=utf-8`, 'cache-control': 'no-store' });
    res.end(fs.readFileSync(found[0]));
  })
  .listen(8091, '127.0.0.1');
