const os = require('os');

function getSystemInfo() {
  return {
    node: process.version,
    platform: `${os.type()} ${os.release()}`,
    cpu: os.cpus()[0]?.model || '',
    memoryGB: Number((os.totalmem() / 1024 / 1024 / 1024).toFixed(1))
  };
}

module.exports = { getSystemInfo };
