// ============ Floating petals (ambient background) ============
(function initPetals(){
  const layer = document.getElementById('petal-layer');
  if(!layer) return;
  const petalSVGs = [
    `<svg width="18" height="18" viewBox="0 0 18 18"><path d="M9 0C9 0 12 5 12 9C12 12.3 9 14 9 14C9 14 6 12.3 6 9C6 5 9 0 9 0Z" fill="#F0C6CE"/></svg>`,
    `<svg width="16" height="16" viewBox="0 0 18 18"><path d="M9 0C9 0 12 5 12 9C12 12.3 9 14 9 14C9 14 6 12.3 6 9C6 5 9 0 9 0Z" fill="#CC8496"/></svg>`,
    `<svg width="14" height="14" viewBox="0 0 18 18"><circle cx="9" cy="9" r="7" fill="#A7B394" opacity="0.7"/></svg>`
  ];
  const total = 14;
  for(let i=0;i<total;i++){
    const p = document.createElement('div');
    p.className = 'petal';
    p.innerHTML = petalSVGs[i % petalSVGs.length];
    p.style.left = Math.random()*100 + 'vw';
    p.style.setProperty('--drift', (Math.random()*80-40)+'px');
    p.style.animationDuration = (10 + Math.random()*10) + 's';
    p.style.animationDelay = (Math.random()*12) + 's';
    layer.appendChild(p);
  }
})();

// ============ Cursor heart trail (desktop only) ============
(function initCursorTrail(){
  if(window.matchMedia('(pointer: coarse)').matches) return;
  let last = 0;
  window.addEventListener('mousemove', (e)=>{
    const now = Date.now();
    if(now - last < 60) return;
    last = now;
    const h = document.createElement('div');
    h.className = 'cursor-heart';
    h.textContent = '♡';
    h.style.left = e.clientX + 'px';
    h.style.top = e.clientY + 'px';
    document.body.appendChild(h);
    setTimeout(()=>h.remove(), 900);
  });
})();

// ============ Scroll reveal ============
(function initReveal(){
  const els = document.querySelectorAll('.reveal');
  if(!('IntersectionObserver' in window)){
    els.forEach(el=>el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver((entries)=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });
  els.forEach(el=>io.observe(el));
})();

// ============ Page transition curtain ============
(function initPageTransitions(){
  // entrance overlay: appears instantly (holding, no animation yet) so it can
  // mask any brief audio buffering before we reveal the page
  const curtain = document.createElement('div');
  curtain.id = 'curtain';
  curtain.className = 'entering-hold';
  curtain.innerHTML = '<div class="panel"></div><div class="panel"></div><div class="panel"></div><div class="panel"></div>';
  document.body.appendChild(curtain);

  const MIN_HOLD = 250;   // always hold briefly so the reveal never feels jumpy
  const MAX_HOLD = 900;   // never make the person wait long even if music stalls
  const startedAt = Date.now();
  let revealed = false;

  function reveal(){
    if(revealed) return;
    revealed = true;
    const wait = Math.max(MIN_HOLD - (Date.now() - startedAt), 0);
    setTimeout(()=>{
      curtain.classList.remove('entering-hold');
      curtain.classList.add('entering');
      setTimeout(()=>curtain.remove(), 700);
    }, wait);
  }

  window.addEventListener('music-ready', reveal, { once:true });
  setTimeout(reveal, MAX_HOLD); // fallback so the page always reveals

  // intercept internal nav links
  document.querySelectorAll('a[data-transition]').forEach(link=>{
    link.addEventListener('click', function(e){
      const href = this.getAttribute('href');
      if(!href || href.startsWith('#')) return;
      e.preventDefault();
      const leave = document.createElement('div');
      leave.id = 'curtain';
      leave.className = 'leaving';
      leave.innerHTML = '<div class="panel"></div><div class="panel"></div><div class="panel"></div><div class="panel"></div>';
      document.body.appendChild(leave);
      setTimeout(()=>{ window.location.href = href; }, 500);
    });
  });
})();

// ============ Active chapter dot ============
(function markActiveChapter(){
  const path = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.chapter-nav a').forEach(a=>{
    const href = a.getAttribute('href');
    if(href === path) a.classList.add('active');
  });
})();

