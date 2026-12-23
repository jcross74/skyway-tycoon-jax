// The train pose drives the sounds. No wall-clock timers for station events,
// so changing the simulation speed also changes the length of the door slide.
function cabin(ctx, noise) {
  const mix = ctx.createGain()
  mix.gain.value = 0
  mix.connect(ctx.destination)
  const air = ctx.createBufferSource()
  air.buffer = noise
  air.loop = true
  const motor = ctx.createOscillator()
  const inverter = ctx.createOscillator()

  function channel(source) {
    const gain = ctx.createGain()
    gain.gain.value = 0
    source.connect(gain).connect(mix)
    return gain.gain
  }
  function band(hz, q) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = hz
    filter.Q.value = q
    air.connect(filter)
    return channel(filter)
  }
  const wheels = band(105, 0.85)
  const breeze = band(490, 0.68)
  const piston = band(2100, 1.2)
  const drive = channel(motor)
  const whine = channel(inverter)
  const loops = [air, motor, inverter]
  for (const source of loops) source.start()

  // Each bell has a quiet, slightly sharp partial that fades before the body.
  function bell(at, hz) {
    for (const ratio of [1, 2.02]) {
      const tone = ctx.createOscillator()
      tone.frequency.value = hz * ratio
      const gain = channel(tone)
      gain.setValueAtTime(0, at)
      gain.linearRampToValueAtTime(ratio === 1 ? 0.071 : 0.011, at + 0.01)
      gain.exponentialRampToValueAtTime(0.00001, at + 0.76 / ratio)
      tone.start(at)
      tone.stop(at + 0.78)
    }
  }

  let lastStop, lastVolume, lastSpeed, lastDoors
  return {
    update(volume, speed, stop, doors) {
      const t = ctx.currentTime
      if (volume !== lastVolume) {
        // Let the carriage noise return gradually after a station call.
        const fade = lastVolume == null ? .025 : volume < lastVolume ? .055 : .16
        mix.gain.setTargetAtTime(volume, t, fade)
        lastVolume = volume
      }
      if (speed !== lastSpeed) {
        const v = Math.min(1, Math.abs(speed) / 19)
        wheels.setTargetAtTime(0.035 + 0.32 * v, t, 0.12)
        breeze.setTargetAtTime(0.009 + 0.069 * v * v, t, 0.16)
        motor.frequency.setTargetAtTime(73 + 124 * v, t, 0.06)
        inverter.frequency.setTargetAtTime(225 + 407 * v, t, 0.06)
        // Traction is most audible at low speed, before rolling noise takes over.
        const torque = Math.min(1, v * 6) * (1 - 0.64 * v)
        drive.setTargetAtTime(0.021 * torque, t, 0.075)
        whine.setTargetAtTime(0.009 * torque, t, 0.06)
        lastSpeed = speed
      }
      // Joining a carriage already at the platform isn't a new arrival.
      if (lastStop === null && stop != null) {
        bell(t, 622.25)
        bell(t + 0.19, 830.61)
      }
      lastStop = stop
      if (doors !== lastDoors) {
        const slide = 4 * doors * (1 - doors)
        piston.setTargetAtTime(0.155 * slide, t, 0.045)
        lastDoors = doors
      }
    },
    stop() {
      const t = ctx.currentTime
      mix.gain.setTargetAtTime(0, t, 0.015)
      for (const source of loops) source.stop(t + 0.15)
    },
  }
}

export function createRideSound(context) {
  const noise = context.createBuffer(1, 2 * context.sampleRate, context.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  let train
  function dispose() {
    train?.stop()
    train = null
  }
  return {
    update({ active, volume, speed = 0, stop = null, doors = 0 }) {
      if (!active || !volume) return dispose()
      train ??= cabin(context, noise)
      train.update(volume, speed, stop, doors)
    },
    dispose,
  }
}
