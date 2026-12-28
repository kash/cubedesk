# Wired StackMat input

CubeDesk implements the audio decoder in `client/components/timer/time-display/stackmat/`.
The decoder, microphone input and audio worklet are original CubeDesk code. They use
browser APIs and include no third-party decoder code or dependencies. The existing
CubeDesk timer hook and input picker use the repository's license. Replacing the
vendored decoder leaves the project's GPL-3.0-or-later license unchanged.

## Protocol references

- [freundTech's protocol description, archived by PaddyCo](https://github.com/PaddyCo/StackmatTimer/blob/main/Protocol.md)
  describes the hand and ready indicators, five time digits and checksum.
- [Gen 4 serial measurements by m9aertner](https://github.com/m9aertner/StackMatGen4TimerTeensy/blob/master/StackMatGen4-Timer.md)
  describe six time digits and timers that send `I` with the stopped time.

## Decoding

The worklet compares samples a quarter of a bit apart to detect voltage changes
even when the input drifts. A gap longer than a serial byte lets the next edge
establish polarity. The decoder synchronizes to each start bit and samples the
eight data bits and stop bit at their centers, using the audio context's sample
rate and 1,200 baud. Only complete packets with a recognized header, valid time,
matching digit checksum and LF/CR terminator reach the timer.

Both time formats convert directly to integer milliseconds. A centisecond reading
of `1:23.45` becomes 83,450 ms. A millisecond reading of `1:23.456` becomes
83,456 ms.

During a solve, `S` or `I` with a positive time ends the solve immediately.
For timers that leave the running indicator on, three consecutive readings of
the same positive time confirm a stop. This tolerates a single duplicate packet.
A reset, ended input track or 750 ms without a valid packet cancels an active
solve without saving an estimated time.
