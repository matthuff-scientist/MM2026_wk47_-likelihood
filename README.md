# How likely is “Likely”? Words for chance

Makeover Monday 2026, week 47. A static, dependency-free canvas visualization of 5,174 people choosing the higher of two probability phrases (19 phrases, all 171 pairings).

Each stem is one pair. Stem height is how far the vote split is from 50/50, so taller means more agreement on which phrase is higher. Click a section to zoom in, then use **Reset view** or Esc to return.

Built by Matt Huff.

## Run locally

Open `index.html` in a browser, or serve the folder:

    python3 -m http.server 8000

## Deploy

- **Vercel:** import the repository and set the root directory to this folder. There is no build step.
- **GitHub Pages:** publish this folder from the repository settings.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page shell and styles |
| `viewer.js` | Canvas rendering, hover and zoom |
| `data.js` | Aggregated vote counts per pair and choice (no respondent-level data) |
| `vercel.json` | Static hosting headers |
