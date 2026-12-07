'use strict';
/**
 * @file Windows-Version (Electron) des Argos Abo-Wächters – wie bei ABEM Vault.
 *
 * Startet die fertig gebaute Web-App (dist/index.html) in einem eigenen Fenster.
 * Speicherorte neben dem Programm (z. B. C:\Argos-Abo-Waechter):
 *   Daten\       – verschlüsselte Tresore aller Profile (Browser-Speicher von Electron)
 *   Set-Files\   – gespeicherte Set-Files (*.argos-set)
 * Beide Ordner bleiben bei Updates und beim Deinstallieren erhalten.
 */
const { app, BrowserWindow, ipcMain, shell, session } = require('electron');
const fs = require('fs');
const path = require('path');

/** Ordner neben der Exe (installiert) bzw. `desktop-daten` beim Entwickeln. */
const BASIS = app.isPackaged ? path.dirname(process.execPath) : path.join(__dirname, '..', 'desktop-daten');
/** Ordner für die Set-Files. */
const SET_ORDNER = path.join(BASIS, 'Set-Files');
/** Dateiendung der Set-Files. */
const SET_ENDUNG = '.argos-set';

app.setPath('userData', path.join(BASIS, 'Daten'));
app.setAppUserModelId('VrilyaSS.ArgosAboWaechter');

/** @type {BrowserWindow | null} */
let fenster = null;

/**
 * Prüft einen Dateinamen: nur der reine Name, keine Ordner, keine verbotenen Zeichen.
 * @param {unknown} name - Name von der Oberfläche.
 * @returns {string} Sicherer Dateiname.
 */
function sichererName(name) {
  const basis = path.basename(String(name || '')).replace(/[\\/:*?"<>|]+/g, '_').trim();
  if (!basis) throw new Error('Ungültiger Dateiname');
  return basis.toLowerCase().endsWith(SET_ENDUNG) ? basis : `${basis}${SET_ENDUNG}`;
}

/**
 * Speichert ein Set-File, ohne je eine vorhandene Datei zu überschreiben.
 * @param {string} name - Gewünschter Dateiname.
 * @param {string} text - Inhalt.
 * @returns {string} Tatsächlich verwendeter Dateiname.
 */
function setFileSpeichern(name, text) {
  fs.mkdirSync(SET_ORDNER, { recursive: true });
  const wunsch = sichererName(name);
  const stamm = wunsch.slice(0, -SET_ENDUNG.length);
  for (let i = 1; i < 1000; i++) {
    const kandidat = i === 1 ? wunsch : `${stamm} (${i})${SET_ENDUNG}`;
    try {
      fs.writeFileSync(path.join(SET_ORDNER, kandidat), String(text), { encoding: 'utf8', flag: 'wx' });
      return kandidat;
    } catch (e) {
      if (e && e.code === 'EEXIST') continue;
      throw e;
    }
  }
  throw new Error('Kein freier Dateiname');
}

/** @returns {{name: string, geaendertAm: string}[]} Set-Files, neueste zuerst. */
function setFileListe() {
  if (!fs.existsSync(SET_ORDNER)) return [];
  return fs
    .readdirSync(SET_ORDNER)
    .filter((n) => n.toLowerCase().endsWith(SET_ENDUNG))
    .map((n) => ({ name: n, geaendertAm: fs.statSync(path.join(SET_ORDNER, n)).mtime.toISOString() }))
    .sort((a, b) => b.geaendertAm.localeCompare(a.geaendertAm));
}

/** Öffnet das Hauptfenster. */
function fensterOeffnen() {
  fenster = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 360,
    minHeight: 500,
    backgroundColor: '#0b0b0f',
    title: 'Argos Abo-Wächter',
    icon: path.join(__dirname, '..', 'dist', 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  fenster.setMenu(null);
  fenster.once('ready-to-show', () => fenster && fenster.show());
  // Links (z. B. Gmail, GitHub) im normalen Browser öffnen, nie im App-Fenster.
  fenster.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  fenster.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) {
      e.preventDefault();
      if (/^https:\/\//i.test(url)) void shell.openExternal(url);
    }
  });
  void fenster.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  fenster.on('closed', () => (fenster = null));
}

// Nur eine Instanz: ein zweiter Doppelklick holt das offene Fenster nach vorne.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!fenster) return;
    if (fenster.isMinimized()) fenster.restore();
    fenster.focus();
  });

  app.whenReady().then(() => {
    // Nur Benachrichtigungen erlauben (Erinnerungen), alles andere (Kamera, Mikrofon …) ablehnen.
    session.defaultSession.setPermissionRequestHandler((_wc, recht, antwort) => antwort(recht === 'notifications'));

    ipcMain.handle('setfile:speichern', (_e, name, text) => setFileSpeichern(name, text));
    ipcMain.handle('setfile:liste', () => setFileListe());
    ipcMain.handle('setfile:lesen', (_e, name) => fs.readFileSync(path.join(SET_ORDNER, sichererName(name)), 'utf8'));
    ipcMain.handle('ordner:pfad', () => SET_ORDNER);
    // Browser-Speicher sofort auf die Festplatte schreiben (Schutz bei Absturz/Stromausfall).
    ipcMain.handle('daten:sichern', () => session.defaultSession.flushStorageData());
    ipcMain.handle('ordner:zeigen', (_e, name) => {
      fs.mkdirSync(SET_ORDNER, { recursive: true });
      if (name) {
        const datei = path.join(SET_ORDNER, sichererName(name));
        if (fs.existsSync(datei)) return shell.showItemInFolder(datei);
      }
      return shell.openPath(SET_ORDNER);
    });
    ipcMain.handle('extern', (_e, url) => {
      if (typeof url === 'string' && /^https:\/\//i.test(url)) return shell.openExternal(url);
      return undefined;
    });

    fensterOeffnen();
  });

  app.on('before-quit', () => session.defaultSession.flushStorageData());
  app.on('window-all-closed', () => app.quit());
}
