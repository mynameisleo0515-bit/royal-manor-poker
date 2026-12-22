let ctx: AudioContext,
  track: GainNode,
  interval: number,
  bar = 0;
function note(
  freq: number,
  volume: number,
  duration: number,
  delay = 0,
  out?: GainNode,
) {
  const t = ctx.currentTime + delay,
    g = ctx.createGain(),
    osc = ctx.createOscillator();
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.009);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(g).connect(out || ctx.destination);
  osc.start(t);
  osc.stop(t + duration);
}
function noise(out: AudioNode, duration: number, level: number) {
  const n = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * duration),
      ctx.sampleRate,
    ),
    a = n.getChannelData(0);
  for (let i = 0; i < a.length; i++)
    a[i] = (Math.random() - 0.5) * level * (Math.random() < 0.0003 ? 16 : 1);
  const s = ctx.createBufferSource();
  s.buffer = n;
  s.loop = duration > 1;
  s.connect(out);
  s.start();
}
export function audio(settings: any, sound = "") {
  if (!window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    track = ctx.createGain();
    track.connect(ctx.destination);
    noise(track, 5, 0.012);
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  track.gain.value = settings.mute ? 0 : settings.music / 100;
  if (!track.gain.value) {
    clearInterval(interval);
    interval = 0;
  } else if (!interval) {
    const chord = () => {
      const a = [
        [38, 53, 57, 60, 64],
        [43, 53, 59, 62, 69],
        [36, 52, 55, 59, 62],
        [45, 55, 61, 65, 70],
      ][bar++ % 4];
      a.forEach((n, i) => {
        const hz = 440 * 2 ** ((n - 69) / 12);
        note(hz, 0.09, 2.6, i * 0.045, track);
        note(hz * 2, 0.018, 1, i * 0.045, track);
      });
      note(440 * 2 ** ((a[3] - 57) / 12), 0.04, 1.5, 1.7, track);
    };
    chord();
    interval = window.setInterval(chord, 2950);
  }
  if (settings.mute || !settings.fx || !sound) return;
  if (sound === "deal") noise(ctx.destination, 0.18, settings.fx * 0.00065);
  const sounds: Record<string, number[]> = {
    win: [392, 494, 587, 784],
    turn: [660, 880],
    check: [170],
    bet: [1450, 1850],
    all: [220, 330, 440],
    time: [510],
    deal: [260, 230, 245],
  };
  (sounds[sound] || [550]).forEach((f, i) =>
    note(
      f,
      0.0007 * settings.fx,
      sound === "win" || sound === "turn" ? 0.55 : 0.09,
      i * 0.095,
    ),
  );
}
