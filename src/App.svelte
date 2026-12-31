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
      ...[...hero.querySelectorAll('[data-fit], .line')].map((element) => {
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
      <span class="meta"><Weather /> <span class="clock">{localTime} ICT</span></span>
      <div class="toggles">
        <SoundToggle />
        <ThemeToggle />
      </div>
    </div>
  </header>

  <!-- the prompts are scenery, so screen readers skip them -->
  <section class="hero" bind:this={hero}>
    <p class="prompt" aria-hidden="true" data-fit><span>oat@sisaket:~$</span> whoami</p>
    <TypedName lines={['Subhibhat', 'Srikam']} />
    <p class="lead" data-fit>Hi, I'm Oat, born in Sisaket and living in Don Mueang. Claude Code writes my code these days. I just pick the stack: Go, Next.js and TypeScript. My pug, Khai Tun, snores nearby.</p>
    <p class="prompt" aria-hidden="true" data-fit><span>oat@sisaket:~$</span> ls links</p>
    <nav aria-label="Social links" data-fit>
      {#each socials as social}
        <a href={social.url} target="_blank" rel="noreferrer">{social.label}</a>
      {/each}
    </nav>
    <p class="prompt" aria-hidden="true"><span>oat@sisaket:~$</span> <i class="cursor"></i></p>
  </section>

  <footer>
    <span>© {new Date().getFullYear()}</span>
    <button class="privacy" onclick={openPrivacySettings}>Privacy</button>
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
    min-height: 100vh;
    min-height: 100dvh;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr) auto;
    gap: 16px;
    padding: var(--edge);
    pointer-events: none;
  }

  main a {
    pointer-events: auto;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 8px 16px;
    font-size: 13px;
    color: var(--muted);
  }

  .mark {
    display: inline-flex;
    align-items: center;
    min-height: 40px;
    color: var(--fg);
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
    font-variant-numeric: tabular-nums;
  }

  .toggles {
    display: flex;
    gap: 8px;
  }

  .hero {
    align-self: center;
    max-width: 44ch;
    min-width: 0;
    font-size: clamp(14px, 1.15vw, 17px);
    line-height: 1.6;
    animation: rise 1.2s cubic-bezier(0.2, 0.7, 0.1, 1) both;
  }

  .prompt {
    width: fit-content;
    color: var(--fg);
  }

  .prompt span {
    color: var(--muted);
  }

  .lead {
    margin: 16px 0 28px;
    color: var(--muted);
  }

  nav {
    display: flex;
    flex-wrap: wrap;
    width: fit-content;
    gap: 0 3ch;
    margin: 4px 0 20px;
  }

  nav a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: var(--fg);
    text-transform: lowercase;
    text-decoration: underline;
    text-decoration-color: var(--line);
    text-underline-offset: 4px;
  }

  nav a:hover {
    text-decoration-color: currentColor;
  }

  .cursor {
    display: inline-block;
    width: 1ch;
    height: 1.2em;
    vertical-align: text-bottom;
    background: var(--fg);
    animation: blink 1.1s steps(1) infinite;
  }

  footer {
    display: flex;
    align-items: center;
    gap: 3ch;
    font-size: 13px;
    color: var(--muted);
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
      transform: translateY(16px);
    }
  }

  @keyframes blink {
    50% {
      opacity: 0;
    }
  }

  @media (max-width: 900px) {
    .hero {
      align-self: end;
    }
  }

  /* upright screens: always leave him room above the session, and let the page scroll if it must */
  @media (max-width: 900px) and (max-aspect-ratio: 6/5) {
    .hero {
      margin-top: 180px;
    }
  }

  /* landscape phones: Khai Tun sits on the right, so keep the session narrow and tight */
  @media (max-width: 900px) and (min-aspect-ratio: 6/5) {
    .hero {
      max-width: 55%;
    }

    .lead {
      margin: 8px 0 12px;
    }
  }

  @media (max-width: 420px) {
    .clock {
      display: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .hero,
    .cursor {
      animation: none;
    }
  }
</style>
