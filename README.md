# Sloptube

/skill:migrate-external-project Source: code archive. Migrate the attached project into Lovable.

**Live app**: https://sloptube.lovable.app

## GIF provider: KLIPY

The GIF picker now uses the KLIPY GIF API. Create an app key in the [KLIPY Partner Panel](https://partner.klipy.com/api-keys), then add this environment variable to Vercel for both Preview and Production:

```env
VITE_KLIPY_APP_KEY=your_klipy_app_key
```

The picker requests `content_filter=high`, preserves KLIPY's returned result order, and displays the required `Search KLIPY` placeholder with visible KLIPY attribution. Existing Gifsnap GIF links remain renderable in older posts.

Testing keys are limited to 100 API requests per hour. Request Production access in the KLIPY Partner Panel when testing is complete.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
