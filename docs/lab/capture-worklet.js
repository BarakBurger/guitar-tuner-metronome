// Raw sample capture for the strum lab.
//
// An AnalyserNode polled from requestAnimationFrame is useless here. The whole question is
// which string sounded first, and the answer lives in a 5 to 30 ms window, while animation
// frames arrive every 16 ms and are allowed to drop. So the audio thread hands over every
// 128 sample block it is given and the main thread stitches them into one continuous
// timeline. Nothing is analysed here: a worklet that does real work is a worklet that
// glitches the input.

class Capture extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    // The buffer handed in is reused by the audio thread, so it has to be copied before it
    // crosses the port or the main thread reads whatever arrived next.
    if (channel && channel.length) this.port.postMessage(new Float32Array(channel));
    return true;
  }
}

registerProcessor('capture', Capture);
