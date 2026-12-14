/**
 * The sound of the teletype. The browser makes it from noise and a low thump, so there is
 * no recording. It was made by ear, not copied from a real teletype.
 */

/** How long a sound lasts, in seconds. */
const STRIKE = 0.05;
const RETURN = 0.16;

export class TeletypeSound {
    /** From 0, which is silent, to 1. */
    volume: number = 0;

    #context: AudioContext | undefined;
    #noise: AudioBuffer | undefined;

    /** Type one character. A space moves the carriage but nothing hits the paper. */
    type(character: string): void {
        // No two strikes sound quite the same.
        const vary = 0.9 + Math.random() * 0.2;

        if (character === " ") {
            this.#click(900 * vary, 0.12, STRIKE);
            this.#thump(110 * vary, 0.12, STRIKE);
        } else {
            this.#click(2400 * vary, 0.5, STRIKE);
            this.#thump(170 * vary, 0.4, STRIKE);
        }
    }

    /** The carriage goes back to the left and the paper moves up. */
    returnCarriage(): void {
        this.#click(700, 0.3, RETURN);
        this.#thump(80, 0.4, RETURN);
    }

    /** Noise around one pitch, which dies away. */
    #click(pitch: number, loudness: number, seconds: number): void {
        const context = this.#readyContext();
        if (context === undefined) {
            return;
        }
        const source = new AudioBufferSourceNode(context, { buffer: this.#noise });
        const filter = new BiquadFilterNode(context, {
            type: "bandpass",
            frequency: pitch,
            Q: 0.8,
        });
        source.connect(filter).connect(this.#fade(context, loudness, seconds));
        source.start(0, Math.random() * 0.5, seconds);
    }

    /** A low note that drops and dies away. */
    #thump(pitch: number, loudness: number, seconds: number): void {
        const context = this.#readyContext();
        if (context === undefined) {
            return;
        }
        const source = new OscillatorNode(context, { frequency: pitch });
        source.frequency.exponentialRampToValueAtTime(
            pitch / 2,
            context.currentTime + seconds,
        );
        source.connect(this.#fade(context, loudness, seconds));
        source.start();
        source.stop(context.currentTime + seconds);
    }

    #fade(context: AudioContext, loudness: number, seconds: number): GainNode {
        const fade = new GainNode(context, { gain: loudness * this.volume });

        fade.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + seconds);
        fade.connect(context.destination);
        return fade;
    }

    /**
     * Browsers do not allow sound until the visitor has clicked something, so this is put
     * off until there is something to type.
     */
    #readyContext(): AudioContext | undefined {
        if (this.volume === 0) {
            return undefined;
        }
        this.#context ??= new AudioContext();
        this.#noise ??= oneSecondOfNoise(this.#context);

        if (this.#context.state !== "running") {
            void this.#context.resume();
            return undefined;
        }
        return this.#context;
    }
}

function oneSecondOfNoise(context: AudioContext): AudioBuffer {
    const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = buffer.getChannelData(0);

    for (let i = 0; i < samples.length; i++) {
        samples[i] = Math.random() * 2 - 1;
    }
    return buffer;
}
