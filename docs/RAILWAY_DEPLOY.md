# تشغيل الواجهة الخلفية JRVEIS على Railway — دليل النشر خطوة بخطوة

**المشروع:** `jarvis-ai-os` — الكود الخلفي الكامل المرفوع على GitHub في مستودع `mareimahamud-bot/Jrveis-` (عام).
**الطريقة:** Railway — API + Worker + Postgres + Redis (كلهم خدمات دائمة شغالة على طول).

---

## ⚠️ التكلفة — اقرأ ده الأول

Railway **مش مجاني** للباك إند ده:

- خطة **Hobby**: اشتراك **$5/شهر** + الاستهلاك. الـ $5 دي **أرضية مش سقف** — الاشتراك بيديك $5 استهلاك، ولو الاستهلاك زاد عن $5 بتدفع الفرق.
- خطة **Free**: $0 وفيها $5 استهلاك شهري من غير كارت، بس الخدمات **بتنام** لما مفيش استخدام — وده مينفعش للباك إند ده (الـ Worker والـ WebSocket لازم يفضلوا شغالين على طول). فالـ Free **مش مناسبة** هنا.
- التكلفة الواقعية للستاك كامل (API + Worker + Postgres + Redis) شغال 24 ساعة: حوالي **$20–40/شهر** (الـ CPU بـ $20/vCPU/شهر والرام بـ $10/GB/شهر، والخروج $0.05/GB). الـ $5 بتاعة Hobby بتغطي جزء بس.
- خطة Hobby محتاجة **كارت بنكي** (post-paid).
- **نصيحة مهمة:** حط حد استهلاك أقصى (Hard usage limit) من إعدادات المشروع عشان الفاتورة متفاجئكش (الحد الأدنى $10). Railway بيبعت تنبيهات عند 75% و90% من الحد.

---

## اللي اتجهز في المستودع

- `railway.json` — إعدادات خدمة الـ API (بناء Dockerfile + أمر التشغيل + Healthcheck + الـ Migrations).
- `railway.worker.json` — إعدادات خدمة الـ Worker (نفس الـ Dockerfile، أمر تشغيل مختلف، من غير Healthcheck لأن الـ Worker مفيهوش HTTP server).
- `docker/Dockerfile.api` — **اتصلّح**: كان فيه خطأ بيخلي البناء يفشل. الـ Dockerfile بيحط `NODE_ENV=production`، وده بيخلي `npm install` يتخطى الـ devDependencies — ومنها TypeScript وPrisma CLI اللي البناء محتاجهم (`npx prisma generate` و`npm run build`). دلوقتي البناء بيستخدم `npm install --include=dev` فالـ devDependencies بتتنصّب والبناء بينجح، والـ Prisma CLI بيبقى موجود في الصورة النهائية عشان `prisma migrate deploy`.

**ملحوظة عن ملفات railway.json:** شركة Railway أعلنت إن ملفات `railway.json` (اللي اسمها Config as Code) هتتوقف وهيتم استبدالها بنظام جديد (Infrastructure as Code). فالدليل ده بيظبط **كل الإعدادات من لوحة تحكم Railway نفسها كمصدر أساسي** — وملفات `railway.json` موجودة كمرجع ونسخة احتياطية. لو لوحة التحكم قرأت الملف، الإعدادات هتتطبق لوحدها؛ ولو لأ، الإعدادات اللي هتحطها يدويًا في اللوحة هي اللي هتشتغل. في الحالتين النتيجة واحدة.

---

## الخطوة 1: إنشاء حساب ومشروع Railway

1. افتح `railway.com` وسجّل حساب (بإيميلك).
2. ارقّي الخطة لـ **Hobby** ($5/شهر) — من إعدادات الحساب/المشروع (Billing). هتحتاج كارت بنكي.
3. اعمل مشروع جديد: **New Project** → **Deploy from GitHub repo** → اختار المستودع `mareimahamud-bot/Jrveis-` (هتحتاج تربط حساب GitHub بتاعك بـ Railway الأول لو مش مربوط).

---

## الخطوة 2: إضافة Postgres و Redis

1. في المشروع، اضغط **+ New** → **Database** → **Add Postgres**. Railway هينشئ خدمة Postgres ويديها متغير `DATABASE_URL`.
2. اضغط **+ New** → **Database** → **Add Redis**. Railway هينشئ خدمة Redis ويديها متغير `REDIS_URL`.
3. الخدمات دي في نفس المشروع بتتكلم مع بعض على شبكة خاصة، والـ API والـ Worker هيوصلوا ليها عن طريق Reference Variables (في الخطوة الجاية).

---

## الخطوة 3: خدمة الـ API

1. الخدمة اللي اتعملت من الـ repo (أول خدمة) هي الـ API. اتأكد إن إعداداتها كده (من Settings → Build & Deploy):
   - **Builder:** Dockerfile
   - **Dockerfile Path:** `docker/Dockerfile.api`
   - **Start Command:** `node dist/main.js`
   - **Pre-deploy Command:** `npx prisma migrate deploy`
   - **Healthcheck Path:** `/health`
   - **Restart Policy:** On Failure
