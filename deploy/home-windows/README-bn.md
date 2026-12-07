# নিজের Windows কম্পিউটারে Nihongo Global সার্ভার চালানো

ওয়েবসাইট (index.html, বই, ছবি) GitHub Pages-এই থাকবে। ওটা ফ্রি, সবসময় চালু থাকে আর আলাদা কিছু করতে হয় না।
আপনার কম্পিউটারে চলবে শুধু **API + ডাটাবেস**: লগইন, পেমেন্ট, ক্লাস বুকিং, মেসেজ।

## আগে জেনে নিন (সৎ পরামর্শ)
- কম্পিউটারটা **২৪ ঘণ্টা চালু** রাখতে হবে। কম্পিউটার বন্ধ, স্লিপ বা রিস্টার্ট হলে কেউ লগইন করতে পারবে না।
- বিদ্যুৎ বা ইন্টারনেট গেলে সার্ভারও বন্ধ থাকবে।
- Windows Update নিজে নিজে রিস্টার্ট করে। তাই Docker Desktop-এ "Start when you sign in" চালু রাখুন আর Windows-এ অটো-লগইন সেট করুন।
- ব্যাকআপ রাখা **বাধ্যতামূলক** (নিচের ধাপ ৬)। হার্ডডিস্ক নষ্ট হলে ব্যাকআপ ছাড়া সব হারাবে।
- শুরুর দিকে কম ব্যবহারকারী থাকলে এভাবে চালানো ঠিক আছে। ব্যবহারকারী বাড়লে VPS-এ সরানো ভালো (খরচ মাসে প্রায় ৳৭০০–১,০০০ / ¥৮০০–১,০০০)। সেজন্য `deploy/DEPLOY.md` দেখুন। একই Docker ফাইল সেখানেও চলবে।

## ধাপ ১ — Docker Desktop ইনস্টল
1. https://www.docker.com/products/docker-desktop/ থেকে Windows ভার্সন নামিয়ে ইনস্টল করুন। WSL 2 ইনস্টল করতে বললে "OK" দিন, তারপর রিস্টার্ট করুন।
2. Docker Desktop খুলুন: Settings → General → ✅ **Start Docker Desktop when you sign in**।
3. Windows Settings → System → Power → Sleep: **Never** করুন (প্লাগে লাগানো অবস্থায়)।

## ধাপ ২ — প্রজেক্ট নামানো
1. GitHub-এ রিপোজিটরি `kanji-no-kagi` খুলুন → সবুজ **Code** বাটন → **Download ZIP**।
2. ZIP-টা `C:\NihongoGlobal` ফোল্ডারে আনজিপ করুন।
3. `deploy\home-windows` ফোল্ডারে গিয়ে `.env.example` ফাইলটা কপি করে নাম দিন `.env`। Notepad দিয়ে খুলে সব `change-me` বদলান। পাসওয়ার্ডগুলো লম্বা আর এলোমেলো দিন।

## ধাপ ৩ — Render থেকে ডাটা আনা (একবারই)
Render-এর ফ্রি ডাটাবেস **২০২৭-০১-০৬** তারিখে বন্ধ হবে। Render-এর নিয়ম অনুযায়ী এরপর ১৪ দিন সময় থাকে, তারপর সব ডাটা মুছে যায়। তাই এর আগেই নিচের কাজটা করুন:
1. Render Dashboard → `nihongo-global-db` → **Connect** → **External Database URL** কপি করুন।
2. `MIGRATE-FROM-RENDER.bat`-এ ডাবল-ক্লিক করুন → URL পেস্ট করে Enter দিন।
   (এটা **প্রথমবার START.bat চালানোর আগেই** করুন। তাহলে সব ব্যবহারকারী, ক্লাস আর পেমেন্ট একবারে চলে আসবে।)

## ধাপ ৪ — সার্ভার চালু
`START.bat`-এ ডাবল-ক্লিক করুন। শেষে `{"ok":true,...}` দেখালে সার্ভার চালু হয়ে গেছে।

## ধাপ ৫ — ইন্টারনেট থেকে ঢোকার পথ (HTTPS) — যেকোনো একটা বেছে নিন
**অপশন A — Tailscale Funnel (ফ্রি, ডোমেইন লাগে না, সবচেয়ে সহজ)**
1. https://tailscale.com/download থেকে Windows অ্যাপ ইনস্টল করে লগইন করুন।
2. PowerShell খুলে লিখুন: `tailscale funnel --bg 8787`
3. যে ঠিকানাটা দেখাবে সেটা কপি করুন, যেমন `https://my-pc.tail1234.ts.net`। প্রথমবার Funnel চালু করার অনুমতি চাইলে ব্রাউজারে "Enable" দিন।

**অপশন B — Cloudflare Tunnel (নিজের ডোমেইন থাকলে, যেমন api.nihongo-global.com)**
1. Cloudflare-এ ডোমেইন যোগ করুন → Zero Trust → Networks → Tunnels → Create tunnel → Docker বেছে নিন → **token** কপি করুন।
2. Public hostname: `api.আপনার-ডোমেইন` → Service: `http://api:8787`।
3. `.env`-এ `CLOUDFLARE_TUNNEL_TOKEN=` এর পরে token বসিয়ে আবার START.bat চালান।

রাউটারে কোনো পোর্ট খুলতে হবে না, দুটো পথেই HTTPS নিজে থেকে চলে আসবে।

## ধাপ ৬ — অ্যাপকে নতুন সার্ভারের ঠিকানা জানানো
GitHub-এ `data/server.json` ফাইল খুলুন → ✏️ Edit → ঠিকানা বদলে লিখুন, যেমন:
```
{"api":"https://my-pc.tail1234.ts.net/api"}
```
শেষে অবশ্যই `/api` থাকবে। Commit করুন। ১–২ মিনিট পর সবার অ্যাপ নতুন সার্ভারে চলে যাবে, কোড বদলাতে হবে না।
নতুন সার্ভারে সবাইকে একবার আবার লগইন করতে হবে, তবে পাসওয়ার্ড একই থাকবে।

## ধাপ ৭ — প্রতিদিন অটো ব্যাকআপ
1. Windows-এ "Task Scheduler" খুলুন → Create Basic Task → Daily → রাত ৩টা → Start a program → `C:\NihongoGlobal\deploy\home-windows\BACKUP.bat`।
2. ব্যাকআপ `backups` ফোল্ডারে জমা হবে, ৩০ দিনের পুরোনোগুলো নিজে থেকে মুছে যাবে। OneDrive থাকলে সেখানেও একটা কপি যাবে।
3. ব্যাকআপ থেকে ফেরত আনতে: `docker compose exec -T db psql -U nihongo -d nihongo < backups\nihongo-YYYYMMDD-HHMM.sql`

## আপডেট এলে
নতুন ZIP নামিয়ে পুরোনো ফোল্ডারের উপর বসিয়ে দিন। শুধু `.env` আর `backups` রেখে দেবেন। তারপর START.bat চালান। ডাটা Docker-এর আলাদা জায়গায় (volume) থাকে, তাই কিছু হারাবে না।

## নিরাপত্তা
- `.env` ফাইল কাউকে পাঠাবেন না আর GitHub-এ আপলোড করবেন না।
- API শুধু `127.0.0.1`-এ খোলা থাকে। বাইরে থেকে ঢোকা যায় শুধু Tailscale বা Cloudflare দিয়ে।
- Windows Update আর অ্যান্টিভাইরাস চালু রাখুন।
