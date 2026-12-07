'use strict';
/**
 * @file Brücke zwischen Oberfläche und Windows-Programm.
 * Gibt der App nur diese wenigen Funktionen frei (kein Zugriff auf andere Dateien).
 * Gegenstück: src/services/DesktopBruecke.ts
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('argosDesktop', {
  /** @param {string} dateiname @param {string} text @returns {Promise<string>} */
  setFileSpeichern: (dateiname, text) => ipcRenderer.invoke('setfile:speichern', dateiname, text),
  /** @returns {Promise<{name: string, geaendertAm: string}[]>} */
  setFileListe: () => ipcRenderer.invoke('setfile:liste'),
  /** @param {string} name @returns {Promise<string>} */
  setFileLesen: (name) => ipcRenderer.invoke('setfile:lesen', name),
  /** @param {string} [name] @returns {Promise<void>} */
  ordnerZeigen: (name) => ipcRenderer.invoke('ordner:zeigen', name),
  /** @param {string} url @returns {Promise<void>} */
  extern: (url) => ipcRenderer.invoke('extern', url),
  /** @returns {Promise<string>} */
  ordnerPfad: () => ipcRenderer.invoke('ordner:pfad'),
  /** @returns {Promise<void>} */
  datenSichern: () => ipcRenderer.invoke('daten:sichern'),
});
