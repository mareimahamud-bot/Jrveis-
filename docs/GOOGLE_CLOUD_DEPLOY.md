# تشغيل الواجهة الخلفية JRVEIS على Google Cloud — دليل النشر خطوة بخطوة

**المشروع:** `jarvis-ai-os` — الكود الخلفي الكامل المرفوع على GitHub في مستودع `mareimahamud-bot/Jrveis-` (عام).
**الطريقة:** Compute Engine VM + Docker Compose (API + Worker + Redis) + Neon لقاعدة البيانات.

---

## ⚠️ التكلفة والحدود — اقرأ ده الأول (الصورة الصادقة)

Google Cloud عنده جزئين مجانيين، وكل واحد ليه حدود لازم تعرفها قبل ما تبدأ:

### 1. الـ Always Free (مجاني للأبد، من غير تاريخ انتهاء)

- **VM واحدة e2-micro في الشهر** — 2 vCPU مشتركين (بيمثلوا 25% من نواة واحدة) + **1 جيجا رام** — وبس في 3 مناطق في أمريكا: `us-west1` (أوريغون)، `us-central1` (أيوا)، `us-east1` (ساوث كارولاينا). أي منطقة تانية (حتى `us-east4` في فيرجينيا) بتتحاسب بالكامل.
- **30 جيجا قرص standard** في الشهر — لازم تختار Standard persistent disk؛ الـ SSD والـ Balanced مدفوعين.
- **1 جيجا خروج (egress) في الشهر** — بعدها حوالي $0.12 لكل جيجا.
- **الـ IP العام مش مجاني!** الـ IPv4 الخارجي بيكلف حوالي **$3.65 في الشهر** (حوالي $0.005 في الساعة) حتى لو الـ VM نفسها مجانية. يعني الفاتورة مش هتبقى صفر — هتبقى حوالي **$3.65/شهر**. (الـ IPv6 مجاني، بس مش عملي للوصول العام. ولو عايز تتجنب الـ $3.65 خالص، ممكن تستخدم Cloudflare Tunnel المجاني بدل الـ IP العام — ملحوظة في آخر الدليل.)

### 2. رصيد الـ $300 لمدة 90 يوم (للحسابات الجديدة بس)

- أول مرة تعمل حساب Google Cloud بتاخد **$300 رصيد لمدة 90 يوم**.
- لما الرصيد يخلص أو الـ 90 يوم يعدّوا (أيهما أولاً)، الحساب **بيتوقف** وكل حاجة بتقف — ولو مرقّتش الحساب لحساب مدفوع (Upgrade) خلال 30 يوم، الموارد بتتمسح. لو رقّيت، الـ Always Free (الـ e2-micro) بيكمل عادي طول ما أنت داخل حدوده.
- لو كنت استخدمت رصيد الـ $300 قبل كده على نفس الحساب، مش هتاخده تاني — والـ Always Free لسه متاح.

### 3. مشكلة الـ 1 جيجا رام — بصراحة

الـ e2-micro رامها **1 جيجا بس**، والستاك ده تقيل عليها:

| الحاجة | استهلاك الرام التقريبي |
|---|---|
| نظام التشغيل + Docker | ~200 ميجا |
| الـ API (بيحمّل 500 تعريف وكيل في الذاكرة) | ~450 ميجا (محدودة في الملف) |
| الـ Worker (نفس الكود، عملية تانية) | ~256 ميجا (محدودة في الملف) |
| Redis | ~96 ميجا (محدودة في الملف) |
| **المجموع** | **~1 جيجا — يعني الجهاز كله** |

- **هتشتغل؟** أيوه، بس من غير أي هامش أمان. أول بناء للصورة (npm install + tsc + prisma generate) محتاج رام أكتر من 1 جيجا — عشان كده سكربت الإعداد بيعمل **swap file بحجم 2 جيجا**، والبناء هيبقى بطيء (عدة دقائق) بس هيكمل.
- **الخطر:** لو حصل ضغط مفاجئ (طلبات كتير في نفس الوقت، أو مهمة تقيلة في الـ Worker)، النظام ممكن يقتل كونتينر من قلة الرام (OOM). الـ restart policy هيرجّعه لوحده، بس ده مش وضع إنتاجي مريح.
- **التوصية:** لو عايز بداية مريحة، استخدم رصيد الـ $300 وشغّل **e2-medium (2 vCPU / 4 جيجا رام، حوالي $24/شهر)** لأول 90 يوم — نفس ملف الـ Compose، من غير أي تغيير. وبعد ما الرصيد يخلص، تقرر: تدفع ~$24/شهر، أو تنزل للـ e2-micro المجاني (الضيق)، أو تنقل نفس الإعداد لـ Oracle المجاني (2 معالج / 12 جيجا) — ملف الـ Compose والـ .env بيتنقلوا زي ما هم.

