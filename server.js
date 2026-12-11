const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const MAX_PROXY_BODY = 50 * 1024 * 1024; // 50MB limit for proxy responses

function isValidDate(s) { return /^\d{8}$/.test(s); }
function isValidTime(s) { return /^\d{4}$/.test(s); }

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function proxyGet(targetUrl, req, res) {
  const parsed = new URL(targetUrl);
  const options = {
    hostname: parsed.hostname,
    port: 443,
    path: parsed.pathname + parsed.search,
    method: 'GET',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Referer': 'https://quote.eastmoney.com/',
      'Accept': '*/*',
    },
  };
  let responded = false;
  const reply = (status, body) => {
    if (responded || res.writableEnded) return;
    responded = true;
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(body);
  };
  const proxyReq = https.request(options, (proxyRes) => {
    let body = '';
    let totalLen = 0;
    proxyRes.on('data', chunk => {
      if (responded) return;
      totalLen += chunk.length;
      if (totalLen > MAX_PROXY_BODY) {
        proxyRes.destroy();
        proxyReq.destroy();
        reply(502, JSON.stringify({ error: 'Response too large' }));
        return;
      }
      body += chunk;
    });
    proxyRes.on('error', (err) => {
      reply(502, JSON.stringify({ error: err.message }));
    });
    proxyRes.on('end', () => {
      if (responded) return;
      // Strip JSONP wrapper if present
      const match = body.match(/^\w+\(([\s\S]+)\);?\s*$/);
      reply(200, match ? match[1] : body);
    });
  });
  proxyReq.on('error', (err) => {
    console.error('Proxy error:', targetUrl, err.message);
    reply(502, JSON.stringify({ error: err.message }));
  });
  proxyReq.end();
}

http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    res.writeHead(204); res.end(); return;
  }

  const urlPath = req.url.split('?')[0];

  // /api/getdecryptkey → returns Datas header + mcode for decryption
  if (urlPath === '/api/getdecryptkey') {
    const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?') + 1) : '';
    const params = new URLSearchParams(qs);
    const date = params.get('date') || '20260625';
    const time = params.get('time') || '1500';
    if (!isValidDate(date) || !isValidTime(time)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid date/time' }));
      return;
    }
    // Fetch mcode
    const mcodeReq = https.request({
      hostname: 'quote.eastmoney.com',
      port: 443,
      path: '/stockhotmap/api/getmcode',
      method: 'POST',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://quote.eastmoney.com/',
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': '0',
      },
    }, (mcodeRes) => {
      let body = '';
      mcodeRes.on('data', c => body += c);
      mcodeRes.on('end', () => {
        // Fetch getquotedata to get Datas header
        const quoteReq = https.request({
          hostname: 'quote.eastmoney.com',
          port: 443,
          path: `/stockhotmap/api/getquotedata?type=1&date=${date}&time=${time}`,
          method: 'GET',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Referer': 'https://quote.eastmoney.com/',
          },
        }, (quoteRes) => {
          const datas = quoteRes.headers['datas'] || '';
          let mcode = '';
          try { mcode = JSON.parse(body).mcode || ''; } catch(e) {}
          const mcodeSuffix = mcode.includes('|') ? mcode.substring(mcode.indexOf('|') + 1) : mcode;
          res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ datas, mcodeSuffix }));
        });
        quoteReq.on('error', (e) => {
          res.writeHead(502, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: e.message }));
        });
        quoteReq.end();
      });
    });
    mcodeReq.on('error', (e) => {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    });
    mcodeReq.end();
    return;
  }

  // /api/getdecryptkey_history/{date}/{time} → returns Datas header + mcode for history decryption
  if (urlPath.startsWith('/api/getdecryptkey_history/')) {
    const parts = urlPath.split('/');
    const date = parts[3] || '20260625';
    const time = parts[4] || '1500';
    if (!isValidDate(date) || !isValidTime(time)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid date/time' }));
      return;
    }
    const mcodeReq = https.request({
      hostname: 'quote.eastmoney.com',
      port: 443,
      path: '/stockhotmap/api/getmcode',
      method: 'POST',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://quote.eastmoney.com/',
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': '0',
      },
    }, (mcodeRes) => {
      let body = '';
      mcodeRes.on('data', c => body += c);
      mcodeRes.on('end', () => {
        const quoteReq = https.request({
          hostname: 'quote.eastmoney.com',
          port: 443,
          path: `/stockhotmap/api/getquotedata_history/${date}/${time}`,
          method: 'GET',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Referer': 'https://quote.eastmoney.com/',
          },
        }, (quoteRes) => {
          const datas = quoteRes.headers['datas'] || '';
          let mcode = '';
          try { mcode = JSON.parse(body).mcode || ''; } catch(e) {}
          const mcodeSuffix = mcode.includes('|') ? mcode.substring(mcode.indexOf('|') + 1) : mcode;
          res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ datas, mcodeSuffix }));
        });
        quoteReq.on('error', (e) => {
          res.writeHead(502, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: e.message }));
        });
        quoteReq.end();
      });
    });
    mcodeReq.on('error', (e) => {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    });
    mcodeReq.end();
    return;
  }

  // /api/stocklist → push2.eastmoney.com/api/qt/clist/get
  if (urlPath === '/api/stocklist') {
    const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    proxyGet(`https://push2.eastmoney.com/api/qt/clist/get${qs}`, req, res);
    return;
  }

  // /api/trends → push2.eastmoney.com/api/qt/stock/trends2/get
  if (urlPath === '/api/trends') {
    const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    proxyGet(`https://push2.eastmoney.com/api/qt/stock/trends2/get${qs}`, req, res);
    return;
  }

  // /api/* → quote.eastmoney.com/stockhotmap/api/*
  if (urlPath.startsWith('/api/')) {
    const target = `https://quote.eastmoney.com/stockhotmap${req.url}`;
    proxyGet(target, req, res);
    return;
  }

  // Static files
  let filePath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\//, '');
  filePath = path.resolve(__dirname, filePath);
  if (filePath !== __dirname && !filePath.startsWith(__dirname + path.sep)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  const ext = path.extname(filePath);
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not Found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT, () => {
  console.log(`大盘星图 http://localhost:${PORT}`);
});
