const dgram = require('dgram');
const NTP_PORT = 123;

const NTP_EPOCH_OFFSET = 2208988800;
const NTP_PACKET_SIZE = 48;

let server = null;
let cachedTime = null;
let lastSyncTime = 0;

function createNtpPacket() {
  const buffer = Buffer.alloc(NTP_PACKET_SIZE);
  buffer[0] = 0x1C;
  buffer[1] = 0x00;
  buffer[2] = 0x00;
  buffer[3] = 0x00;
  
  const now = Date.now() / 1000 + NTP_EPOCH_OFFSET;
  const intPart = Math.floor(now);
  const fracPart = Math.floor((now - intPart) * 0xFFFFFFFF);
  
  buffer.writeUInt32BE(intPart, 40);
  buffer.writeUInt32BE(fracPart, 44);
  
  return buffer;
}

function getNtpTime() {
  const now = Date.now();
  if (cachedTime && (now - lastSyncTime) < 60000) {
    return cachedTime;
  }
  return now;
}

function startNtpServer() {
  try {
    server = dgram.createSocket('udp4');
    
    server.on('message', (msg, rinfo) => {
      const response = createNtpPacket();
      server.send(response, rinfo.port, rinfo.address);
    });
    
    server.on('error', (err) => {
      console.error('NTP Server error:', err);
    });

    server.bind(NTP_PORT, () => {
      console.log(`NTP Server running on port ${NTP_PORT}`);
    });

    cachedTime = Date.now();
    lastSyncTime = Date.now();

    setInterval(() => {
      cachedTime = Date.now();
      lastSyncTime = Date.now();
    }, 60000);

  } catch (error) {
    console.log('NTP Server not available, using system time');
  }
}

function stopNtpServer() {
  if (server) {
    server.close();
    server = null;
  }
}

module.exports = {
  startNtpServer,
  stopNtpServer,
  getNtpTime
};
