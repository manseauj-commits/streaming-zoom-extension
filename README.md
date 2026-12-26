# Ultrawide Stream Zoom

A Chrome extension that zooms and pans video on streaming sites, built for ultrawide monitors. Use it to get rid of the black bars around a video that doesn't match your screen's shape.

## Features

- Zoom from 1× to 4×, with a slider or presets (1.25×, 1.33×, 1.5×, 2×, 3×)
- Pan horizontally and vertically to choose which part of the picture stays in view
- **Smart Fill** calculates the zoom from the video's and your screen's aspect ratios
- On/off toggle and one-click reset
- No accounts, no tracking, no network requests

## Install

The extension isn't on the Chrome Web Store, so load it from source:

1. Clone this repo, or download it with **Code → Download ZIP** and extract it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder that contains `manifest.json`.

There is no build step. Other Chromium browsers, such as Edge and Brave, should load it the same way.

## Use

1. Start a video, then click the extension's icon in the toolbar.
2. Click **Smart Fill**, or pick a zoom level.
3. Adjust **Pan X** and **Pan Y** if something important is cropped.

**Reset** puts the video back to normal.

## Supported sites

The extension looks for the largest visible video on the page, so it isn't limited to a fixed list. It includes entries for Netflix, YouTube, Disney+, Prime Video, Max, Hulu, Apple TV+, Twitch, Crunchyroll and others; see `PLATFORMS` in [content.js](content.js).

## Limitations

- Zooming crops the edges of the picture, which can include subtitles or player controls.
- Smart Fill uses the video file's dimensions. If black bars are part of the video itself, set the zoom by hand.
- Settings apply to the current tab and are lost when the page reloads.
- Videos embedded in an iframe from another page aren't detected.

## Permissions

| Permission | Why |
| --- | --- |
| Access to all sites | Find and zoom the video on whichever site you're watching |
| `activeTab`, `scripting` | Load the zoom script into tabs that were open before the extension was installed |

## Project structure

| File | Purpose |
| --- | --- |
| `manifest.json` | Extension manifest (Manifest V3) |
| `content.js` | Finds the video and applies zoom and pan |
| `popup.html`, `popup.css`, `popup.js` | Toolbar popup |
| `gen-icons.js` | Optional script that draws the icons (needs Node.js and the `canvas` package) |

## License

[MIT](LICENSE)
