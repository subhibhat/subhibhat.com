<script>
  import { onMount } from 'svelte';
  import { works } from './works.js';

  // One line of names under the title. It sits still when everything fits, and only drifts slowly
  // sideways when the list is wider than the screen (paused on hover or focus, and never with reduced motion).
  const PIXELS_PER_SECOND = 28;

  let viewport;
  let track;
  let moving = $state(false);
  let seconds = $state(30);

  onMount(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const measure = () => {
      const width = track.scrollWidth;
      moving = !reducedMotion.matches && width > viewport.clientWidth;
      seconds = Math.max(12, width / PIXELS_PER_SECOND);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    reducedMotion.addEventListener('change', measure);
    measure();
    return () => {
      observer.disconnect();
      reducedMotion.removeEventListener('change', measure);
    };
  });
</script>

{#if works.length}
  <nav class="works" class:moving aria-label="Things I've made" bind:this={viewport} style:--seconds="{seconds}s">
    <ul bind:this={track}>
      {#each works as work}
        <li>{#if work.url}<a href={work.url} target="_blank" rel="noreferrer">{work.name}</a>{:else}<span>{work.name}</span>{/if}</li>
      {/each}
    </ul>
    {#if moving}
      <!-- a second copy so the loop has no gap; hidden from screen readers and the keyboard -->
      <ul aria-hidden="true">
        {#each works as work}
          <li>{#if work.url}<a href={work.url} target="_blank" rel="noreferrer" tabindex="-1">{work.name}</a>{:else}<span>{work.name}</span>{/if}</li>
        {/each}
      </ul>
    {/if}
  </nav>
{/if}

<style>
  .works {
    display: flex;
    margin-top: 28px;
    overflow: hidden;
    pointer-events: auto;
    font-family: var(--mono);
    font-size: 12px;
    letter-spacing: 0.02em;
    color: var(--muted);
  }

  ul {
    display: flex;
    flex-shrink: 0;
    gap: 28px;
    padding-right: 28px;
    list-style: none;
    white-space: nowrap;
  }

  .moving {
    mask-image: linear-gradient(to right, transparent, #000 24px, #000 calc(100% - 24px), transparent);
  }

  .moving ul {
    animation: drift var(--seconds) linear infinite;
  }

  .moving:hover ul,
  .moving:focus-within ul {
    animation-play-state: paused;
  }

  a {
    color: var(--fg);
    text-decoration: underline dotted;
    text-decoration-color: color-mix(in srgb, currentColor 45%, transparent);
    text-underline-offset: 3px;
    transition: color 0.3s;
  }

  a:hover {
    text-decoration-color: currentColor;
  }

  a:focus-visible {
    outline: 1px solid var(--fg);
    outline-offset: 3px;
  }

  @keyframes drift {
    to {
      transform: translateX(-100%);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .works {
      flex-wrap: wrap;
    }

    ul {
      flex-wrap: wrap;
      white-space: normal;
    }
  }
</style>
