<p align="center"><img src="assets/logo.svg" width="96" alt="AI Block logo"></p>
<h1 align="center">AI Block - Free AI Media blocker</h1>
<p align="center">Blurs AI-labelled images and videos on YouTube, Facebook, TikTok and Instagram.<br>
For Chrome, Edge and Firefox.<br>
<a href="https://www.mydul.me/AIMediaBlock/">Website</a> · <a href="https://github.com/mydul/AIMediaBlock/releases/latest">Latest release</a> · <a href="https://www.mydul.me/AIMediaBlock/#privacy">Privacy</a></p>
 
## Download (v2.1.0)
| Browser | File |
|---|---|
| Chrome / Edge | [AIBlock-v2.1.0.zip](AIBlock-v2.1.0.zip) |
| Firefox 142+ (computer) | [AIBlock-firefox.zip](AIBlock-firefox.zip) |
 
## Features
- Platform AI labels on YouTube, Facebook, TikTok and Instagram
- AI hashtags in captions, AI metadata in image files, known generator sites
- Blur or black out, with a warning; double-click to show
- Block or trust accounts, report mistakes
- On/off switch per site and a session counter
- No account, ads or analytics
 
## Install (Chrome / Edge)
1. Download and unzip the Chrome / Edge file, or clone this repository.
2. Open `chrome://extensions` or `edge://extensions`, turn on **Developer mode**.
3. Click **Load unpacked** and choose the `extension` folder (`ai-blocker` in the zip).
4. Refresh the tabs that are already open.
 
## Install (Firefox)
1. Download the Firefox zip file. You do not need to unzip it.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on** and select the zip file.
4. Open **Add-ons and themes → AI Block → Permissions** and make sure access to websites is allowed.
5. Refresh the tabs that are already open.
 
Firefox removes a temporary add-on when you close the browser.
 
## Project layout
| Path | Content |
|---|---|
| `extension/sites.js` | Platform-specific selectors. Update this when a site changes. |
| `extension/detect.js` | File metadata and generator-site checks |
| `extension/content.js` | Blocking, warnings, double-click, right-click actions |
| `index.html`, `assets/` | Website (GitHub Pages) |
 
The `extension` folder is the Chrome / Edge version. The Firefox zip has the same code with a different `manifest.json`.
 
## Limits
Media with no label, hashtag or metadata is not detected. No AI text detection.
Platform layouts change often. Bug reports with the site name and a screenshot are welcome.
 
## License
[MIT](LICENSE) © 2026 Md Mydul Islam
 
