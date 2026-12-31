<script>
  import { onMount } from 'svelte';

  let { lines } = $props();

  const START_DELAY_MS = 500;
  const TYPE_MS = 80;
  const LINE_PAUSE_MS = 280;
  const SCRAMBLE_TICK_MS = 45;
  // how many letters ahead of the typed ones flicker before they settle
  const SCRAMBLE_AHEAD = 3;
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/_#';

  let typedCounts = $state(lines.map(() => 0));
  let activeLine = $state(0);
  let typing = $state(true);
  let tick = $state(0);

  const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

  // `_tick` is passed from the template so the random letters re-roll on every tick
  function scrambled(lineIndex, _tick) {
    if (!typing || lineIndex !== activeLine) return '';
    const typed = typedCounts[lineIndex];
    const ahead = Math.min(SCRAMBLE_AHEAD, lines[lineIndex].length - typed);
    return Array.from({ length: ahead }, randomGlyph).join('');
  }

  // Letters not reached yet stay in the layout, invisible, so nothing shifts while typing
  function hidden(lineIndex) {
    const reached = typedCounts[lineIndex] + scrambled(lineIndex, tick).length;
    return lines[lineIndex].slice(reached);
  }

  onMount(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      typedCounts = lines.map((line) => line.length);
      typing = false;
      return;
    }

    let cancelled = false;
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const scrambleTimer = setInterval(() => tick++, SCRAMBLE_TICK_MS);

    (async () => {
      await sleep(START_DELAY_MS);
      for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
        activeLine = lineIndex;
        for (let count = 1; count <= lines[lineIndex].length; count++) {
          if (cancelled) return;
          typedCounts[lineIndex] = count;
          await sleep(TYPE_MS);
        }
        if (lineIndex < lines.length - 1) await sleep(LINE_PAUSE_MS);
      }
      typing = false;
      clearInterval(scrambleTimer);
    })();

    return () => {
      cancelled = true;
      clearInterval(scrambleTimer);
    };
  });
</script>

<h1 aria-label={lines.join(' ')}>
  {#each lines as line, lineIndex}
    <span class="line" aria-hidden="true">
      {line.slice(0, typedCounts[lineIndex])}<span class="scramble">{scrambled(lineIndex, tick)}</span><span class="hidden"
        >{hidden(lineIndex)}</span
      >
    </span>
  {/each}
</h1>

<style>
  /* sized against the hero's width (cqw), so the name runs edge to edge at any size */
  h1 {
    min-width: 0;
    overflow-wrap: break-word;
    font-weight: 300;
    font-size: min(18cqw, 14vh);
    line-height: 1;
    letter-spacing: -0.045em;
    text-transform: uppercase;
  }

  .line {
    display: block;
    white-space: nowrap;
  }

  .scramble {
    opacity: 0.35;
  }

  .hidden {
    visibility: hidden;
  }

  @media (min-width: 701px), (min-aspect-ratio: 6/5) {
    h1 {
      display: flex;
      justify-content: space-between;
      column-gap: 0.25em;
      font-size: min(10.6cqw, 20vh);
    }
  }
</style>
