// Procedural Web Audio API Music + SFX Engine + Dramatic AI Voice Intro Narrator
window.AudioManager = (() => {
  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let sfxGain = null;

  let volume = 0.65;
  let muted = false;
  let isPlayingBgm = false;
  let chaseIntensity = 0; // 0 = calm town, 1 = chasing, 2 = stage 2 panic chase
  let bgmTimer = null;
  let stepIndex = 0;
  let footstepCooldown = 0;

  // Intro AI Voice & Sprint HUSS loop state
  let isSpeakingIntro = false;
  let introSessionId = 0;
  let introNextTimer = null;
  let introDroneNodes = null;
  let activeIntroAudio = null;
  const preloadedPacks = {};
  let sprintHussAudio = null;
  let isSprintLoopActive = false;
  let voicePreset = "original"; // "original" | "sigma" | "femboy"

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      musicGain = ctx.createGain();
      sfxGain = ctx.createGain();
      musicGain.gain.value = 0.28;
      sfxGain.gain.value = 0.55;
      musicGain.connect(masterGain);
      sfxGain.connect(masterGain);
      masterGain.connect(ctx.destination);
      applyVolume();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function applyVolume() {
    if (activeIntroAudio) {
      activeIntroAudio.volume = muted ? 0 : Math.min(1, volume * 1.15);
    }
    if (sprintHussAudio) {
      sprintHussAudio.volume = muted ? 0 : Math.min(1, volume * 0.92);
    }
    if (!masterGain) return;
    const effective = muted ? 0 : volume;
    masterGain.gain.setTargetAtTime(effective, ctx.currentTime, 0.02);
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    applyVolume();
  }

  function getVolume() {
    return volume;
  }

  function setMuted(m) {
    muted = !!m;
    applyVolume();
    if (muted) {
      stopIntroVoice();
      setSprinting(false);
    }
  }

  function isMuted() {
    return muted;
  }

  function toggleMute() {
    setMuted(!muted);
    return muted;
  }

  function playTone(freq, duration, type = "square", gainVal = 0.18, dest = "sfx", slideTo = null, delay = 0) {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(dest === "music" ? musicGain : sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoise(duration, gainVal = 0.12, filterFreq = 1200, delay = 0) {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime + delay;
    const bufferSize = Math.floor(c.sampleRate * duration);
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    src.buffer = buffer;

    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq, now);

    const g = c.createGain();
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(sfxGain);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  // Cheerful pixel RPG town melody & tense chase melody
  const CALM_LEAD = [
    523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 523.25,
    440.00, 0, 523.25, 659.25, 587.33, 0, 493.88, 0,
    523.25, 0, 659.25, 783.99, 880.00, 0, 783.99, 659.25,
    587.33, 659.25, 523.25, 0, 523.25, 0, 0, 0
  ];
  const CALM_BASS = [
    130.81, 0, 196.00, 0, 146.83, 0, 196.00, 0,
    110.00, 0, 164.81, 0, 123.47, 0, 196.00, 0,
    130.81, 0, 196.00, 0, 174.61, 0, 130.81, 0,
    146.83, 0, 196.00, 0, 130.81, 0, 196.00, 0
  ];

  const CHASE_LEAD = [
    659.25, 622.25, 659.25, 0, 783.99, 0, 659.25, 587.33,
    523.25, 587.33, 659.25, 0, 493.88, 0, 587.33, 0,
    659.25, 783.99, 880.00, 0, 987.77, 880.00, 783.99, 659.25,
    783.99, 659.25, 587.33, 659.25, 523.25, 493.88, 440.00, 0
  ];
  const CHASE_BASS = [
    164.81, 164.81, 196.00, 164.81, 146.83, 146.83, 164.81, 146.83,
    130.81, 130.81, 146.83, 130.81, 123.47, 123.47, 146.83, 164.81,
    164.81, 164.81, 220.00, 196.00, 174.61, 174.61, 196.00, 164.81,
    146.83, 164.83, 174.61, 196.00, 164.81, 146.83, 130.81, 123.47
  ];

  function scheduleBgmStep() {
    if (!isPlayingBgm) return;
    const isChase = chaseIntensity >= 1;
    const isPanic = chaseIntensity >= 2;

    const leadArr = isChase ? CHASE_LEAD : CALM_LEAD;
    const bassArr = isChase ? CHASE_BASS : CALM_BASS;
    const idx = stepIndex % leadArr.length;

    const leadFreq = leadArr[idx];
    const bassFreq = bassArr[idx];
    const pitchBoost = isPanic ? 1.06 : 1.0;

    if (leadFreq > 0) {
      playTone(
        leadFreq * pitchBoost,
        isChase ? 0.11 : 0.16,
        isChase ? "sawtooth" : "square",
        isChase ? 0.12 : 0.09,
        "music"
      );
    }
    if (bassFreq > 0) {
      playTone(
        bassFreq * pitchBoost,
        isChase ? 0.10 : 0.18,
        "triangle",
        isChase ? 0.20 : 0.16,
        "music"
      );
    }
    if (isChase) {
      if (idx % 2 === 0) {
        playTone(90, 0.05, "sine", 0.14, "music", 40);
      } else {
        playNoise(0.03, 0.04, 4200);
      }
    } else if (idx % 4 === 2) {
      playNoise(0.025, 0.02, 3600);
    }

    stepIndex++;
    const stepMs = isPanic ? 115 : isChase ? 132 : 185;
    bgmTimer = setTimeout(scheduleBgmStep, stepMs);
  }

  function startBgm() {
    ensureContext();
    if (isPlayingBgm) return;
    isPlayingBgm = true;
    stepIndex = 0;
    scheduleBgmStep();
  }

  function stopBgm() {
    isPlayingBgm = false;
    if (bgmTimer) {
      clearTimeout(bgmTimer);
      bgmTimer = null;
    }
  }

  function setChaseIntensity(level) {
    chaseIntensity = level;
  }

  // SFX
  function playFootstep(sprinting, dt) {
    footstepCooldown -= dt;
    if (footstepCooldown > 0) return;
    footstepCooldown = sprinting ? 0.18 : 0.29;
    const freq = sprinting ? 230 + Math.random() * 50 : 170 + Math.random() * 35;
    playTone(freq, 0.035, "triangle", sprinting ? 0.09 : 0.055, "sfx", freq * 0.5);
  }

  function playAlert() {
    playTone(740, 0.07, "square", 0.18, "sfx", 980);
    playTone(1174.66, 0.16, "square", 0.20, "sfx", null, 0.065);
  }

  function playGroupAlert() {
    playTone(620, 0.07, "triangle", 0.13, "sfx", 840);
    playTone(930, 0.10, "triangle", 0.13, "sfx", null, 0.06);
  }

  function playTicketCollect() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      playTone(n, 0.16, "square", 0.18, "sfx", null, i * 0.065);
      playTone(n * 0.5, 0.16, "triangle", 0.14, "sfx", null, i * 0.065);
    });
  }

  function playNoTicketBuzz() {
    playTone(210, 0.11, "sawtooth", 0.14, "sfx", 170);
    playTone(165, 0.14, "sawtooth", 0.14, "sfx", 130, 0.11);
  }

  function playCapture() {
    stopBgm();
    playTone(280, 0.14, "sine", 0.24, "sfx", 620);
    playTone(587.33, 0.14, "square", 0.18, "sfx", null, 0.15);
    playTone(523.25, 0.14, "square", 0.18, "sfx", null, 0.30);
    playTone(466.16, 0.14, "square", 0.18, "sfx", null, 0.45);
    playTone(392.00, 0.38, "sawtooth", 0.20, "sfx", 220, 0.60);
  }

  function playVictory() {
    stopBgm();
    playNoise(0.95, 0.15, 750, 0.15);
    const melody = [
      { f: 523.25, t: 0.0, d: 0.12 },
      { f: 659.25, t: 0.12, d: 0.12 },
      { f: 783.99, t: 0.24, d: 0.12 },
      { f: 1046.5, t: 0.38, d: 0.25 },
      { f: 880.0, t: 0.64, d: 0.14 },
      { f: 1046.5, t: 0.80, d: 0.45 }
    ];
    melody.forEach((m) => {
      playTone(m.f, m.d, "square", 0.18, "sfx", null, m.t);
      playTone(m.f * 0.5, m.d, "triangle", 0.16, "sfx", null, m.t);
    });
  }

  function playUiClick() {
    playTone(620, 0.045, "square", 0.10, "sfx", 780);
  }

  // Cinematic Intro Underscore & Dramatic Hits
  function startIntroDrone() {
    const c = ensureContext();
    if (!c || muted || introDroneNodes) return;
    const osc1 = c.createOscillator();
    const osc2 = c.createOscillator();
    const osc3 = c.createOscillator();
    const filter = c.createBiquadFilter();
    const g = c.createGain();

    osc1.type = "sawtooth";
    osc2.type = "triangle";
    osc3.type = "sine";
    osc1.frequency.value = 55;     // A1 deep sub
    osc2.frequency.value = 82.41;  // E2 fifth tension
    osc3.frequency.value = 110;    // A2 pad

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(190, c.currentTime);
    filter.frequency.linearRampToValueAtTime(420, c.currentTime + 14);

    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.linearRampToValueAtTime(0.11, c.currentTime + 1.1);

    osc1.connect(filter);
    osc2.connect(filter);
    osc3.connect(filter);
    filter.connect(g);
    g.connect(musicGain);
    osc1.start();
    osc2.start();
    osc3.start();
    introDroneNodes = { osc1, osc2, osc3, g };
  }

  function stopIntroDrone() {
    if (!introDroneNodes || !ctx) return;
    try {
      const now = ctx.currentTime;
      introDroneNodes.g.gain.setTargetAtTime(0.0001, now, 0.14);
      introDroneNodes.osc1.stop(now + 0.35);
      introDroneNodes.osc2.stop(now + 0.35);
      introDroneNodes.osc3.stop(now + 0.35);
    } catch (_) {}
    introDroneNodes = null;
  }

  function playTrailerBeat(idx, total) {
    if (idx === 0) {
      // Opening eerie chime
      playTone(220, 0.7, "sine", 0.14, "sfx", 215);
    } else if (idx === 2) {
      // Dramatic reveal chord
      playTone(130.81, 0.6, "triangle", 0.16, "sfx", 98);
    } else if (idx === 6) {
      // Heartbeat double-thump on the 3-metre warning!
      playTone(72, 0.16, "sine", 0.24, "sfx", 42, 0);
      playTone(68, 0.22, "sine", 0.22, "sfx", 38, 0.24);
    } else if (idx === total - 1) {
      // Epic trailer bass drop on "ESCAPE THIS TOWN."
      playTone(82, 1.1, "sine", 0.34, "sfx", 32, 0);
      playTone(164.81, 0.85, "sawtooth", 0.14, "sfx", 55, 0);
      playNoise(0.45, 0.10, 520, 0);
    }
  }

  // Smart neural/natural AI voice selection (filters out tinny novelty voices!)
  const NOVELTY_BLOCKLIST = [
    "Fred", "Albert", "Bad News", "Bahh", "Bells", "Boing", "Bubbles",
    "Cellos", "Good News", "Jester", "Organ", "Superstar", "Trinoids",
    "Whisper", "Wobble", "Zarvox", "Ralph", "Kathy", "Junior"
  ];

  // Sprint viral "HUSS HUSS HUSS" loop
  const SPRINT_HUSS_SRC = encodeURI("audio/intro/Sound effects - HUSS HUSS HUSS.mp3");

  function ensureSprintHussAudio() {
    if (!sprintHussAudio && typeof Audio !== "undefined") {
      sprintHussAudio = new Audio(SPRINT_HUSS_SRC);
      sprintHussAudio.loop = true;
      sprintHussAudio.preload = "auto";
      sprintHussAudio.volume = muted ? 0 : Math.min(1, volume * 0.92);
    }
    return sprintHussAudio;
  }

  function setSprinting(active) {
    const shouldPlay = !!active && !muted;
    if (shouldPlay === isSprintLoopActive) return;
    isSprintLoopActive = shouldPlay;

    const audio = ensureSprintHussAudio();
    if (!audio) return;

    if (shouldPlay) {
      audio.volume = Math.min(1, volume * 0.92);
      audio.currentTime = 0;
      const p = audio.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } else {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch (_) {}
    }
  }

  // Only 3 curated AI voice presets (clean labels, no emojis)
  const PRESET_CONFIG = {
    original: {
      label: "Voice - Original",
      clipCount: 9,
      clipBase: "audio/intro/line_",
      playbackRate: 1.25,
      finalRate: 1.20,
      preservesPitch: false,
      pauseNormal: 130,
      pauseBeat: 240,
      pauseFinal: 600,
      fallbackRate: 1.25,
      fallbackPitch: 1.45
    },
    sigma: {
      label: "Voice - Sigma",
      clipCount: 9,
      clipBase: "audio/intro/sigma/line_",
      playbackRate: 0.93,
      finalRate: 0.88,
      preservesPitch: false,
      pauseNormal: 280,
      pauseBeat: 440,
      pauseFinal: 750,
      fallbackRate: 0.85,
      fallbackPitch: 0.65
    },
    femboy: {
      label: "Voice - Femboy",
      clipCount: 9,
      clipBase: "audio/intro/femboy/line_",
      playbackRate: 1.04,
      finalRate: 1.05,
      preservesPitch: true,
      pauseNormal: 160,
      pauseBeat: 260,
      pauseFinal: 620,
      fallbackRate: 1.08,
      fallbackPitch: 1.38
    }
  };

  function preloadVoicePack(presetKey) {
    if (typeof Audio === "undefined") return null;
    if (preloadedPacks[presetKey]) return preloadedPacks[presetKey];
    const cfg = PRESET_CONFIG[presetKey];
    if (!cfg) return null;
    const arr = [];
    for (let i = 0; i < cfg.clipCount; i++) {
      const a = new Audio(`${cfg.clipBase}${i}.mp3`);
      a.preload = "auto";
      arr.push(a);
    }
    preloadedPacks[presetKey] = arr;
    return arr;
  }

  function pickFallbackVoice() {
    if (!("speechSynthesis" in window)) return null;
    const allVoices = window.speechSynthesis.getVoices() || [];
    if (!allVoices.length) return null;
    const cleanEnglish = allVoices.filter((v) => {
      if (!v.lang || !v.lang.toLowerCase().startsWith("en")) return false;
      return !NOVELTY_BLOCKLIST.some((bad) => v.name.includes(bad));
    });
    const enhanced = cleanEnglish.find((v) => /Natural|Premium|Enhanced|Google|Online/i.test(v.name));
    return enhanced || cleanEnglish[0] || allVoices[0];
  }

  function cycleVoicePreset() {
    const keys = Object.keys(PRESET_CONFIG);
    const nextIdx = (keys.indexOf(voicePreset) + 1) % keys.length;
    voicePreset = keys[nextIdx];
    preloadVoicePack(voicePreset);
    return { key: voicePreset, label: PRESET_CONFIG[voicePreset].label };
  }

  function getVoicePresetInfo() {
    return { key: voicePreset, label: PRESET_CONFIG[voicePreset].label };
  }

  // Play studio-quality MP3 clips line-by-line for Original, Sigma, or Femboy
  function speakIntroMp3(lines, onLineStart, onDone, sessionId, presetKey) {
    const cfg = PRESET_CONFIG[presetKey] || PRESET_CONFIG.original;
    const clips = preloadVoicePack(presetKey);

    function playLine(idx) {
      if (sessionId !== introSessionId || muted) return;
      if (idx >= lines.length) {
        isSpeakingIntro = false;
        activeIntroAudio = null;
        if (onDone) onDone();
        return;
      }

      const isFinal = idx === lines.length - 1;
      if (onLineStart) onLineStart(idx);
      playTrailerBeat(idx, lines.length);

      const srcClip = (clips && clips[idx])
        ? clips[idx]
        : new Audio(`${cfg.clipBase}${idx}.mp3`);

      activeIntroAudio = srcClip;
      srcClip.currentTime = 0;
      srcClip.volume = muted ? 0 : Math.min(1, volume * 1.15);

      srcClip.preservesPitch = !!cfg.preservesPitch;
      srcClip.mozPreservesPitch = !!cfg.preservesPitch;
      srcClip.webkitPreservesPitch = !!cfg.preservesPitch;
      srcClip.playbackRate = isFinal ? cfg.finalRate : cfg.playbackRate;

      const pauseMs = isFinal
        ? cfg.pauseFinal
        : (idx === 5 || idx === 7)
          ? cfg.pauseBeat
          : cfg.pauseNormal;

      let finished = false;
      const advance = () => {
        if (finished || sessionId !== introSessionId) return;
        finished = true;
        srcClip.onended = null;
        srcClip.onerror = null;
        introNextTimer = setTimeout(() => playLine(idx + 1), pauseMs);
      };

      srcClip.onended = advance;
      srcClip.onerror = () => {
        if (sessionId !== introSessionId) return;
        speakIntroSpeechFallback(lines, onLineStart, onDone, sessionId, presetKey, idx);
      };

      const p = srcClip.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          if (sessionId !== introSessionId) return;
          speakIntroSpeechFallback(lines, onLineStart, onDone, sessionId, presetKey, idx);
        });
      }
    }

    playLine(0);
    return true;
  }

  // Fallback Web Speech narrator only if MP3 playback fails
  function speakIntroSpeechFallback(lines, onLineStart, onDone, sessionId, presetKey, startIdx = 0) {
    if (!("speechSynthesis" in window)) {
      isSpeakingIntro = false;
      if (onDone) onDone();
      return false;
    }

    const cfg = PRESET_CONFIG[presetKey] || PRESET_CONFIG.original;
    const voice = pickFallbackVoice();

    function speakLine(idx) {
      if (sessionId !== introSessionId || muted) return;
      if (idx >= lines.length) {
        isSpeakingIntro = false;
        if (onDone) onDone();
        return;
      }

      const lineObj = lines[idx];
      const isFinal = idx === lines.length - 1;
      if (onLineStart) onLineStart(idx);
      playTrailerBeat(idx, lines.length);

      try {
        const utter = new SpeechSynthesisUtterance(lineObj.text);
        if (voice) utter.voice = voice;
        utter.rate = cfg.fallbackRate;
        utter.pitch = cfg.fallbackPitch;
        utter.volume = Math.min(1, volume * 1.2);

        const pauseMs = isFinal ? 600 : 250;
        let finished = false;
        const advance = () => {
          if (finished || sessionId !== introSessionId) return;
          finished = true;
          introNextTimer = setTimeout(() => speakLine(idx + 1), pauseMs);
        };

        utter.onend = advance;
        utter.onerror = advance;
        window.speechSynthesis.speak(utter);
      } catch (_) {
        isSpeakingIntro = false;
        if (onDone) onDone();
      }
    }

    speakLine(startIdx);
    return true;
  }

  function speakIntro(lines, onLineStart, onDone) {
    stopIntroVoice();
    if (muted) return false;

    const sessionId = ++introSessionId;
    isSpeakingIntro = true;
    startIntroDrone();

    if (typeof Audio !== "undefined") {
      return speakIntroMp3(lines, onLineStart, onDone, sessionId, voicePreset);
    }
    return speakIntroSpeechFallback(lines, onLineStart, onDone, sessionId, voicePreset, 0);
  }

  function stopIntroVoice() {
    introSessionId++;
    isSpeakingIntro = false;
    if (introNextTimer) {
      clearTimeout(introNextTimer);
      introNextTimer = null;
    }
    if (activeIntroAudio) {
      try {
        activeIntroAudio.onended = null;
        activeIntroAudio.onerror = null;
        activeIntroAudio.pause();
        activeIntroAudio.currentTime = 0;
      } catch (_) {}
      activeIntroAudio = null;
    }
    stopIntroDrone();
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  function isVoiceSpeaking() {
    return isSpeakingIntro;
  }

  if (typeof window !== "undefined") {
    preloadVoicePack("original");
    ensureSprintHussAudio();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    }
  }

  return {
    ensureContext,
    setVolume,
    getVolume,
    setMuted,
    isMuted,
    toggleMute,
    startBgm,
    stopBgm,
    setChaseIntensity,
    setSprinting,
    playFootstep,
    playAlert,
    playGroupAlert,
    playTicketCollect,
    playNoTicketBuzz,
    playCapture,
    playVictory,
    playUiClick,
    speakIntro,
    stopIntroVoice,
    isVoiceSpeaking,
    cycleVoicePreset,
    getVoicePresetInfo
  };
})();
