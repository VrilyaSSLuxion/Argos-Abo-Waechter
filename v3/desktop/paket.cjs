'use strict';
/**
 * @file Baut die Windows-Version: Programmordner (Electron) und Setup.exe (NSIS).
 * Aufruf: npm run exe   (führt vorher „vite build“ aus)
 *
 * Ergebnis in release/:
 *   build-<Datum>/Argos-Abo-Waechter-win32-x64/   – fertiger Programmordner
 *   Argos-Abo-Waechter_v3_Setup.exe                – Installer (bei vorhandener Datei: _2, _3 …)
 * Vorhandene Dateien werden nie überschrieben.
 *
 * WICHTIG: Ins Programm kommen nur dist/, desktop/ und package.json –
 * niemals data/ (private Startdaten) oder Quellcode.
 */
const { packager } = require('@electron/packager');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { getMakeNsisPath, nsisChecksums } = require('app-builder-lib/out/toolsets/windows.js');

const WURZEL = path.join(__dirname, '..');
const paket = JSON.parse(fs.readFileSync(path.join(WURZEL, 'package.json'), 'utf8'));
const HAUPT = String(paket.version).split('.')[0];

/** @returns {string} Zeitstempel für Ordnernamen. */
function stempel() {
  const d = new Date();
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}`;
}

/**
 * Freier Dateiname (vorhandene Dateien werden nie überschrieben).
 * @param {string} ordner @param {string} stamm @param {string} endung
 * @returns {string}
 */
function freieDatei(ordner, stamm, endung) {
  for (let i = 1; ; i++) {
    const p = path.join(ordner, i === 1 ? `${stamm}${endung}` : `${stamm}_${i}${endung}`);
    if (!fs.existsSync(p)) return p;
  }
}

/**
 * Was ins Programm darf: nur dist/, desktop/main.cjs, desktop/preload.cjs und package.json.
 * @param {string} p - Pfad relativ zum Projekt (mit führendem /).
 * @returns {boolean} true = weglassen.
 */
function weglassen(p) {
  if (p === '') return false;
  if (/^\/dist(\/|$)/.test(p)) return false;
  if (p === '/package.json' || p === '/desktop' || p === '/desktop/main.cjs' || p === '/desktop/preload.cjs') return false;
  return true;
}

(async () => {
  if (!fs.existsSync(path.join(WURZEL, 'dist', 'index.html'))) throw new Error('dist fehlt – zuerst „vite build“');
  // v3: Bau-Ordner wählbar (z. B. auf D:, wenn C: voll ist): ARGOS_BAU_ORDNER=D:\Argos-Abo-Waechter-Bau
  const release = process.env.ARGOS_BAU_ORDNER ? path.resolve(process.env.ARGOS_BAU_ORDNER) : path.join(WURZEL, 'release');
  const ausgabe = path.join(release, `build-${stempel()}`);
  fs.mkdirSync(ausgabe, { recursive: true });

  console.log('1/2 Programmordner bauen …');
  const [ordner] = await packager({
    dir: WURZEL,
    out: ausgabe,
    name: 'Argos-Abo-Waechter',
    executableName: 'Argos-Abo-Waechter',
    platform: 'win32',
    arch: 'x64',
    icon: path.join(WURZEL, 'installer', 'icon.ico'),
    asar: true,
    prune: true,
    ignore: weglassen,
    appVersion: paket.version,
    appCopyright: 'VrilyaSS',
    win32metadata: { CompanyName: 'VrilyaSS', FileDescription: 'Argos Abo-Wächter', ProductName: 'Argos Abo-Wächter', InternalName: 'Argos-Abo-Waechter' },
  });
  if (!ordner) throw new Error('Packager lieferte keinen Ordner');
  // Sicherheitsprüfung: keine privaten Startdaten im Paket.
  const asar = fs.readFileSync(path.join(ordner, 'resources', 'app.asar'));
  if (asar.includes(Buffer.from('startdaten')) && asar.includes(Buffer.from('"abrechnungsnr"'))) throw new Error('Private Daten im Paket gefunden – Abbruch!');

  console.log('2/2 Setup.exe bauen …');
  const nsis = await getMakeNsisPath(Object.keys(nsisChecksums).pop());
  // makensis.cmd setzt nur NSISDIR und ruft windows\makensis.exe auf – direkt aufrufen
  // (die .cmd-Datei scheitert an Leerzeichen im Pfad, z. B. „Max Mustermann“).
  let makensis = nsis.path;
  let env = { ...process.env, ...(nsis.env || {}) };
  if (makensis.endsWith('.cmd')) {
    const nsisDir = path.join(path.dirname(makensis), 'windows');
    makensis = path.join(nsisDir, 'makensis.exe');
    env = { ...env, NSISDIR: nsisDir };
  }
  const setup = freieDatei(release, `Argos-Abo-Waechter_v${HAUPT}_Setup`, '.exe');
  execFileSync(makensis, [`-DSRC=${ordner}`, `-DOUT=${setup}`, `-DVERSION=${paket.version}`, '-INPUTCHARSET', 'UTF8', path.join(WURZEL, 'installer', 'setup.nsi')], {
    stdio: 'inherit',
    env,
  });
  console.log(`\nFertig:\n  Programm: ${ordner}\n  Setup:    ${setup}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