### 4. ليه مش Cloud Run؟

Cloud Run عنده Free Tier سخي (2 مليون طلب + 180,000 vCPU-seconds + 360,000 GiB-seconds في الشهر)، بس **مش مناسب للباك إند ده**:

- الـ **Worker** لازم يفضل شغال على طول (بيسمع الـ Queue) — وCloud Run بيطفي الخدمة لما مفيش طلبات (scale to zero). عشان تفضل شغالة لازم min-instances=1، وده بيكلف حوالي **$10/شهر** بعد الـ Free Tier.
- الـ **WebSocket (Socket.IO)** بيحتاج اتصال مستمر — ومع الـ scale to zero الاتصالات بتتقطع.
- **Redis** لسه محتاج مكان: Memorystore غالي (من ~$35/شهر)، وUpstash المجاني محدود (حوالي 10,000 أمر في اليوم — وBullMQ بيعمل أوامر كتير وممكن يخلّصهم).
- الـ API لوحده ممكن يعيش على Cloud Run، بس الـ Worker والـ WebSocket بيخلّوا الـ VM هي الاختيار الصح للستاك ده.

**الخلاصة:** الـ VM (e2-micro مجاني أو e2-medium على الرصيد) + Neon + Redis محلي على الـ VM.

---

## اللي اتجهز في المستودع

- `docker-compose.gcp.yml` — ملف Compose مستقل للـ VM: **Redis + API + Worker بس** (مفيش Postgres — قاعدة البيانات على Neon). فيه حدود رام مناسبة للـ e2-micro (API ‏448 ميجا، Worker ‏256 ميجا، Redis ‏96 ميجا)، و`SANDBOX_ENABLED=false` مفروضة فيه (الـ sandbox محتاج رام مش موجودة في الـ VM المجانية — شوف "حدود مهمة" تحت).
- `scripts/gcp/setup-vm.sh` — سكربت إعداد الـ VM لأول مرة: بيـنصّب Docker + Compose، وبيعمل swap file ‏2 جيجا، وبيجهّز `.env` ومجلد `storage`.
- `docker/Dockerfile.api` — نفس الـ Dockerfile اللي اتصلّح في تجهيز Railway (بناء بـ `npm install --include=dev` عشان TypeScript وPrisma CLI).

---

## الخطوة 1: إنشاء حساب ومشروع Google Cloud

1. افتح `console.cloud.google.com` وسجّل دخول بإيميلك (`mareimahamud@gmail.com`).
2. اعمل مشروع جديد: من القايمة فوق اختار **Select a project** ← **New Project** — سمّيه مثلاً `jarvis-ai-os`.
3. فعّل الـ **Billing**: من القايمة ← **Billing** ← **Link a billing account** (أو Create). هيطلب **كارت بنكي** للتحقق من الهوية — زي Oracle، ده تفويض مؤقت للتحقق بس، مش خصم.
4. لو حسابك جديد، رصيد الـ **$300 لمدة 90 يوم** هيتفعّل لوحده. تأكد إنه ظاهر في **Billing ← Credits**.
5. ملحوظة: لازم حساب الـ Billing يكون مفعّل عشان تقدر تعمل VM، حتى لو الـ VM نفسها مجانية.

---

## الخطوة 2: إنشاء الـ VM

من الكونسول: **Compute Engine ← VM instances ← Create instance**، واظبط الإعدادات دي:

