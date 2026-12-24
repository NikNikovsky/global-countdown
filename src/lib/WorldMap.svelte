<script>
  import countries, { VIEW_BOX } from 'world-map-country-shapes';
  import * as ct from 'countries-and-timezones';
  import { now } from './tick.js';
  import { getTimeInTimezone } from './dateUtils.js';

  // Simplified markers for Pacific island nations missing from world-map-country-shapes
  const EXTRA_SHAPES = [
    { id: 'KI', shape: 'M120 484 h12 v12 h-12 Z' },   // Kiribati (Line Islands, UTC+14)
    { id: 'WS', shape: 'M38 571 h12 v12 h-12 Z' },    // Samoa (UTC+13)
    { id: 'TO', shape: 'M21 612 h12 v12 h-12 Z' },    // Tonga (UTC+13)
    { id: 'TV', shape: 'M1989 542 h12 v12 h-12 Z' }   // Tuvalu (UTC+12)
  ];

  let mapCountries = [...countries, ...EXTRA_SHAPES.filter(extra => !countries.some(c => c.id === extra.id))];

  function getCountryStates(timestamp) {
    const states = {};
    const utc = new Date(timestamp);
    const targetYear = utc.getUTCMonth() === 11 ? utc.getUTCFullYear() + 1 : utc.getUTCFullYear();

    for (const country of Object.values(ct.getAllCountries())) {
      const zones = country.timezones || [];
      if (!zones.length) continue;
      try {
        let arrived = 0;
        for (const zone of zones) {
          const time = getTimeInTimezone(zone, utc);
          if (time && time.year === targetYear && time.month === 0 && time.day === 1) {
            arrived++;
          }
        }
        states[country.id] = arrived === zones.length ? 'green' : arrived > 0 ? 'partial' : 'red';
      } catch {
        // Skip countries with unavailable timezone data
      }
    }
    return states;
  }

  let countryStates = $derived.by(() => getCountryStates($now));

  function fillFor(countryId) {
    const state = countryStates[countryId];
    if (state === 'green') return '#2ecc71';
    if (state === 'partial') return '#f39c12';
    return '#e74c3c';
  }
</script>

<div class="world-map-wrap">
  <svg class="world-map" viewBox={VIEW_BOX} role="img" aria-label="World map showing which countries have reached the new year">
    {#each mapCountries as c (c.id)}
      <path
        d={c.shape}
        fill={fillFor(c.id)}
        stroke="rgba(255,255,255,0.4)"
        stroke-width="0.5"
      />
    {/each}
  </svg>
  <div class="map-legend">
    <span class="legend-item"><span class="swatch green"></span> New year arrived</span>
    <span class="legend-item"><span class="swatch amber"></span> Partially arrived</span>
    <span class="legend-item"><span class="swatch red"></span> Still waiting</span>
  </div>
</div>

<style>
  .world-map-wrap {
    margin: 30px auto;
    max-width: 1000px;
  }
  .world-map {
    width: 100%;
    height: auto;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.05);
  }
  .map-legend {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 20px;
    margin-top: 10px;
    font-size: 0.9em;
    opacity: 0.9;
  }
  .legend-item {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .swatch {
    width: 14px;
    height: 14px;
    border-radius: 3px;
    display: inline-block;
  }
  .swatch.green { background: #2ecc71; }
  .swatch.amber { background: #f39c12; }
  .swatch.red { background: #e74c3c; }
</style>
