<script>
  import { onMount } from 'svelte';
  // Khai Tun's day: weather → play → eat → sleep (see lib/shapes/showcase.js); './lib/SphereScene.svelte' is the original sphere alone
  import Scene from './lib/MorphScene.svelte';
  import CookieConsent from './lib/CookieConsent.svelte';
  import { openSettings as openPrivacySettings } from './lib/consent.js';
  import SoundToggle from './lib/SoundToggle.svelte';
  import ThemeToggle from './lib/ThemeToggle.svelte';
  import TypedName from './lib/TypedName.svelte';
  import Weather from './lib/Weather.svelte';
  import WeatherTestPanel from './lib/WeatherTestPanel.svelte';
  import { socials } from './lib/socials.js';

  let localTime = $state('');
  let header;
  let hero;

  // Khai Tun's stage is the space between the header and the name, on every screen size
  // (offsets rather than bounding rects, so the hero's rise animation doesn't skew the numbers)
  const stage = () => (header && hero ? { top: header.offsetTop + header.offsetHeight, bottom: hero.offsetTop } : null);

  onMount(() => {
    const format = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Bangkok',
      hour: '2-digit',
      minute: '2-digit',
    });
    const tick = () => (localTime = format.format(new Date()));
    tick();
    const timer = setInterval(tick, 10_000);
    return () => clearInterval(timer);
  });
</script>

<Scene {stage} />

<main>
  <header bind:this={header}>
    <a class="mark" href="/">Oat &amp; Khai Tun</a>
    <div class="header-end">
      <span class="meta"><Weather /> <span class="clock">{localTime} ICT</span></span>
      <div class="toggles">
        <SoundToggle />
        <ThemeToggle />
      </div>
    </div>
  </header>

  <section class="hero" bind:this={hero}>
    <TypedName lines={['Subhibhat', 'Srikam']} />
    <p class="lead">Hi, I'm Oat, a developer in Sisaket. I build web software with Go, Next.js and TypeScript. My pug, Khai Tun, usually snores nearby.</p>
  </section>

  <footer>
    <span class="legal">
      <span>© {new Date().getFullYear()}</span>
      <button class="privacy" onclick={openPrivacySettings}>Privacy</button>
    </span>

    <nav aria-label="Social links">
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
    width: 100%;
    max-width: 1600px;
    min-height: 100vh;
    min-height: 100dvh;
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(160px, 1fr) auto auto;
    padding: var(--edge) var(--edge) 0;
    pointer-events: none;
  }

  main a {
    pointer-events: auto;
  }

  header {
    grid-row: 1;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 8px 16px;
    font-size: 14px;
    color: var(--muted);
  }

  .mark {
    display: inline-flex;
    align-items: center;
    min-height: 40px;
    color: var(--fg);
    font-weight: 500;
    white-space: nowrap;
  }

  .header-end {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-left: auto;
  }

  .meta {
    display: inline-flex;
    align-items: center;
    gap: 16px;
  }

  .clock {
    font-family: var(--mono);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }

  .toggles {
    display: flex;
    gap: 8px;
  }

  .hero {
    grid-row: 3;
    container-type: inline-size;
    min-width: 0;
    animation: rise 1.2s cubic-bezier(0.2, 0.7, 0.1, 1) both;
  }

  .lead {
    max-width: 34em;
    margin: 24px 0;
    font-size: clamp(16px, 1.4vw, 19px);
    line-height: 1.55;
    color: var(--muted);
  }

  footer {
    grid-row: 4;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0 24px;
    padding: 8px 0;
    border-top: 1px solid var(--line);
    font-size: 14px;
    color: var(--muted);
  }

  .legal {
    display: flex;
    align-items: center;
    gap: 16px;
  }

  .privacy {
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-decoration: underline;
    text-decoration-color: var(--line);
    text-underline-offset: 4px;
    cursor: pointer;
    pointer-events: auto;
  }

  nav {
    display: flex;
    flex-wrap: wrap;
    gap: 0 24px;
  }

  nav a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: var(--fg);
    text-decoration: underline;
    text-decoration-color: transparent;
    text-underline-offset: 4px;
  }

  nav a:hover,
  .privacy:hover {
    color: var(--fg);
    text-decoration-color: currentColor;
  }

  a:focus-visible,
  .privacy:focus-visible {
    outline: 2px solid var(--fg);
    outline-offset: 3px;
  }

  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(24px);
    }
  }

  /* short screens (phones on their side): give the height back to the stage */
  @media (max-height: 500px) {
    main {
      grid-template-rows: auto minmax(110px, 1fr) auto auto;
    }

    .lead {
      margin: 8px 0 12px;
    }
  }

  @media (max-width: 420px) {
    .clock,
    .legal > span {
      display: none;
    }

    nav {
      gap: 0 16px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .hero {
      animation: none;
    }
  }
</style>
