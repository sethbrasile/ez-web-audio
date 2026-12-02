import type { ParamController } from './base-param-controller'
import { BaseParamController } from './base-param-controller'

/**
 * Parameter controller for Sound and Track instances.
 *
 * Manages gain and detune parameters. Created automatically by Sound's constructor.
 */
export class SoundController extends BaseParamController implements ParamController {
  constructor(bufferSourceNode: AudioBufferSourceNode, gainNode: GainNode, pannerNode: StereoPannerNode) {
    super(bufferSourceNode, gainNode, pannerNode)
  }

  /**
   * Replace the audio source node (called on each play() since AudioBufferSourceNode is single-use).
   *
   * @param source - The new AudioBufferSourceNode
   */
  public updateAudioSource(source: OscillatorNode | AudioBufferSourceNode): void {
    this.transferDetuneTo(source)
    this.audioSource = source
  }
}
