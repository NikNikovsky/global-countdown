const NOTIFICATION_DISPLAY_DURATION = 5000; // 5 seconds
const FADE_OUT_DURATION = 500; // 0.5 seconds
const TAB_TITLE_DURATION = 10000; // 10 seconds

const SOUND_KEY = 'soundEnabled';

export function isSoundEnabled() {
  try {
    const stored = localStorage.getItem(SOUND_KEY);
    if (stored === null) return true;
    return stored === 'true';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled) {
  try {
    localStorage.setItem(SOUND_KEY, String(enabled));
  } catch {
    // ignore
  }
}

export function playChime() {
  if (!isSoundEnabled()) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + i * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.2, now + i * 0.15 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.15 + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.15);
      osc.stop(now + i * 0.15 + 0.4);
    });
    setTimeout(() => ctx.close(), 1200);
  } catch {
    // ignore audio errors
  }
}

export function createConfetti() {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  const container = document.getElementById('confettiContainer');
  if (!container) return;
  
  const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff', '#ffa500'];
  
  for (let i = 0; i < 100; i++) {
    setTimeout(() => {
      const confetti = document.createElement('div');
      confetti.className = 'confetti';
      confetti.style.position = 'fixed';
      confetti.style.width = '10px';
      confetti.style.height = '10px';
      confetti.style.left = Math.random() * 100 + '%';
      confetti.style.top = '-10px';
      confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
      confetti.style.animation = 'confetti-fall 3s linear forwards';
      
      const delay = Math.random() * 0.5;
      confetti.style.animationDelay = delay + 's';
      const duration = Math.random() * 2 + 2; // 2-4 seconds
      confetti.style.animationDuration = duration + 's';
      
      container.appendChild(confetti);
      
      setTimeout(() => confetti.remove(), (duration + delay) * 1000);
    }, i * 30);
  }
}

export function showNotificationPopup(message) {
  const popup = document.createElement('div');
  popup.className = 'notification-popup';
  popup.setAttribute('role', 'status');
  popup.setAttribute('aria-live', 'polite');
  popup.textContent = message;
  popup.style.position = 'fixed';
  popup.style.top = '20px';
  popup.style.left = '50%';
  popup.style.transform = 'translateX(-50%)';
  popup.style.background = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
  popup.style.color = 'white';
  popup.style.padding = '20px 30px';
  popup.style.borderRadius = '15px';
  popup.style.boxShadow = '0 10px 40px rgba(0, 0, 0, 0.5)';
  popup.style.fontSize = '1.2em';
  popup.style.fontWeight = 'bold';
  popup.style.zIndex = '10000';
  popup.style.animation = 'slideDown 0.5s ease-out';
  popup.style.border = '2px solid rgba(255, 215, 0, 0.8)';
  popup.style.backdropFilter = 'blur(10px)';
  popup.style.textAlign = 'center';
  popup.style.maxWidth = '90%';
  
  document.body.appendChild(popup);
  
  setTimeout(() => {
    popup.style.animation = 'fadeOut 0.5s ease-out forwards';
    setTimeout(() => popup.remove(), FADE_OUT_DURATION);
  }, NOTIFICATION_DISPLAY_DURATION);
}

let titleRestoreTimer;

export function updateTabTitle(cityName, originalTitle, count = 1) {
  document.title = count > 1
    ? `🎊 Happy New Year to ${count} cities! 🎊`
    : `🎊 Happy New Year to ${cityName}! 🎊`;

  if (titleRestoreTimer) clearTimeout(titleRestoreTimer);
  titleRestoreTimer = setTimeout(() => {
    document.title = originalTitle;
    titleRestoreTimer = null;
  }, TAB_TITLE_DURATION);
}
