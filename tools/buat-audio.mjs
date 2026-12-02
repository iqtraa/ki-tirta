// Membuat audio contoh dengan suara Windows (David/Zira). HANYA untuk prototipe; audio ujian resmi direkam Unit Bahasa.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SET } from '../lib/contoh.mjs';
const akar = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(akar, 'audio');
fs.mkdirSync(out, { recursive: true });
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
for (const [k, bg, , , , stim, qs] of SET) {
  if (bg !== 'L') continue;
  const suara = { M: 'Microsoft David Desktop', W: 'Microsoft Zira Desktop' };
  const baris = stim.split('\n').map(x => `<voice name="${suara[x[0]]}">${esc(x.slice(2).trim())}</voice><break time="400ms"/>`).join('');
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US"><prosody rate="-8%">${baris}</prosody><break time="700ms"/>${qs.map(q => `<voice name="${suara.M}">${esc(q[0])}</voice><break time="900ms"/>`).join('')}</speak>`;
  const f = path.join(out, `contoh-${k}.wav`), x = path.join(out, `${k}.ssml`);
  fs.writeFileSync(x, ssml);
  execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; $f=New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,'Sixteen','Mono'); $s.SetOutputToWaveFile('${f}',$f); $s.SpeakSsml([IO.File]::ReadAllText('${x}')); $s.Dispose()`]);
  fs.rmSync(x); console.log(k, fs.statSync(f).size);
}
