import 'server-only';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { liveVersion } from './store';

/** Execute checkout() from the currently-live version of cart.mjs in a child process (so shipping a fix is a real code swap). */
export function runCheckout(items: { id: string; qty: number }[], codes: string[]): Promise<{ ok: boolean; result?: unknown; error?: string; stack?: string; version: number }> {
  const lv = liveVersion();
  const dir = path.join(os.tmpdir(), 'naughty-or-ship', 'live');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `cart-v${lv.version}.mjs`);
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== lv.code) fs.writeFileSync(file, lv.code);
  const script = `import(${JSON.stringify('file://' + file)}).then(m=>{try{const r=m.checkout(${JSON.stringify(items)},${JSON.stringify(codes)});process.stdout.write(JSON.stringify({ok:true,result:r}))}catch(e){process.stdout.write(JSON.stringify({ok:false,error:e.name+': '+e.message,stack:String(e.stack).split('\\n').slice(0,4).join('\\n')}))}})`;
  return new Promise((resolve) => {
    execFile(process.execPath, ['--input-type=module', '-e', script], { timeout: 5000 }, (err, stdout) => {
      try {
        resolve({ ...JSON.parse(stdout), version: lv.version });
      } catch {
        resolve({ ok: false, error: String(err?.message || 'checkout process failed'), version: lv.version });
      }
    });
  });
}
