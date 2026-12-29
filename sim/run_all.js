// Runs every report in parallel processes and writes the .txt files next to this script: node run_all.js
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const jobs = {
  calibrate: ['calibrate'], careers: ['careers'],
  loadouts_average: ['loadouts', 'average'], loadouts_weak: ['loadouts', 'weak'],
  matches: [],
};
for (const [name, args] of Object.entries(jobs)) {
  const fd = fs.openSync(path.join(__dirname, name + '.txt'), 'w');
  spawn(process.execPath, [path.join(__dirname, name === 'matches' ? 'matches.js' : 'sim.js'), ...args], { stdio: ['ignore', fd, fd] })
    .on('exit', code => console.log(name, 'exit', code));
}