2. لو لوحة التحكم قرأت `railway.json`، الإعدادات دي هتكون متظبطة لوحدها — راجعها بس وتأكد.

---

## الخطوة 4: خدمة الـ Worker

1. في نفس المشروع، اضغط **+ New** → **GitHub Repo** → اختار نفس المستودع `mareimahamud-bot/Jrveis-` (خدمة تانية من نفس الـ repo).
2. في إعدادات الخدمة دي (Settings):
   - **Config Path:** `/railway.worker.json` (عشان تقرأ إعدادات الـ Worker مش الـ API)
   - **Builder:** Dockerfile
   - **Dockerfile Path:** `docker/Dockerfile.api`
   - **Start Command:** `node dist/worker.js`
   - **Healthcheck:** مفيش — الـ Worker مفيهوش HTTP server، فمتحطش Healthcheck Path
   - **Restart Policy:** On Failure
3. متعملش Domain للـ Worker — هو بيشتغل في الخلفية بس ومش محتاج دومين عام.

---

## الخطوة 5: متغيرات البيئة (Env Vars) — في لوحة تحكم Railway

حط المتغيرات دي في **كل من خدمتي API و Worker** (Variables → Add Variable). المتغيرات اللي جاية من Postgres/Redis بتتحط كـ Reference Variables — اختار اسم الخدمة من القايمة وهيتحط المرجع لوحده.

### متغيرات إجبارية (لازم تتظبط)

| المتغير | القيمة | منين تجيبها |
|---|---|---|
| `NODE_ENV` | `production` | ثابتة |
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` | Reference Variable — اختار خدمة Postgres من القايمة |
| `REDIS_URL` | `${{Redis.REDIS_URL}}` | Reference Variable — اختار خدمة Redis من القايمة |
| `JWT_ACCESS_SECRET` | قيمة عشوائية 64 حرف hex | شغّل `openssl rand -hex 32` على جهازك وحط الناتج |
| `JWT_REFRESH_SECRET` | قيمة عشوائية تانية 64 حرف hex | نفس الأمر مرة تانية (لازم تكون قيمة مختلفة عن اللي فوق) |
| `API_BASE_URL` | الدومين العام بتاع الـ API | بعد أول Deploy، خد الدومين من Railway (مثلاً `https://jrveis-api.up.railway.app`) وحطه هنا، وبعدها اعمل Redeploy |
| `CORS_ORIGINS` | نفس الدومين العام | نفس الدومين اللي فوق |
| `BOOTSTRAP_ADMIN_EMAIL` | إيميل الأدمن | الإيميل اللي حطيته في ملف `.env` المحلي (متكتبهوش في أي مكان عام) |
| `BOOTSTRAP_ADMIN_PASSWORD` | باسورد الأدمن | الباسورد اللي حطيته في ملف `.env` المحلي (متكتبهوش في أي مكان عام) |
| `GEMINI_API_KEY` | مفتاح Gemini | مفتاح Google AI Studio بتاعك (نفس اللي شغال في SARUR، أو واحد جديد من `aistudio.google.com/apikey`) |
| `DEFAULT_LLM_PROVIDER` | `gemini` | ثابتة |
| `DEFAULT_LLM_MODEL` | `gemini-2.5-flash` | ثابتة |
| `SANDBOX_ENABLED` | `false` | ثابتة — الـ sandbox محتاج Docker daemon، وده مش متاح على Railway |

### متغيرات اختيارية (سيبها فاضية لو مش محتاجها دلوقتي)

- `OPENAI_API_KEY`، `ANTHROPIC_API_KEY` — لو عايز تستخدم مزود LLM تاني غير Gemini.
- `ELEVENLABS_API_KEY`، `STABILITY_API_KEY`، `RUNWAY_API_KEY` — للصوت والصور والفيديو.
- `SERPAPI_API_KEY` — للبحث (اختياري؛ Semantic Scholar وPubMed شغالين من غير مفتاح).
- `OAUTH_TOKEN_ENCRYPTION_KEY` — لازم لو هتفعّل OAuth (ولّدها بـ `openssl rand -hex 32`)، ومعاها `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` إلخ.
- `STORAGE_DRIVER` — سيبه `local` للتجربة؛ بس خد بالك إن التخزين المحلي على Railway **مؤقت** (بيتمسح مع كل Deploy). للإنتاج استخدم S3 (`STORAGE_DRIVER=s3` + `S3_ENDPOINT` و`S3_BUCKET` و`S3_ACCESS_KEY_ID` و`S3_SECRET_ACCESS_KEY`).
- `PYTHON_AI_URL` و`PYTHON_RESEARCH_URL` و`PYTHON_DATA_URL` و`PYTHON_MEDIA_URL` — سيبهم زي ما هم (خدمات Python مش منشورة على Railway دلوقتي، والباك إند بيتعامل مع غيابها بشكل سليم وبيرجع `not_configured`).