| الإعداد | القيمة |
|---|---|
| **Name** | `jarvis-server` |
| **Region** | `us-east1` (South Carolina) — **الأقرب لمصر** من المناطق المجانية التلاتة |
| **Zone** | `us-east1-b` (أي Zone جوه نفس الـ Region) |
| **Machine type** | `e2-micro` (مجاني) — أو `e2-medium` لو هتستخدم رصيد الـ $300 |
| **Boot disk** | Operating system: **Ubuntu 24.04 LTS** — Boot disk type: **Standard persistent disk** — Size: **30 GB** |
| **Firewall** | علّم على **Allow HTTP traffic** و**Allow HTTPS traffic** (هنفتح بورت 3000 بقاعدة منفصلة في الخطوة 3) |

**مهم:**
- متعملش VM تانية e2-micro — الـ Free allowance ميزانية وقت (ساعات الشهر كلها لواحدة)؛ لو شغّلت اتنين، نص الشهر هيتحاسب.
- متختارش GPU، ومتختارش قرص SSD أو Balanced — دي مدفوعة.

أو نفس الإنشاء من سطر الأوامر (Cloud Shell في الكونسول):

```bash
gcloud compute instances create jarvis-server \
  --zone=us-east1-b \
  --machine-type=e2-micro \
  --image-family=ubuntu-2404-lts \
  --image-project=ubuntu-os-cloud \
  --boot-disk-size=30GB \
  --boot-disk-type=pd-standard \
  --tags=jarvis-api
```

(لو اخترت e2-medium، بدّل `--machine-type=e2-medium` بس.)

---

## الخطوة 3: فتح بورت 3000 في الـ Firewall

جدار الحماية بتاع Google منفصل عن الـ VM نفسها، فلازم قاعدة تسمح ببورت 3000:

من الكونسول: **VPC network ← Firewall ← Create firewall rule**:

| الإعداد | القيمة |
|---|---|
| **Name** | `jarvis-api-3000` |
| **Targets** | Specified target tags — `jarvis-api` |
| **Source IPv4 ranges** | `0.0.0.0/0` |
| **Protocols and ports** | TCP — `3000` |

أو من سطر الأوامر:

```bash
gcloud compute firewall-rules create jarvis-api-3000 \
  --allow=tcp:3000 \
  --target-tags=jarvis-api \
  --description="Allow JARVIS API on port 3000"
```

ملحوظة: جدار Ubuntu نفسه (ufw) بيكون مقفول افتراضيًا، فمش محتاج تفتح فيه حاجة — ولو فعّلته بعدين، افتح بورت 3000 فيه كمان.

---

## الخطوة 4: الدخول للـ VM وتشغيل سكربت الإعداد

1. من صفحة الـ VM instances، اضغط زر **SSH** جنب `jarvis-server` (هيفتح ترمينال في المتصفح). أو من Cloud Shell:
   ```bash
   gcloud compute ssh jarvis-server --zone=us-east1-b
   ```
2. نزّل الكود وشغّل سكربت الإعداد:
   ```bash
   git clone https://github.com/mareimahamud-bot/Jrveis-.git jarvis-ai-os
   cd jarvis-ai-os
   bash scripts/gcp/setup-vm.sh
   ```
   السكربت بيـنصّب Docker + Compose، وبيعمل swap file ‏2 جيجا (مطلوب للبناء على الـ e2-micro)، وبيعمل `.env` من `.env.example` ومجلد `storage`.
3. بعد ما يخلص، اعمل **log out و log in مرة واحدة** عشان تقدر تستخدم `docker` من غير `sudo` (السكربت ضافك لمجموعة `docker`).

---

## الخطوة 5: متغيرات البيئة (ملف `.env` على الـ VM)

عدّل ملف `.env` على الـ VM (مثلاً `nano .env`). **الملف ده على الـ VM بس — مبيترفعش على GitHub أبدًا.**

### متغيرات إجبارية (لازم تتظبط)

