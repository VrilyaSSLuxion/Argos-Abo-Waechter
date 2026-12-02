'use strict';
/**
 * @file Erzeugt aus public/icon.svg das Programm-Symbol:
 *   public/icon.png    (256 px, Fenster-Symbol)
 *   installer/icon.ico (16–256 px, Exe, Verknüpfungen, Installer)
 * Aufruf: npx electron desktop/icon-bauen.cjs
 */
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const WURZEL = path.join(__dirname, '..');
const GROESSEN = [256, 64, 48, 32, 24, 16];

/**
 * Baut eine .ico-Datei aus PNG-Bildern (seit Windows Vista erlaubt).
 * @param {{groesse: number, png: Buffer}[]} bilder
 * @returns {Buffer}
 */
function icoBauen(bilder) {
  const kopf = Buffer.alloc(6 + 16 * bilder.length);
  kopf.writeUInt16LE(0, 0);
  kopf.writeUInt16LE(1, 2);
  kopf.writeUInt16LE(bilder.length, 4);
  let versatz = kopf.length;
  bilder.forEach((b, i) => {
    const o = 6 + 16 * i;
    kopf.writeUInt8(b.groesse >= 256 ? 0 : b.groesse, o);
    kopf.writeUInt8(b.groesse >= 256 ? 0 : b.groesse, o + 1);
    kopf.writeUInt8(0, o + 2);
    kopf.writeUInt8(0, o + 3);
    kopf.writeUInt16LE(1, o + 4);
    kopf.writeUInt16LE(32, o + 6);
    kopf.writeUInt32LE(b.png.length, o + 8);
    kopf.writeUInt32LE(versatz, o + 12);
    versatz += b.png.length;
  });
  return Buffer.concat([kopf, ...bilder.map((b) => b.png)]);
}

app.whenReady().then(async () => {
  const svg = fs.readFileSync(path.join(WURZEL, 'public', 'icon.svg'), 'utf8');
  const w = new BrowserWindow({ width: 256, height: 256, show: false, frame: false, transparent: true, webPreferences: { offscreen: true } });
  const html = `<html><body style="margin:0;background:transparent">${svg.replace('<svg', '<svg width="256" height="256"')}</body></html>`;
  await w.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  await new Promise((r) => setTimeout(r, 400));
  const bild = await w.webContents.capturePage({ x: 0, y: 0, width: 256, height: 256 });
  const gross = bild.resize({ width: 256, height: 256, quality: 'best' });
  fs.writeFileSync(path.join(WURZEL, 'public', 'icon.png'), gross.toPNG());
  const bilder = GROESSEN.map((g) => ({ groesse: g, png: gross.resize({ width: g, height: g, quality: 'best' }).toPNG() }));
  fs.mkdirSync(path.join(WURZEL, 'installer'), { recursive: true });
  fs.writeFileSync(path.join(WURZEL, 'installer', 'icon.ico'), icoBauen(bilder));
  console.log('Symbol erzeugt.');
  app.quit();
});
