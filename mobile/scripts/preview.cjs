const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../dist');
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.ttf':'font/ttf','.ico':'image/x-icon'};
http.createServer((req,res)=>{
  const requested = path.resolve(root, '.' + new URL(req.url,'http://localhost').pathname);
  if(!requested.startsWith(root+path.sep)&&requested!==root){res.writeHead(403).end();return;}
  const file = fs.existsSync(requested)&&fs.statSync(requested).isFile()?requested:path.join(root,'index.html');
  res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(file).pipe(res);
}).listen(4173,'127.0.0.1',()=>console.log('Preview: http://127.0.0.1:4173'));
