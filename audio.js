// Original effects rendered once into mono samples, then placed in stereo at runtime.
export function createSoundBank(ctx) {
  const rate = ctx.sampleRate;
  const bus = ctx.createDynamicsCompressor();
  bus.threshold.value = -12;
  bus.ratio.value = 5;
  bus.connect(ctx.destination);
  function render(seconds, makeSample) {
    const buffer = ctx.createBuffer(1, Math.ceil(rate * seconds), rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++)
      data[i] = makeSample(i / rate, i, data);
    return buffer;
  }
  const noise = () => Math.random() * 2 - 1;
  const sin = (phase) => Math.sin(2 * Math.PI * phase);
  function burst(long) {
    let low = 0,
      mid = 0;
    const tail = long ? 5 : 10;
    const echoes = (
      long ? [0.109, 0.174, 0.292, 0.406] : [0.073, 0.131, 0.213]
    ).map((t) => Math.round(t * rate));
    return render(long ? 1.6 : 0.85, (t, i, data) => {
      const n = noise();
      low += (n - low) * 0.043;
      mid += (n - mid) * 0.23;
      const crack = (n * 0.55 + mid * 1.4) * Math.exp(-t * (long ? 44 : 74));
      const body =
        sin((long ? 54 : 87) * t + 1.55 * (1 - Math.exp(-72 * t))) *
        0.52 *
        Math.exp(-t * tail * 2.7);
      let sample = crack + body + low * 1.8 * Math.exp(-tail * t);
      for (const delay of echoes)
        if (i >= delay) sample += 0.12 * data[i - delay];
      return Math.tanh(sample * 1.4) * Math.min(1, t * 3600);
    });
  }
  function step() {
    let dark = 0,
      grit = 0;
    return render(0.26, (t) => {
      const n = noise();
      dark += (n - dark) * 0.07;
      grit += (n - grit) * 0.46;
      const heel = Math.exp(-32 * t) * Math.min(1, t * 220);
      const scrape = Math.exp(-Math.abs(t - 0.079) * 32);
      return (
        (sin(118 * t - 135 * t * t) * 0.31 + dark) * heel +
        (grit * 0.26 + n * 0.06) * scrape
      );
    });
  }
  let bloom = 0;
  const nova = render(1.2, (t) => {
    bloom += 0.042 * (noise() - bloom);
    return (bloom * 2 + sin(82 * t - 27 * t * t) * 0.51) * Math.exp(-t * 5);
  });
  const hiss = render(
    0.96,
    (t) => noise() * 0.14 * Math.min(1, t * 35) * Math.exp(-4 * t),
  );
  const samples = {
    nova,
    hiss,
    ar: burst(false),
    sr: burst(true),
    step: step(),
  };
  return function play(kind, volume = 1, pan = 0) {
    const src = ctx.createBufferSource(),
      gain = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    src.buffer = samples[kind];
    src.playbackRate.value =
      (kind === "step" ? 0.85 : 0.965) +
      Math.random() * (kind === "step" ? 0.3 : 0.07);
    gain.gain.value = volume;
    stereo.pan.value = pan;
    src.connect(gain).connect(stereo).connect(bus);
    src.start();
  };
}