| المتغير | القيمة | منين تجيبها |
|---|---|---|
| `NODE_ENV` | `production` | ثابتة |
| `DATABASE_URL` | رابط Neon الكامل | من كونسول Neon: `console.neon.tech` ← المشروع ← الفرع `jarvis-ai-os` ← **Connect** ← انسخ رابط الاتصال لدور `jarvis_app` (الرابط بيبدأ بـ `postgresql://jarvis_app:...@ep-calm-salad-aq7razlt-pooler.c-8.us-east-1.aws.neon.tech/jarvis_ai_os?...`) — متبعتش الرابط ده لحد، هو فيه الباسورد |
| `REDIS_URL` | `redis://redis:6379` | ثابتة — Redis شغال ككونتينر على نفس الـ VM |
| `JWT_ACCESS_SECRET` | قيمة عشوائية 64 حرف hex | شغّل `openssl rand -hex 32` على الـ VM وحط الناتج |
| `JWT_REFRESH_SECRET` | قيمة عشوائية تانية 64 حرف hex | نفس الأمر مرة تانية (لازم تكون قيمة مختلفة عن اللي فوق) |
| `API_BASE_URL` | `http://<EXTERNAL_IP>:3000` | الـ IP الخارجي بتاع الـ VM (من صفحة الـ VM instances) — حطه بعد أول تشغيل، وبعدها اعمل restart للـ API |
| `CORS_ORIGINS` | نفس عنوان الـ API | نفس الـ IP اللي فوق |
| `BOOTSTRAP_ADMIN_EMAIL` | إيميل الأدمن | الإيميل اللي حطيته في ملف `.env` المحلي (متكتبهوش في أي مكان عام) |
| `BOOTSTRAP_ADMIN_PASSWORD` | باسورد الأدمن | الباسورد اللي حطيته في ملف `.env` المحلي (متكتبهوش في أي مكان عام) |
| `GEMINI_API_KEY` | مفتاح Gemini | مفتاح Google AI Studio بتاعك (نفس اللي شغال في SARUR، أو واحد جديد من `aistudio.google.com/apikey`) |
| `DEFAULT_LLM_PROVIDER` | `gemini` | ثابتة |
| `DEFAULT_LLM_MODEL` | `gemini-2.5-flash` | ثابتة |

### متغيرات متحطّهاش / متغيرات ثابتة

- **`SANDBOX_ENABLED`** — مفروضة `false` في ملف `docker-compose.gcp.yml` نفسه؛ متغيرهاش في `.env` على الـ e2-micro (الـ sandbox محتاج رام مش موجودة).
- **`PORT`** — الافتراضي 3000؛ سيبه زي ما هو إلا لو غيّرت البورت في الـ Firewall كمان.

### متغيرات اختيارية (سيبها فاضية لو مش محتاجها دلوقتي)

- `OPENAI_API_KEY`، `ANTHROPIC_API_KEY` — لو عايز تستخدم مزود LLM تاني غير Gemini.
- `ELEVENLABS_API_KEY`، `STABILITY_API_KEY`، `RUNWAY_API_KEY` — للصوت والصور والفيديو.
- `SERPAPI_API_KEY` — للبحث (اختياري؛ Semantic Scholar وPubMed شغالين من غير مفتاح).
- `OAUTH_TOKEN_ENCRYPTION_KEY` — لازم لو هتفعّل OAuth (ولّدها بـ `openssl rand -hex 32`)، ومعاها `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` إلخ.
- `STORAGE_DRIVER` — سيبه `local` للتجربة؛ بس خد بالك إن التخزين المحلي على الـ VM **بيتمسح لو الـ VM اتمسحت**. للإنتاج استخدم S3 (`STORAGE_DRIVER=s3` + `S3_ENDPOINT` و`S3_BUCKET` و`S3_ACCESS_KEY_ID` و`S3_SECRET_ACCESS_KEY`).
- `PYTHON_AI_URL` و`PYTHON_RESEARCH_URL` و`PYTHON_DATA_URL` و`PYTHON_MEDIA_URL` — سيبهم زي ما هم (خدمات Python مش منشورة على GCP دلوقتي، والباك إند بيتعامل مع غيابها بشكل سليم وبيرجع `not_configured`).

---

## الخطوة 6: البناء والتشغيل والتحقق

1. ابنِ وشغّل الستاك (من مجلد المشروع على الـ VM):
   ```bash
   docker compose -f docker-compose.gcp.yml up -d --build
   ```
   **أول بناء بياخد عدة دقائق على الـ e2-micro** (بيبني على الـ swap) — متقطعهوش. لو وقف، شوف قسم "استكشاف الأخطاء" تحت (بديل Cloud Build).
2. طبّق الـ Migrations على قاعدة Neon:
   ```bash
   docker compose -f docker-compose.gcp.yml exec api npx prisma migrate deploy
   ```
   راجع اللوجات وتأكد إن الـ Migration نجحت (هتنشئ الـ 18 جدول في قاعدة `jarvis_ai_os`).
