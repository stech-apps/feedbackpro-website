# FeedbackPro intro video: real build

Run these in Terminal from this folder (`Marketing/Video/fbp-intro`).

```bash
npm install
npm run doctor
npm run build -- --yes --only wide --env /path/to/your/elevenlabs.env
```

- `--env` points to your key file (a line `ELEVENLABS_API_KEY=...`). Keep it outside this folder.
- This makes the 16:9 version with the real voice, ElevenLabs music and mouse-click sounds.
- The result is in `out/final/` (the file ending `-1080p.mp4`).

After you approve the 16:9 version, make the other sizes (they reuse the same audio, no extra ElevenLabs cost):

```bash
npm run build -- --yes --only square,tall --env /path/to/your/elevenlabs.env
```

Needs Node.js 22.19 or newer and ffmpeg (`brew install node ffmpeg`).
