const http = require('http');
const options = { hostname: 'localhost', port: 4000, path: '/health', agent: false };
const req = http.get(options, (res) => {
  console.log('HTTP ' + res.statusCode);
  let data = '';
  res.on('data', (d) => data += d);
  res.on('end', () => console.log(data));
});
req.on('error', (e) => console.log('Error: ' + e.message));
req.end();