# global-countdown
[![AI Slop Inside](https://sladge.net/badge.svg)](https://sladge.net)

A global New Year's countdown timer built with Svelte + Vite that shows real-time countdowns to midnight across multiple timezones around the world.

## Features

- 🌍 **Global Coverage**: Choose from 129 cities across 95 timezones worldwide
- 📍 **Auto-Detection**: Automatically detects your browser's timezone and highlights it
- 🎨 **Modern UI**: Built with Svelte 5 runes for reactive, component-based architecture
- 🗺️ **World Map**: Live world map coloring countries green (or amber when partly arrived) once their new year has arrived
- 🔗 **Shareable Links**: Copy a link with your selected cities (`?cities=...`)
- 🔊 **Mute Toggle**: Turn the midnight chime on or off; respects reduced-motion preferences for confetti
- 🐞 **Debug Mode**: Append `?debug=1` to the URL to preview the countdown outside the season
- 📅 **Seasonal**: Active from December 24th through January 15th
- ⏱️ **Real-Time**: Updates every second with live countdowns
- 🎊 **Celebration Mode**: Shows special message and confetti when midnight arrives
- 💾 **Persistent**: Remembers your selected cities via localStorage
- 📱 **Responsive**: Beautiful design that works on both desktop and mobile devices

## Live Demo

Visit the live countdown at: [https://niknikovsky.github.io/global-countdown/](https://niknikovsky.github.io/global-countdown/)

## Technologies Used

- **Svelte 5** - Modern, reactive UI framework
- **Vite 8** - Fast build tool and development server
- **JavaScript Intl API** - Accurate timezone handling
- **CSS Grid** - Responsive layout
- **GitHub Actions** - Automated deployment to GitHub Pages

## Development

### Prerequisites

- Node.js 22 LTS or higher
- npm (comes with Node.js)

### Setup

```bash
# Clone the repository
git clone https://github.com/NikNikovsky/global-countdown.git
cd global-countdown

# Install dependencies
npm install

# Start development server
npm run dev
```

The app will be available at `http://localhost:5173`

### Debug Mode

Append `?debug=1` to the URL (e.g. `http://localhost:5173/?debug=1`) to bypass the December 24–January 15 date gate and preview the countdown, cards, and world map on any date.

### Shareable City Links

Use **🔗 Copy link** to generate a URL containing your selected cities (`?cities=Name::Zone,...`). Shared cities are validated against known IANA timezones and capped at 20 entries before being applied.

### Build

```bash
# Check Svelte/accessibility diagnostics
npm run check

# Build for production
npm run build

# Preview production build
npm run preview
```

## Project Structure

```
/
├── src/
│   ├── App.svelte              # Main application component
│   ├── main.js                 # Application entry point
│   ├── global.css              # Global styles and animations
│   └── lib/
│       ├── TimezoneCard.svelte # Timezone card component
│       ├── CityModal.svelte    # City selection modal
│       ├── WorldMap.svelte     # World map component
│       ├── timezones.js        # Timezone data
│       ├── storage.js          # LocalStorage utilities
│       ├── dateUtils.js        # Date calculations
│       ├── tick.js             # Centralized 1-second tick store
│       └── effects.js          # Visual and audio effects
├── .github/
│   ├── workflows/
│   │   └── deploy.yml          # CI/CD pipeline
│   ├── copilot-instructions.md # GitHub Copilot guidelines
│   └── dependabot.yml          # Automated dependency updates
├── public/                     # Static assets
├── index.html                  # HTML entry point
├── package.json                # Dependencies
└── vite.config.js              # Vite configuration
```

## How It Works

The application:
1. Detects your current timezone using the browser's Intl API
2. Calculates the exact moment of midnight (00:00:00) on January 1st for each timezone
3. Displays real-time countdowns showing days, hours, minutes, and seconds remaining
4. Shows celebration messages and confetti when New Year arrives in each timezone
5. Only displays content from December 24th through January 15th (shows a notice on other dates)
6. Allows you to add/remove cities and saves your preferences

## Cities Included

129 cities across 95 unique timezones from around the world, including:
- Pacific: Auckland, Sydney, Tokyo, Hong Kong, Singapore, etc.
- Asia: Mumbai, Dubai, Bangkok, Seoul, etc.
- Europe: London, Paris, Berlin, Moscow, etc.
- Africa: Cairo, Johannesburg, Lagos, etc.
- Americas: New York, Los Angeles, São Paulo, Buenos Aires, etc.

## Deployment

The app is automatically deployed to GitHub Pages via GitHub Actions on every push to the `Default` or `main` branch.

## License

This project is open source and available for anyone to use.


