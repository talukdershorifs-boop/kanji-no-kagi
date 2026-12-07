# Nihongo Global — নিজের সার্ভারে তোলার নির্দেশিকা

## অংশগুলো
| অংশ | ফোল্ডার | কাজ |
|---|---|---|
| ওয়েব অ্যাপ (ফ্রন্টএন্ড) | রিপোর রুট (`index.html`, `kanji.html`, `data/`, `books/`, `sv/`) | যেকোনো স্ট্যাটিক হোস্টে চলে (GitHub Pages, Nginx, Netlify) |
| API সার্ভার | `server/` | Node.js 22 + PostgreSQL: লগইন, ট্রায়াল, প্ল্যান, শিক্ষক, বুকিং, অ্যাডমিন |
| ডেটাবেস | PostgreSQL 16 | সব অ্যাকাউন্ট, বুকিং, সেটিংস |

## পদ্ধতি ১: নিজের VPS-এ Docker দিয়ে (সবচেয়ে সহজ)
1. সার্ভারে Docker ইনস্টল করুন (Ubuntu: `curl -fsSL https://get.docker.com | sh`)।
2. রিপো ক্লোন করুন: `git clone https://github.com/talukdershorifs-boop/kanji-no-kagi && cd kanji-no-kagi/deploy`
3. `cp .env.example .env` → `.env` ফাইলে পাসওয়ার্ডগুলো বদলান।
4. চালু করুন: `docker compose up -d`
   - ওয়েব অ্যাপ: `http://সার্ভার-IP:8080`
   - API: `http://সার্ভার-IP:8787/api/health`
5. ডোমেইন ও HTTPS: Caddy বা Nginx + Let's Encrypt দিয়ে `app.আপনার-ডোমেইন` → 8080 আর `api.আপনার-ডোমেইন` → 8787।
6. অ্যাপকে নতুন API চেনাতে `index.html`-এর শুরুতে থাকা `https://nihongo-global-api.onrender.com/api` ঠিকানাটা আপনার API ঠিকানায় বদলান।
7. ব্যাকআপ: `crontab -e` → `0 3 * * * /…/deploy/backup.sh` (প্রতিদিন রাত ৩টায়, ৩০ দিন রাখে)।

## পদ্ধতি ২: Render-এ রাখা (এখন যেভাবে চলছে)
- API: `nihongo-global-api` (Singapore), ডেটাবেস: `nihongo-global-db`।
- ⚠️ ফ্রি Postgres **৩০ দিন পর (২০২৭-০১-০৬) Render নিজেই মুছে দেয়**। তার আগে ড্যাশবোর্ড → Database → Plan → **Basic-256mb (~$6/মাস)** নিন, অথবা পদ্ধতি ১-এ সরিয়ে নিন।
- ফ্রি ওয়েব সার্ভিস ১৫ মিনিট কেউ না খুললে ঘুমায় (প্রথম খোলায় ৩০–৫০ সেকেন্ড)। আসল ব্যবহারকারী এলে **Starter ($7/মাস)** নিন।
- কোড বদলালে: Render → nihongo-global-api → **Manual Deploy → Deploy latest commit**।

## ডেটা সরানো (Render → নিজের সার্ভার)
```
pg_dump "<Render External Database URL>" > nihongo.sql
docker compose exec -T db psql -U nihongo nihongo < nihongo.sql
```
(External URL পেতে Render-এ Database → Networking-এ নিজের IP যোগ করুন।)

## কার্ডে পেমেন্ট চালু করা (Stripe)
1. stripe.com-এ অ্যাকাউন্ট খুলুন (জাপানি ব্যবসা/ব্যক্তিগত তথ্য লাগবে)।
2. Developers → API keys → **Secret key** কপি।
3. Developers → Webhooks → endpoint: `https://<API>/api/stripe/webhook`, event: `checkout.session.completed` → **Signing secret** কপি।
4. Render (বা `.env`)-এ `STRIPE_SECRET_KEY` ও `STRIPE_WEBHOOK_SECRET` বসিয়ে রিডিপ্লয়।
তারপর প্ল্যান কেনা ও ক্লাস ফি — দুটোই কার্ডে হবে, পেমেন্টের পর নিজে থেকে চালু হবে।

## অ্যাডমিন যা যা বদলাতে পারেন (অ্যাপের ভেতর থেকে, কোড ছাড়া)
অ্যাপ নাম, ঘোষণা ব্যানার, পেমেন্টের নির্দেশনা (ব্যাংক/PayPay নম্বর), ট্রায়ালের দিন, প্রতিটা প্ল্যানের নাম-দাম-মেয়াদ, নতুন সাইন আপ চালু/বন্ধ, মেইনটেন্যান্স মোড, সাপোর্ট যোগাযোগ; ব্যবহারকারীর ভূমিকা, প্ল্যান, ট্রায়াল, পাসওয়ার্ড, অ্যাকাউন্ট বন্ধ/মুছে ফেলা; সব বুকিং; অডিট লগ; CSV এক্সপোর্ট।

## নিরাপত্তা
- `developer` পাসওয়ার্ড প্রথম লগইনেই বদলান।
- `APP_SECRET` বদলালে সবাইকে আবার লগইন করতে হবে।
- পাসওয়ার্ড scrypt দিয়ে হ্যাশ করা; লগইন-সাইন আপে রেট লিমিট আছে।