### متغيرات متحطّهاش

- **`PORT`** — Railway بيحقنه لوحده، متحطّهوش يدويًا.
- أي قيمة من ملف `.env` المحلي غير اللي في الجدول فوق — ملف `.env` نفسه مبيترفعش ومبيتنسخش.

---

## الخطوة 6: النشر والتحقق

1. بعد ما تظبط المتغيرات، اعمل **Deploy** (أو Railway هينشر لوحده لما تدفع الكود).
2. الـ API هيعمل `prisma migrate deploy` قبل ما يشتغل (من الـ Pre-deploy Command) — راجع الـ Logs وتأكد إن الـ Migration نجحت.
3. لو الـ Migration منجحتش من الـ Pre-deploy، شغّلها يدويًا مرة واحدة:
   ```bash
   railway login
   railway link
   railway run npx prisma migrate deploy
   ```
   (أو من لوحة التحكم: خدمة الـ API → القايمة → Run a one-off command)
4. اتأكد إن الـ API شغال:
   ```bash
   curl https://<RAILWAY_DOMAIN>/health
   curl https://<RAILWAY_DOMAIN>/health/ready
   ```
   الأول لازم يرجّع `{"status":"ok", ...}`، والتاني `{"status":"ready", ...}` (لو الـ DB والـ Redis متصلين).
5. جرّب تسجيل الدخول بإيميل الأدمن والباسورد اللي حطيتهم (من `POST /api/v1/auth/login`).
6. راجع لوجات الـ Worker وتأكد إنه شغال وبيسمع الـ Queue (هتلاقي `JARVIS worker running` في اللوجات).

---

## حدود مهمة على Railway

- **الـ Sandbox مش هيشتغل** — محتاج Docker daemon، وRailway مش بيدي وصول لـ Docker socket. الـ `SANDBOX_ENABLED=false` بيخلي أي محاولة تشغيل كود ترجع خطأ واضح بدل ما تفشل بصمت.
- **التخزين المحلي مؤقت** — أي ملفات بتترفع على `STORAGE_DRIVER=local` هتتمسح مع الـ Deploy. استخدم S3 للإنتاج.
- **خدمات Python مش منشورة** — الباك إند شغال من غيرها، بس المزايا اللي بتعتمد عليها هترجع `not_configured`. لو احتجتها بعدين، ممكن تضيفها كخدمات منفصلة (كل واحدة ليها Dockerfile في `services/python-*/Dockerfile`).
- **الـ WebSocket (Socket.IO) شغال** على Railway — الـ Proxy بتاع Railway بيدعم الـ WebSocket.
- **الدومين العام** — Railway بيدي دومين `*.up.railway.app` لكل خدمة. لو عايز دومين مخصص، ضيفه من إعدادات الخدمة (Domains).

---

## استكشاف الأخطاء

| المشكلة | السبب المحتمل | الحل |
|---|---|---|
| البناء بيفشل في `npx prisma generate` أو `npm run build` | نسخة قديمة من الـ Dockerfile (قبل إصلاح `--include=dev`) | تأكد إن الـ Deploy بيستخدم أحدث كود من `main` |
| الـ API مش بيشتغل / Crash loop | `DATABASE_URL` أو `REDIS_URL` مش متظبطين | تأكد إنهم Reference Variables للـ Postgres والـ Redis اللي في نفس المشروع |
| `/health` شغال بس `/health/ready` بيرجع 503 | الـ DB أو الـ Redis مش متصلين | راجع الـ Logs والمتغيرات، وتأكد إن Postgres والـ Redis شغالين |
| الـ Migration فشلت | الـ `DATABASE_URL` غلط أو الـ Postgres لسه بيشتغل | استنى شوية وشغّلها يدويًا بالأمر اللي في الخطوة 6 |
| الـ Worker بيـ Crash loop | الـ DB لسه مش جاهز (الـ Migration لسه مخلصتش) | الـ Restart Policy هيرجّعه لوحده بعد ما الـ API يخلّص الـ Migration |
| فاتورة أعلى من المتوقع | 4 خدمات شغالة 24 ساعة | راجع الاستهلاك من لوحة التحكم، وحط Hard usage limit |

---

## الخلاصة

- **الخدمات:** API (Dockerfile + `/health`) + Worker (نفس الصورة، `node dist/worker.js`) + Postgres + Redis (managed).
- **التكلفة:** Hobby $5/شهر اشتراك + استهلاك؛ التوقع الواقعي للستاك كامل ~$20–40/شهر. حط Hard usage limit.
- **اللي لسه محتاج مفاتيح:** Gemini (أو LLM تاني)، ولو عايز الصوت/الصور/الفيديو والـ OAuth والـ S3 — كلها اختيارية للتشغيل الأساسي.

**المصادر:** [Railway Pricing](https://docs.railway.com/pricing) و[Plans](https://docs.railway.com/pricing/plans) و[Config as Code](https://docs.railway.com/reference/config-as-code).
