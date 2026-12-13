# Known Issues

## Whisper hallucination — repeated/duplicated segments

Whisper sometimes hallucinates and repeats the same or very similar segments, especially on long audio files. It processes audio in 30-second windows and can get "stuck" on the same part.

**Example:**
```
0:50 - 0:52  Управо то, е, управо то.
...
1:00 - 1:06  Е, управо то, е, управо то.
1:06 - 1:07  И управо то, све из пресликавања улазе.
```
The sentence was NOT repeated in the actual audio.

**Possible solutions:**
1. Post-processing — detect and remove duplicate segments (similar text within close time range)
2. Whisper parameters — `condition_on_previous_text=False`, `no_repeat_ngram_size` to reduce hallucinations
3. LLM normalization — extend normalize prompt to mark/remove duplicates

**Status:** Open

## Double waveform rendering in wavesurfer.js

Wavesurfer renders a mirrored waveform (top + bottom) even for mono audio. This is wavesurfer's default behavior. Attempts to fix with `barAlign`, `splitChannels`, and CSS overflow clipping did not fully resolve it.

**Status:** Open / cosmetic
