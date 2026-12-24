# Little Things

A small, responsive keepsake website that turns shared photos, videos, songs, and a handwritten-style note into a virtual USB gift.

## Run it

Serve the folder with any static web server over **HTTPS** (or `localhost`). Browser Web Crypto is required for encryption. There are no build steps or dependencies.

## Make it yours

- Select **Plug it in** to open the virtual desktop.
- Add photos by uploading an image or using a photo link; add videos and songs with YouTube or Spotify links. Uploaded photos are resized and encrypted in this browser, but use photo links when you want a keepsake link that is easy to share.
- Edit the sticky note and its color, screen greeting, desktop title, USB label and color, page color, wallpaper, and animated cat garden.
- Choose a passphrase when you first open the keepsake. Local saves are encrypted in the browser.
- **Share this** encrypts the keepsake into the link. The recipient needs the same passphrase to open it; send the passphrase separately from the link.

Encryption and decryption happen in your browser with AES-GCM and a passphrase-derived key. The passphrase is never placed in the URL or sent to this site, and there is no password reset: if you forget it, the keepsake cannot be recovered. The encrypted link is still a bearer link, so protect it and share the passphrase through a separate channel. The browser must trust the site code it loads; a maliciously changed site could capture a passphrase, and unlocked memories are visible in that browser session.

Uploaded photos are resized to fit within 512 KB and encrypted with the keepsake in this browser. They are not sent to a server, and they can make encrypted share links too large to use; use photo links for shareable keepsakes. Linked photos, videos, and songs still come from their original websites. This static site has no server-side accounts or private gallery.
