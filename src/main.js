import { mount } from 'svelte';
// self-hosted fonts, so no request goes to Google before the visitor has a say
import '@fontsource/ibm-plex-sans-thai-looped/400.css';
import '@fontsource/ibm-plex-sans-thai-looped/500.css';
import './app.css';
import App from './App.svelte';

export default mount(App, { target: document.getElementById('app') });
