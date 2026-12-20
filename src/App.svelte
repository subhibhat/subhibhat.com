<script>
  // Khai Tun as a 3D cartoon pug who wanders about; './lib/MorphScene.svelte' is the earlier particle version
  import Scene from './lib/PugScene.svelte';
  import CookieConsent from './lib/CookieConsent.svelte';
  import { openSettings as openPrivacySettings } from './lib/consent.js';
  import SoundToggle from './lib/SoundToggle.svelte';
  import ThemeToggle from './lib/ThemeToggle.svelte';
  import Weather from './lib/Weather.svelte';
  import WeatherTestPanel from './lib/WeatherTestPanel.svelte';
  import { socials } from './lib/socials.js';
  import Works from './lib/Works.svelte';

  let header;
  let hero;

  // On portrait screens Khai Tun lives in the gap between the header and the name
  const stage = () => (header && hero ? { top: header.offsetTop + header.offsetHeight, bottom: hero.offsetTop } : null);
</script>

<Scene {stage} />

<main>
  <header bind:this={header}>
    <a class="mark" href="/">Oat &amp; Khai Tun</a>
    <div class="header-end">
      <span class="meta"><Weather /></span>
      <div class="toggles">
        <SoundToggle />
        <ThemeToggle />
      </div>
    </div>
  </header>

  <section class="hero" bind:this={hero}>
    <h1>Subhibhat<br />Srikam</h1>
    <Works />
  </section>

  <footer>
    <button class="privacy" onclick={openPrivacySettings}>Privacy</button>

    <nav aria-label="Elsewhere">
      {#each socials as social}
        <a href={social.url} target="_blank" rel="noreferrer">{social.label}</a>
      {/each}
    </nav>
  </footer>
</main>

<CookieConsent />

{#if import.meta.env.DEV}
  <WeatherTestPanel />
{/if}

<style>
  main {
    position: relative;
    z-index: 1;
    height: 100vh;
    height: 100dvh;
    display: grid;
    grid-template-rows: auto 1fr auto;
    padding: clamp(18px, 3vw, 40px);
    pointer-events: none;
  }

  main a,
  main button {
    pointer-events: auto;
  }

  header,
  footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    font-size: 15px;
    color: var(--muted);
  }

  .mark {
    color: var(--fg);
    font-weight: 500;
    white-space: nowrap;
  }

  .toggles {
    display: flex;
    gap: 8px;
  }

  .header-end {
    display: flex;
    align-items: center;
    gap: 16px;
  }

  .meta {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-variant-numeric: tabular-nums;
  }

  .hero {
    align-self: center;
    max-width: 720px;
  }

  h1 {
    font-weight: 500;
    font-size: clamp(44px, min(8vw, 14vh), 112px);
    line-height: 1.02;
    letter-spacing: -0.02em;
  }

  a,
  .privacy {
    text-underline-offset: 4px;
    text-decoration-thickness: 1px;
  }

  nav {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 6px 20px;
  }

  nav a {
    color: var(--fg);
    text-decoration: underline;
    text-decoration-color: var(--line);
  }

  .privacy {
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-decoration: underline;
    text-decoration-color: var(--line);
    cursor: pointer;
  }

  nav a:hover,
  .privacy:hover {
    text-decoration-color: currentColor;
  }

  nav a:focus-visible,
  .privacy:focus-visible,
  .mark:focus-visible {
    outline: 2px solid var(--fg);
    outline-offset: 4px;
    border-radius: 2px;
  }

  @media (max-width: 900px) {
    .hero {
      align-self: end;
      margin-bottom: 32px;
    }
  }

  /* landscape phones: Khai Tun sits on the right (PugScene's LANDSCAPE_ASPECT), so keep the name left */
  @media (max-width: 900px) and (min-aspect-ratio: 6/5) {
    .hero {
      max-width: 55%;
    }
  }

  @media (max-width: 480px) {
    header,
    footer {
      font-size: 14px;
    }

    nav {
      gap: 4px 14px;
    }
  }
</style>
