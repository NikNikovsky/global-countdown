<script>
  import { onMount, onDestroy } from 'svelte';
  import TimezoneCard from './lib/TimezoneCard.svelte';
  import CityModal from './lib/CityModal.svelte';
  import WorldMap from './lib/WorldMap.svelte';
  import { availableTimezones, getUserTimezone, getFriendlyTimezoneName } from './lib/timezones.js';
  import { getSelectedCities, saveSelectedCities, sanitizeCities } from './lib/storage.js';
  import {
    isCountdownSeasonActive,
    isNewYearMidnightWindow,
    getNextNewYear,
    formatCountdown,
    hasCelebrationEnded,
    getCitiesInRange,
    getNextDec31
  } from './lib/dateUtils.js';
  import { createConfetti, showNotificationPopup, updateTabTitle, isSoundEnabled, setSoundEnabled, playChime } from './lib/effects.js';
  import { startTick, stopTick } from './lib/tick.js';

  const MIDNIGHT_CHECK_WINDOW_MS = 10000;
  const CONFETTI_TRIGGER_SECONDS = 5;
  const BURST_DEBOUNCE_MS = 300;

  let showModal = $state(false);
  let debugMode = $state(false);
  let soundEnabled = $state(true);
  let selectedCities = $state([]);
  let userTimezone = $state('');
  let contentType = $state('countdown'); // 'countdown', 'goodbye', 'not-active'
  let countdownData = $state({ userCity: undefined, otherCities: [] });
  let goodbyeCountdown = $state('');
  let citiesInRange = $state([]);
  let copied = $state(false);
  let celebrationAnnouncement = $state('');
  let addCityButton = $state();

  let offScreenNotificationsShown = new Set();
  let burstCityNames = [];
  let burstTimer;
  let copyTimer;
  let originalTitle = '';
  let updateInterval;

  let userCityName = $derived(getFriendlyTimezoneName(userTimezone));

  function parseCitiesParam(param) {
    // URLSearchParams has already percent-decoded the value once; do not decode again
    // (malformed escapes would throw and double decoding can smuggle delimiters).
    const parsed = param.split(',').map(part => {
      const [name, zone] = part.split('::');
      if (!name || !zone) return null;
      return { name, zone };
    }).filter(Boolean);
    return sanitizeCities(parsed);
  }

  onMount(() => {
    originalTitle = document.title;
    const params = new URLSearchParams(window.location.search);
    debugMode = params.get('debug') === '1' || params.get('debug') === 'true';

    const citiesParam = params.get('cities');
    const sharedCities = citiesParam ? parseCitiesParam(citiesParam) : [];
    if (sharedCities.length) {
      selectedCities = sharedCities;
      saveSelectedCities(sharedCities);
    } else {
      selectedCities = getSelectedCities();
    }

    userTimezone = getUserTimezone();
    soundEnabled = isSoundEnabled();
    if (debugMode && selectedCities.length === 0) {
      selectedCities = availableTimezones.slice(0, 6);
    }

    startTick();
    renderContent();

    // Keep running even outside the season so the Dec 24 / Jan 16 boundary
    // takes effect in long-open tabs without a reload.
    updateInterval = setInterval(() => {
      renderContent();
      checkOffScreenCitiesMidnight();
    }, 1000);
  });

  onDestroy(() => {
    stopTick();
    if (updateInterval) clearInterval(updateInterval);
    if (burstTimer) clearTimeout(burstTimer);
    if (copyTimer) clearTimeout(copyTimer);
  });

  function openCityModal() {
    showModal = true;
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    setSoundEnabled(soundEnabled);
  }

  async function copyShareLink() {
    const cities = selectedCities.map(c => `${encodeURIComponent(c.name)}::${encodeURIComponent(c.zone)}`).join(',');
    const url = `${window.location.origin}${window.location.pathname}?cities=${cities}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        window.prompt('Copy this link:', url);
      }
      copied = true;
      if (copyTimer) clearTimeout(copyTimer);
      copyTimer = setTimeout(() => { copied = false; }, 2000);
    } catch {
      window.prompt('Copy this link:', url);
    }
  }

  function closeCityModal() {
    showModal = false;
    addCityButton?.focus();
  }

  function handleAddCity(cityObj) {
    const exists = selectedCities.some(city => city.name === cityObj.name && city.zone === cityObj.zone);
    if (!exists) {
      selectedCities = [...selectedCities, cityObj];
      saveSelectedCities(selectedCities);
      renderContent();
    }
    closeCityModal();
  }

  function handleRemoveCity(cityObj) {
    selectedCities = selectedCities.filter(city => !(city.name === cityObj.name && city.zone === cityObj.zone));
    saveSelectedCities(selectedCities);
    renderContent();
  }

  function handleCardMidnight(cityName) {
    triggerCelebration(cityName);
  }

  function triggerCelebration(cityName) {
    if (!burstTimer) {
      createConfetti();
      playChime();
    }
    burstCityNames.push(cityName);
    if (burstTimer) clearTimeout(burstTimer);
    burstTimer = setTimeout(() => {
      const names = [...new Set(burstCityNames)];
      const message = `🎉 Happy New Year to ${names.join(', ')}! 🎉`;
      celebrationAnnouncement = message;
      showNotificationPopup(message);
      updateTabTitle(names[0], originalTitle, names.length);
      burstCityNames = [];
      burstTimer = null;
    }, BURST_DEBOUNCE_MS);
  }

  function renderContent() {
    if (!debugMode && !isCountdownSeasonActive()) {
      contentType = 'not-active';
      return;
    }

    if (hasCelebrationEnded()) {
      contentType = 'goodbye';
      const nextDec31 = getNextDec31();
      if (nextDec31) {
        goodbyeCountdown = formatCountdown(nextDec31.getTime() - Date.now()).display;
      }

      const cities = getCitiesInRange(selectedCities);
      if (cities.length === 0) {
        citiesInRange = [{
          name: getFriendlyTimezoneName(userTimezone),
          zone: userTimezone,
          isUser: true
        }];
      } else {
        citiesInRange = cities.map(c => ({ ...c, isUser: false }));
      }
    } else {
      contentType = 'countdown';
      const now = Date.now();

      // Sort: user timezone first, then by time to New Year
      const sorted = [...selectedCities].sort((a, b) => {
        const aIsUser = a.zone === userTimezone;
        const bIsUser = b.zone === userTimezone;

        if (aIsUser && !bIsUser) return -1;
        if (!aIsUser && bIsUser) return 1;

        const aNewYear = getNextNewYear(a.zone);
        const bNewYear = getNextNewYear(b.zone);
        if (!aNewYear || !bNewYear) return 0;

        return aNewYear.getTime() - bNewYear.getTime();
      });

      const userCities = sorted.filter(c => c.zone === userTimezone);
      const otherCities = sorted.filter(c => c.zone !== userTimezone);

      countdownData = {
        userCity: userCities[0],
        otherCities: [...userCities.slice(1), ...otherCities]
      };
    }
  }

  function checkOffScreenCitiesMidnight() {
    if (!debugMode && !isCountdownSeasonActive()) return;

    const now = Date.now();
    if (!isNewYearMidnightWindow(now)) return;

    for (const tz of availableTimezones) {
      if (selectedCities.some(c => c.zone === tz.zone)) continue;
      if (offScreenNotificationsShown.has(tz.zone)) continue;

      const newYear = getNextNewYear(tz.zone);
      if (!newYear) continue;

      const timeRemaining = newYear.getTime() - now;
      if (timeRemaining > MIDNIGHT_CHECK_WINDOW_MS ||
          timeRemaining < -(CONFETTI_TRIGGER_SECONDS * 1000)) continue;

      if (formatCountdown(timeRemaining).justHitMidnight) {
        offScreenNotificationsShown.add(tz.zone);
        triggerCelebration(tz.name);
      }
    }
  }
</script>

<div class="confetti-container" id="confettiContainer"></div>
<div class="sr-only" role="status" aria-live="polite">{celebrationAnnouncement}</div>

<div class="container">
  <header>
    <h1>🎉 Global New Year Countdown 🎉</h1>
    <p class="subtitle">Watch the New Year arrive around the world!</p>
    <p class="detected-timezone">Your location: {userCityName}</p>
    {#if debugMode}
      <p class="detected-timezone">Debug mode enabled</p>
    {/if}
  </header>

  {#if contentType !== 'not-active'}
    <WorldMap />
  {/if}

  {#if contentType === 'not-active'}
    <div class="message">
      <p>🗓️ The Global New Year Countdown is only available from December 24th to January 15th.</p>
      <p class="hint">Come back during the New Year celebration!</p>
    </div>
  {:else if contentType === 'goodbye'}
    <div class="controls">
      <button class="add-city-btn" bind:this={addCityButton} onclick={openCityModal}>➕ Add City</button>
      <button class="add-city-btn" onclick={copyShareLink}>🔗 Copy link</button>
      <button class="add-city-btn" aria-pressed={soundEnabled} onclick={toggleSound}>{soundEnabled ? '🔊 Sound on' : '🔇 Sound off'}</button>
    </div>

    <div class="message">
      <p>👋 See you next year!</p>
      {#if goodbyeCountdown}
        <div class="countdown goodbye-countdown">{goodbyeCountdown}</div>
        <p class="hint">until the next New Year's Eve</p>
      {/if}
    </div>

    {#if citiesInRange.length > 0}
      <div class="other-timezones-label goodbye-label">
        {citiesInRange.length === 1 && citiesInRange[0].isUser ? 'Your Location' : 'Cities Still Celebrating or Waiting'}
      </div>
      <div class="timezone-list">
        {#each citiesInRange as city (city.name + '::' + city.zone)}
          <TimezoneCard
            city={city}
            isUser={city.isUser}
            onMidnight={handleCardMidnight}
          />
        {/each}
      </div>
    {/if}
  {:else}
    <div class="controls">
      <button class="add-city-btn" bind:this={addCityButton} onclick={openCityModal}>➕ Add City</button>
      <button class="add-city-btn" onclick={copyShareLink}>
        🔗 {copied ? 'Copied!' : 'Copy link'}
        <span class="sr-only" aria-live="polite">{copied ? 'Share link copied' : ''}</span>
      </button>
      <button class="add-city-btn" aria-pressed={soundEnabled} onclick={toggleSound}>{soundEnabled ? '🔊 Sound on' : '🔇 Sound off'}</button>
    </div>

    {#if countdownData.userCity}
      <div class="user-timezone-section">
        <TimezoneCard
          city={countdownData.userCity}
          isUser={true}
          onMidnight={handleCardMidnight}
        />
      </div>
    {/if}

    {#if countdownData.otherCities && countdownData.otherCities.length > 0}
      <div class="other-timezones-label">Other Locations</div>
      <div class="timezone-list">
        {#each countdownData.otherCities as city (city.name + '::' + city.zone)}
          <TimezoneCard
            city={city}
            isUser={false}
            onRemove={handleRemoveCity}
            onMidnight={handleCardMidnight}
          />
        {/each}
      </div>
    {/if}
  {/if}
</div>

{#if showModal}
  <CityModal
    {selectedCities}
    onAdd={handleAddCity}
    onClose={closeCityModal}
  />
{/if}

<style>
  :global(*) {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  :global(body) {
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);
    background-size: 200% 200%;
    animation: gradientShift 12s ease infinite;
    color: #fff;
    min-height: 100vh;
    padding: 20px;
  }

  :global(:focus-visible) {
    outline: 3px solid #FFD700;
    outline-offset: 3px;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  .container {
    max-width: 1200px;
    margin: 0 auto;
  }

  header {
    text-align: center;
    margin-bottom: 40px;
    padding: 20px 0;
  }

  h1 {
    font-size: 3em;
    margin-bottom: 10px;
    text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
  }

  .subtitle {
    font-size: 1.2em;
    opacity: 0.9;
  }

  .detected-timezone {
    text-align: center;
    margin-top: 10px;
    font-size: 0.9em;
    opacity: 0.8;
  }

  .controls {
    text-align: center;
    margin-bottom: 30px;
  }

  .add-city-btn {
    background: rgba(255, 255, 255, 0.2);
    border: 2px solid rgba(255, 255, 255, 0.5);
    color: white;
    padding: 12px 24px;
    font-size: 1em;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.3s ease;
    backdrop-filter: blur(10px);
  }

  .add-city-btn:hover {
    background: rgba(255, 255, 255, 0.3);
    transform: translateY(-2px);
  }

  .message {
    text-align: center;
    font-size: 1.5em;
    padding: 40px;
    background: rgba(255, 255, 255, 0.1);
    border-radius: 10px;
    backdrop-filter: blur(10px);
  }

  .countdown {
    font-size: 2em;
    font-weight: bold;
    text-align: center;
    margin: 15px 0;
    font-family: 'Courier New', monospace;
  }

  .goodbye-countdown {
    margin-top: 20px;
  }

  .hint {
    margin-top: 10px;
    font-size: 0.8em;
  }

  .goodbye-label {
    margin-top: 30px;
  }

  .user-timezone-section {
    margin-bottom: 30px;
  }

  .other-timezones-label {
    font-size: 1.2em;
    font-weight: bold;
    margin-bottom: 15px;
    opacity: 0.9;
  }

  .timezone-list {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 20px;
    margin-top: 20px;
  }

  .confetti-container {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 9999;
  }

  @media (max-width: 768px) {
    h1 {
      font-size: 2em;
    }

    .timezone-list {
      grid-template-columns: 1fr;
    }

    .countdown {
      font-size: 1.5em;
    }
  }
</style>
