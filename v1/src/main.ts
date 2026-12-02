/**
 * @file Einstiegspunkt der App.
 */
import './styles/main.css';
import { AppController } from './controllers/AppController';

const wurzel = document.getElementById('app');
if (!wurzel) throw new Error('Element #app fehlt in index.html');

new AppController(wurzel).start();