// ============ Background music (autoplay, fades in, continues across pages) ============
(function initMusic(){
  const audio = document.getElementById('bg-music');
  const btn = document.getElementById('music-toggle');
  const signalReady = ()=>window.dispatchEvent(new Event('music-ready'));

  if(!audio){ signalReady(); return; }

  const KEY_PLAYING = 'bgmusic-playing';
  const KEY_TIME = 'bgmusic-time';
  const KEY_STARTED = 'bgmusic-started'; // has the fade-in already happened once this visit?
  const TARGET_VOLUME = 0.5;
  const FADE_MS = 5000;

  function setPlayingUI(isPlaying){
    if(!btn) return;
    btn.classList.toggle('playing', isPlaying);
    btn.setAttribute('aria-label', isPlaying ? 'Jeda musik' : 'Putar musik');
  }

  function fadeVolumeTo(target, duration){
    audio.volume = 0;
    const steps = 30;
    const stepTime = duration / steps;
    let count = 0;
    const iv = setInterval(()=>{
      count++;
      audio.volume = Math.min(target, (target * count) / steps);
      if(count >= steps) clearInterval(iv);
    }, stepTime);
  }

  // restore playback position saved from the previous page
  const savedTime = parseFloat(sessionStorage.getItem(KEY_TIME) || '0');
  function applySavedTime(){
    if(savedTime > 0 && isFinite(savedTime)){
      try{ audio.currentTime = savedTime; }catch(e){}
    }
  }
  if(audio.readyState >= 1) applySavedTime();
  else audio.addEventListener('loadedmetadata', applySavedTime, { once:true });

  const isFirstStartEver = sessionStorage.getItem(KEY_STARTED) !== 'true';
  audio.volume = isFirstStartEver ? 0 : TARGET_VOLUME;

  function markStarted(){
    sessionStorage.setItem(KEY_STARTED, 'true');
    sessionStorage.setItem(KEY_PLAYING, 'true');
    setPlayingUI(true);
    if(isFirstStartEver) fadeVolumeTo(TARGET_VOLUME, FADE_MS);
    signalReady();
  }

  // if the browser blocks unmuted autoplay, start muted instead and unmute
  // on the very first tap/click/key anywhere on the page — not the button specifically
  function fallbackToGestureUnlock(){
    audio.muted = true;
    audio.play().then(signalReady).catch(signalReady);
    function unlock(){
      audio.muted = false;
      markStarted();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
    }
    window.addEventListener('pointerdown', unlock, { once:true });
    window.addEventListener('keydown', unlock, { once:true });
    window.addEventListener('touchstart', unlock, { once:true });
  }

  const shouldAutoResume = isFirstStartEver || sessionStorage.getItem(KEY_PLAYING) === 'true';

  if(shouldAutoResume){
    const attempt = audio.play();
    if(attempt && attempt.then){
      attempt.then(markStarted).catch(fallbackToGestureUnlock);
    } else {
      markStarted();
    }
  } else {
    signalReady();
  }

  if(btn){
    btn.addEventListener('click', ()=>{
      if(audio.paused || audio.muted){
        audio.muted = false;
        audio.play().then(markStarted).catch(()=>{});
      } else {
        audio.pause();
        setPlayingUI(false);
        sessionStorage.setItem(KEY_PLAYING, 'false');
      }
    });
  }

  // keep sessionStorage roughly in sync with playback position
  setInterval(()=>{
    if(!audio.paused){
      sessionStorage.setItem(KEY_TIME, String(audio.currentTime));
    }
  }, 400);

  window.addEventListener('beforeunload', ()=>{
    sessionStorage.setItem(KEY_TIME, String(audio.currentTime));
    sessionStorage.setItem(KEY_PLAYING, String(!audio.paused));
  });
})();

// ============ Confetti / heart burst helper (used on closing page) ============
function burstHearts(originXPercent){
  const symbols = ['♡','❀','✿'];
  for(let i=0;i<18;i++){
    const h = document.createElement('div');
    h.textContent = symbols[Math.floor(Math.random()*symbols.length)];
    h.style.position = 'fixed';
    h.style.left = (originXPercent + (Math.random()*16-8)) + 'vw';
    h.style.bottom = '8vh';
    h.style.fontSize = (1 + Math.random()*1.6) + 'rem';
    h.style.color = Math.random() > 0.5 ? '#CC8496' : '#A7B394';
    h.style.pointerEvents = 'none';
    h.style.zIndex = 50;
    h.style.transition = 'transform 1.7s ease-out, opacity 1.7s ease-out';
    document.body.appendChild(h);
    requestAnimationFrame(()=>{
      h.style.transform = `translate(${(Math.random()*220-110)}px, -${320+Math.random()*220}px) rotate(${Math.random()*80-40}deg)`;
      h.style.opacity = '0';
    });
    setTimeout(()=>h.remove(), 1800);
  }
}