3. اتأكد إن الـ API شغال من جوه الـ VM:
   ```bash
   curl http://localhost:3000/health
   curl http://localhost:3000/health/ready
   ```
   الأول لازم يرجّع `{"status":"ok", ...}`، والتاني `{"status":"ready", ...}` (لو الـ DB والـ Redis متصلين).
4. اتأكد إنه شغال من برّه (من جهازك):
   ```bash
   curl http://<EXTERNAL_IP>:3000/health
   ```
   لو مرجعش، راجع قاعدة الـ Firewall في الخطوة 3.
5. راجع لوجات الـ Worker وتأكد إنه شغال وبيسمع الـ Queue:
   ```bash
   docker compose -f docker-compose.gcp.yml logs -f worker
   ```
   هتلاقي `JARVIS worker running` في اللوجات.
6. جرّب تسجيل الدخول بإيميل الأدمن والباسورد اللي حطيتهم (من `POST /api/v1/auth/login`).

### لو البناء فشل من قلة الرام (بديل Cloud Build)

لو `up --build` وقف بخطأ Out of Memory، ابنِ الصورة على Cloud Build بدل الـ VM (أول 120 دقيقة بناء في اليوم مجانية):

```bash
# من Cloud Shell (فعّل Cloud Build API وArtifact Registry الأول من الكونسول)
gcloud artifacts repositories create jarvis --repository-format=docker --location=us-east1
gcloud builds submit --tag us-east1-docker.pkg.dev/<PROJECT_ID>/jarvis/jarvis-api .
```

وبعدها في ملف `docker-compose.gcp.yml` بدّل `build:` بـ `image: us-east1-docker.pkg.dev/<PROJECT_ID>/jarvis/jarvis-api` في خدمتي الـ API والـ Worker، وشغّل `up -d` من غير `--build`. (تخزين الصورة في Artifact Registry حوالي $0.10/جيجا/شهر بعد أول 0.5 جيجا مجانية — يعني سنتات.)

---

## الخطوة 7: تنبيه الميزانية (مهم — اعمله قبل ما تنسى)

1. من الكونسول: **Billing ← Budgets & alerts ← Create budget**.
2. حط مبلغ **$5**، وفعّل التنبيهات عند **50% و90% و100%**، وحط إيميلك لاستقبال التنبيهات.
3. **مهم تفهم:** التنبيه ده **إشعار بس** — Google مش بيوقف الصرف تلقائيًا لما توصل للحد. الحماية الحقيقية هي إنك تفضل داخل حدود الـ Always Free (VM واحدة e2-micro، قرص 30 جيجا standard، خروج 1 جيجا/شهر).

---

## حدود مهمة على GCP

- **الـ Sandbox مش هيشتغل على الـ e2-micro** — `SANDBOX_ENABLED=false` مفروضة في ملف الـ Compose. على e2-medium ممكن تفعّله، بس لازم تشيل السطر من الملف **وتضيف mount للـ Docker socket في خدمة الـ Worker** (`/var/run/docker.sock:/var/run/docker.sock`).
- **التخزين المحلي مؤقت** — أي ملفات بتترفع على `STORAGE_DRIVER=local` هتتمسح لو الـ VM اتمسحت. استخدم S3 للإنتاج.
- **خدمات Python مش منشورة** — الباك إند شغال من غيرها، بس المزايا اللي بتعتمد عليها هترجع `not_configured`. لو احتجتها بعدين، ممكن تضيفها كخدمات منفصلة (كل واحدة ليها Dockerfile في `services/python-*/Dockerfile`).
- **الـ WebSocket (Socket.IO) شغال** — الـ VM مباشرة من غير Proxy يقفله.
- **الخروج 1 جيجا/شهر مجاني** — متخدمش ملفات كبيرة من الـ API (استخدم S3)، والزيادة بحوالي $0.12/جيجا.
- **الـ VM في أمريكا** — زمن الاستجابة من مصر هيبقى أعلى من سيرفر في أوروبا؛ `us-east1` (ساوث كارولاينا) هي الأقرب من المناطق المجانية التلاتة.
- **لو الـ VM اتقفلت أو اتعملها restart**، الكونتينرات بترجع لوحدها (`restart: unless-stopped`).
- **الدومين العام** — الـ VM ليها IP خارجي مباشرة؛ لو عايز دومين مخصص، اربطه بالـ IP من إعدادات الـ DNS بتاعتك. (اختياري: Cloudflare Tunnel المجاني يعرّض الـ API من غير IP عام أصلاً — وده يلغي تكلفة الـ $3.65/شهر بتاعة الـ IPv4 — بس محتاج إعداد منفصل على Cloudflare.)

