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

  // where Khai Tun may go: under the header, above the text on portrait screens, right of it on wide ones
  // (offsets for the vertical numbers, so the hero's fly-in animation doesn't skew them)
  const stage = () => {
    if (!header || !hero) return null;
    const range = document.createRange();
    const textRight = Math.max(
      ...[...hero.querySelectorAll('.line, .lead')].map((element) => {
        range.selectNodeContents(element);
        return range.getBoundingClientRect().right;
      }),
    );
    return { top: header.offsetTop + header.offsetHeight, bottom: hero.offsetTop, textRight };
  };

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
      <span class="meta"><Weather /> <span class="clock"><span class="dot"></span> {localTime} ICT</span></span>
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
    <span><span class="year">© {new Date().getFullYear()} ·</span> <button class="privacy" onclick={openPrivacySettings}>Privacy</button></span>

    <nav aria-label="Social links">
      {#each socials as social}
        <a href={social.url} target="_blank" rel="noreferrer" aria-label={social.label} title={social.label}>
          <svg viewBox="0 0 24 24" aria-hidden="true" class:filled={social.filled}>
            <path d={social.path} />
          </svg>
        </a>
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
    padding: clamp(16px, 3vw, 40px);
    pointer-events: none;
  }

  main a {
    pointer-events: auto;
  }

  header,
  footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    font-family: var(--mono);
    font-size: 12px;
    letter-spacing: 0.02em;
    color: var(--muted);
  }

  .mark {
    color: var(--fg);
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

  .clock {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #3ecf8e;
    animation: pulse 2.4s ease-in-out infinite;
  }

  .hero {
    align-self: center;
    max-width: 720px;
    animation: rise 1.2s cubic-bezier(0.2, 0.7, 0.1, 1) both;
  }

  .lead {
    max-width: 34em;
    margin-top: 28px;
    font-size: clamp(15px, 1.4vw, 18px);
    color: var(--muted);
  }

  .privacy {
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    letter-spacing: inherit;
    text-decoration: underline dotted;
    text-decoration-color: color-mix(in srgb, currentColor 45%, transparent);
    text-underline-offset: 3px;
    cursor: pointer;
    pointer-events: auto;
    transition: color 0.3s;
  }

  .privacy:hover {
    color: var(--fg);
    text-decoration-color: currentColor;
  }

  .privacy:focus-visible {
    outline: 1px solid var(--fg);
    outline-offset: 3px;
  }

  nav {
    display: flex;
    gap: 8px;
  }

  nav a {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 1px solid var(--line);
    border-radius: 50%;
    color: var(--fg);
    backdrop-filter: blur(6px);
    transition: background 0.3s, color 0.3s, transform 0.3s;
  }

  nav a:hover,
  nav a:focus-visible {
    background: var(--fg);
    color: var(--bg);
    transform: translateY(-2px);
    outline: none;
  }

  nav svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  nav svg.filled {
    fill: currentColor;
    stroke: none;
  }

  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(24px);
    }
  }

  @keyframes pulse {
    50% {
      opacity: 0.3;
    }
  }

  @media (max-width: 900px) {
    .hero {
      align-self: end;
      margin-bottom: 40px;
    }
  }

  /* landscape phones: Khai Tun sits on the right (MorphScene's LANDSCAPE_ASPECT), so keep the text left */
  @media (max-width: 900px) and (min-aspect-ratio: 6/5) {
    .hero {
      max-width: 55%;
    }
  }

  /* very narrow phones: the toggles drop to a second row instead of widening the page */
  @media (max-width: 360px) {
    header {
      flex-wrap: wrap;
    }

    .header-end {
      margin-left: auto;
    }
  }

  @media (max-width: 420px) {
    .year,
    .clock {
      display: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .hero,
    .dot {
      animation: none;
    }
  }
</style>
