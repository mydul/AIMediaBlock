<p align="center"><img src="assets/logo.svg" width="96" alt="AI Block logo"></p>
<h1 align="center">AI Block - Free AI Media blocker</h1>
<p align="center">Blurs AI-labelled images and videos on YouTube, Facebook, TikTok and Instagram.<br>
<a href="https://www.mydul.me/AIMediaBlock/">Website</a> · <a href="AIBlock-v2.1.0.zip">Download</a> · <a href="https://www.mydul.me/AIMediaBlock/#privacy">Privacy</a></p>

## Features
- Platform AI labels on YouTube, Facebook, TikTok and Instagram
- AI hashtags in captions, AI metadata in image files, known generator sites
- Blur or black out, with a warning; double-click to show
- Block or trust accounts, report mistakes
- On/off switch per site and a session counter
- No account, ads or analytics

## Install (Chrome / Edge)
1. Download and unzip the release, or clone this repository.
2. Open `chrome://extensions`, turn on **Developer mode**.
3. Click **Load unpacked** and choose the `extension` folder (`ai-blocker` in the zip).

## Project layout
| Path | Content |
|---|---|
| `extension/sites.js` | Platform-specific selectors. Update this when a site changes. |
| `extension/detect.js` | File metadata and generator-site checks |
| `extension/content.js` | Blocking, warnings, double-click, right-click actions |
| `index.html`, `assets/` | Website (GitHub Pages) |

## Limits
Media with no label, hashtag or metadata is not detected. No AI text detection.
Platform layouts change often. Bug reports with the site name and a screenshot are welcome.

## License
[MIT](LICENSE) © 2026 Md Mydul Islam