---

## استكشاف الأخطاء

| المشكلة | السبب المحتمل | الحل |
|---|---|---|
| البناء بيفشل (Out of Memory / killed) | الـ e2-micro رامها 1 جيجا والبناء محتاج أكتر | تأكد إن الـ swap شغال (`free -h` — لازم يظهر 2G swap)؛ لو لسه بيفشل، استخدم بديل Cloud Build في الخطوة 6 |
| الـ API مش بيشتغل / Crash loop | `DATABASE_URL` أو `REDIS_URL` مش متظبطين في `.env` | راجع `.env` على الـ VM؛ `DATABASE_URL` لازم يكون رابط Neon الكامل (من كونسول Neon)، و`REDIS_URL=redis://redis:6379` |
| `/health` شغال بس `/health/ready` بيرجع 503 | الـ DB أو الـ Redis مش متصلين | راجع اللوجات (`docker compose -f docker-compose.gcp.yml logs api`)، وتأكد إن Redis شغال (`docker compose -f docker-compose.gcp.yml ps`) |
| الـ Migration فشلت | الـ `DATABASE_URL` غلط أو فرع Neon لسه مش جاهز | تأكد من الرابط من كونسول Neon، وتأكد إن الفرع `jarvis-ai-os` والقاعدة `jarvis_ai_os` موجودين |
| البورت 3000 مش بيوصل من برّه | قاعدة الـ Firewall أو الـ tag | تأكد إن قاعدة `jarvis-api-3000` موجودة وإن الـ VM عليها الـ tag `jarvis-api`؛ وتأكد إن الـ API بيسمع على `0.0.0.0` (الافتراضي في `.env.example` هو `HOST=0.0.0.0`) |
| الـ Worker بيـ Crash loop | الـ DB لسه مش جاهز (الـ Migration لسه مخلصتش) | الـ Restart Policy هيرجّعه لوحده بعد ما الـ API يخلّص الـ Migration |
| القرص اتملى (30 جيجا) | صور Docker قديمة وملفات بناء | نظّف بـ `docker system prune -a` (بيمسح الصور اللي مش مستخدمة) وراجع استهلاك القرص بـ `df -h` |
| فاتورة أعلى من المتوقع | الـ IPv4 (~$3.65/شهر) أو خروج فوق 1 جيجا أو VM تانية | راجع **Billing ← Cost breakdown**؛ الـ $3.65 بتاعة الـ IP متوقعة، وأي حاجة فوقها تستاهل المراجعة |

---

## الخلاصة

- **الخدمات:** VM واحدة (e2-micro مجاني أو e2-medium على رصيد الـ $300) + Docker Compose (API + Worker + Redis) + Neon (Postgres — جاهزة ومعزولة).
- **التكلفة:** حوالي **$3.65/شهر** (الـ IPv4 بس) على الـ e2-micro؛ وحوالي **$24/شهر + $3.65** على الـ e2-medium (من رصيد الـ $300 لأول 90 يوم)؛ و$0 لو استخدمت Cloudflare Tunnel بدل الـ IP العام.
- **اللي لسه محتاج مفاتيح:** Gemini (أو LLM تاني)، ولو عايز الصوت/الصور/الفيديو والـ OAuth والـ S3 — كلها اختيارية للتشغيل الأساسي.
- **بعد الـ 90 يوم:** يا تدفع ثمن الـ VM الأكبر، يا تنزل للـ e2-micro المجاني، يا تنقل نفس الإعداد لـ Oracle المجاني — ملف الـ Compose والـ .env بيتنقلوا زي ما هم.

**المصادر:** [Google Cloud Free Program](https://cloud.google.com/free/docs/free-cloud-features) و[Compute Engine pricing](https://cloud.google.com/compute/pricing) و[Cloud Run pricing](https://cloud.google.com/run/pricing).
