// Every sound is synthesised with Web Audio, so the game loads no audio file: a rain-and-crowd
// bed that swells with the excitement, the kick, the whistle, the post and the roar of a goal.

export function createAudio() {
  let ctx = null;
  let bed = null;
  let bedGain = null;
  let master = null;

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i += 1) {
      last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
      data[i] = last * 6;
    }
    return buffer;
  }

  /** Starts audio on the first click or key, as browsers require. */
  function unlock() {
    if (ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = 0.6;
    master.connect(ctx.destination);
    bed = ctx.createBufferSource();
    bed.buffer = noiseBuffer(3);
    bed.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    filter.Q.value = 0.5;
    bedGain = ctx.createGain();
    bedGain.gain.value = 0.05;
    bed.connect(filter).connect(bedGain).connect(master);
    bed.start();
  }

  function tone(freq, seconds, type, volume, slideTo = null) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain).connect(master);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  function burst(seconds, freq, volume) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(seconds);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    src.connect(filter).connect(gain).connect(master);
    src.start();
  }

  function play(sound) {
    if (!ctx) return;
    if (sound.kind === 'kick') tone(140, 0.12, 'sine', 0.35 + 0.4 * sound.power, 60);
    if (sound.kind === 'tackle') burst(0.15, 900, 0.4);
    if (sound.kind === 'post') tone(880, 0.5, 'triangle', 0.35, 820);
    if (sound.kind === 'whistle') {
      const len = sound.long ? 0.9 : sound.short ? 0.18 : 0.45;
      tone(2900, len, 'square', 0.06, 2750);
    }
    if (sound.kind === 'roar') burst(3.2, 1400, 0.9);
  }

  /** The crowd bed follows the match's excitement every frame. */
  function setExcitement(level) {
    if (!bedGain) return;
    bedGain.gain.setTargetAtTime(0.04 + level * 0.14, ctx.currentTime, 0.3);
  }

  return { unlock, play, setExcitement };
}
