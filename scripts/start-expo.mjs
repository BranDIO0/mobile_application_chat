import os from 'node:os';
import { spawn } from 'node:child_process';

const VIRTUAL_NAME_RE =
  /vmware|vmnet|virtualbox|vbox|vethernet|wsl|docker|hyper-v|openvpn|wintun|tap|tailscale|zerotier|hamachi|loopback/i;
const PREFERRED_NAME_RE = /^(wlan|wi-fi|wifi|en0|eth0|ethernet$)/i;

function detectLanIp() {
  const ifaces = os.networkInterfaces();
  const candidates = [];

  for (const [name, list] of Object.entries(ifaces)) {
    if (!list) continue;
    for (const info of list) {
      if (info.family !== 'IPv4' || info.internal) continue;
      if (info.address.startsWith('169.254.')) continue; // link-local

      let score = 0;
      if (VIRTUAL_NAME_RE.test(name)) score -= 100;
      // VirtualBox host-only default subnet (192.168.56.x)
      if (info.address.startsWith('192.168.56.')) score -= 90;
      // VMware typical host-only/NAT virtual adapter (.1 gateway on host)
      if (info.address.endsWith('.1') && /vmnet|ethernet \d+/i.test(name)) score -= 80;
      if (PREFERRED_NAME_RE.test(name)) score += 50;
      if (info.address.startsWith('192.168.') || info.address.startsWith('10.')) score += 10;

      candidates.push({ name, address: info.address, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0] ?? null;
}

const args = process.argv.slice(2);
const env = { ...process.env };
const isTunnelOrLocal = args.includes('--tunnel') || args.includes('--localhost');

if (!isTunnelOrLocal && !env.REACT_NATIVE_PACKAGER_HOSTNAME) {
  const best = detectLanIp();
  if (best && best.score >= 0) {
    env.REACT_NATIVE_PACKAGER_HOSTNAME = best.address;
    console.log(
      `[HEy! Chat] Verwende Netzwerk-Adapter "${best.name}" (${best.address}) für Expo Go QR-Code`,
    );
  }
}

const isWin = process.platform === 'win32';
const child = spawn(
  isWin ? 'cmd.exe' : 'npx',
  isWin ? ['/c', 'npx', 'expo', 'start', ...args] : ['expo', 'start', ...args],
  { stdio: 'inherit', env },
);

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
