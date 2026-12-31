<a id="top"></a>

# paperless-pdf

A fully client-side, privacy-first PDF toolkit.

[![CI](https://github.com/IACBI/paperless-pdf/actions/workflows/ci.yml/badge.svg)](https://github.com/IACBI/paperless-pdf/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE) [![Live demo](https://img.shields.io/badge/live%20demo-iacbi.github.io-0f766e.svg)](https://iacbi.github.io/paperless-pdf/)

**Read this in:** [English](#english) · [Türkçe](#turkce)

---

<a id="english"></a>

## English

### Overview

paperless-pdf merges, splits, compresses, converts, rotates and OCRs PDFs in your browser.
Every operation runs on your device with JavaScript and WebAssembly. There is no server to
upload to, and the app includes no analytics.

Try the live version at **[iacbi.github.io/paperless-pdf](https://iacbi.github.io/paperless-pdf/)**.

#### Privacy

No file ever leaves your device. PDFs, page images and extracted text are processed in
memory, and the result comes back to you as a local download. In practice:

- Nothing sends your files, page images or text over the network.
- There are no analytics, telemetry or third-party SDKs.
- The PDF engines (pdf-lib, pdf.js) and the OCR engine (tesseract.js) run in the browser.
  Everything they need, including the OCR language data and the fonts pdf.js falls back on, is
  served from the app's own origin.
- The production build carries a strict Content Security Policy: `connect-src 'self'`,
  `script-src 'self' 'wasm-unsafe-eval'` and `object-src 'none'`. It covers the workers that
  read your PDFs as well as the page.
- Size limits protect your device from huge or hostile files. A PDF may have up to 200 MB and
  1,000 pages, a merge up to 500 MB and 2,000 pages in total, and an image up to 50 MB and 40
  million pixels. Anything larger gets a clear message instead of a frozen tab.

Built with React, Vite, TypeScript, Tailwind CSS, pdf-lib, pdf.js, tesseract.js and dnd-kit.

[⬆ Back to top](#top)

---

### Features

| Tool              | What it does                                                                                                               |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Merge**         | Combine several PDFs. Drag pages to reorder them, or delete the ones you do not need.                                      |
| **Split**         | Pull out pages such as `1-3, 5, 8-` into one PDF, or save each range as its own file in a ZIP.                             |
| **Rotate**        | Turn one page or all of them in 90° steps, and see the result before you save.                                             |
| **Compress**      | Shrink a file by re-rendering its pages as images. You set the resolution and quality. The text can no longer be selected. |
| **OCR**           | Make a scan searchable. Each page becomes an image with an invisible text layer on top.                                    |
| **Images to PDF** | Turn JPG and PNG images into one PDF, sized to each image or to A4 or Letter. Photos taken sideways come out upright.      |
| **PDF to PNG**    | Export pages as PNG at 1×, 2× or 3× resolution, as a single file or a ZIP.                                                 |

There are four themes: Daylight and Sage are light, Lamplight and Midnight are dark. By default
the app follows your system setting and uses Daylight or Midnight. Everything, including
reordering pages, also works from the keyboard.

paperless-pdf is a Progressive Web App. On your first visit a service worker saves about
11 MB: the app, the OCR engine and its language data. After that every tool works offline. You
can also install it from the browser's install prompt.

[⬆ Back to top](#top)

---

### Requirements

- Node.js 22.22.2 or newer in the 22 line, 24.15 or newer in the 24 line, or 26 and later. CI
  runs on Node 24.
- To use the app: Chrome or Edge 125, Firefox 153 (the current ESR), Safari 18, or anything
  newer. These are the oldest versions pdf.js supports.

[⬆ Back to top](#top)

---

### Installation

```bash
git clone https://github.com/IACBI/paperless-pdf.git
cd paperless-pdf
npm install      # also prepares the engine assets (postinstall)
npm run dev      # http://localhost:5173
```

A postinstall script copies the OCR engine and the pdf.js fonts and image decoders from
`node_modules` into `public/`, then downloads the English language data and checks it against a
pinned SHA-256 digest. If the download fails on your machine, the install still finishes with
a warning, and OCR stays unavailable until you run `npm run vendor`. In CI the same failure
fails the job.

These files live in `public/pdfjs/`, `public/tesseract/` and `public/tessdata/`, all ignored
by git.

[⬆ Back to top](#top)

---

### Usage

| Command            | What it does                                           |
| ------------------ | ------------------------------------------------------ |
| `npm run dev`      | Start the Vite dev server                              |
| `npm run build`    | Type-check and build to `dist/`                        |
| `npm run preview`  | Serve the production build locally                     |
| `npm test`         | Run unit tests (Vitest)                                |
| `npm run test:e2e` | Build, serve and run the end-to-end tests (Playwright) |
| `npm run lint`     | Lint with ESLint                                       |
| `npm run format`   | Format the repository with Prettier                    |
| `npm run vendor`   | Prepare the engine assets in `public/` again           |

#### Deploying to GitHub Pages

The app uses a relative base (`base: './'`) and `HashRouter`, so it works under a project
subpath such as `https://iacbi.github.io/paperless-pdf/` without extra configuration.

1. Push the repository to GitHub with `main` as the default branch.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. Push to `main`. Once [CI](./.github/workflows/ci.yml) has passed, the
   [deploy workflow](./.github/workflows/deploy.yml) builds the same commit and publishes
   `dist/`.

To host elsewhere, run `npm run build` and serve the `dist/` folder from any static host.

[⬆ Back to top](#top)

---

### Configuration

Only English OCR is included by default. To add a language:

1. Add its Tesseract code to `LANGS` in
   [`scripts/vendor-assets.mjs`](./scripts/vendor-assets.mjs), and pin the SHA-256
   digest of its `.traineddata.gz` in `TESSDATA_SHA256`. The script refuses to download a
   language that has no pinned digest. Verify the digest against the upstream tessdata_fast
   release before you pin it.
2. Run `npm run vendor`.
3. Add the language to `OCR_LANGUAGES` in [`src/lib/ocrLanguages.ts`](./src/lib/ocrLanguages.ts)
   so the UI offers it.

The language model is downloaded once, to your machine. Your documents are never uploaded.

[⬆ Back to top](#top)

---

### Contributing

Issues and pull requests are welcome. Before you open a pull request, run `npm run lint` and
`npm test`. If you change PDF processing or the UI, also run `npm run test:e2e`. The first
end-to-end run needs `npx playwright install chromium`.

Keep the privacy invariant intact: no feature may send user data off the device. A change to
the Content Security Policy in `index.html` deserves the same scrutiny. The dev server removes
that policy so React Refresh can run; the production build keeps it.

Project layout:

- `src/lib/`: framework-free PDF logic, with unit tests next to it
- `src/tools/`: the tool registry and one folder per tool
- `src/components/`: shared UI components
- `src/pages/`: the home and not-found pages
- `src/index.css`: design tokens and the four themes
- `tests/e2e/`: Playwright tests

To report a security issue, follow [SECURITY.md](./SECURITY.md). Do not open a public issue.

[⬆ Back to top](#top)

---

### License

[MIT](./LICENSE) © 𝓐.𝓒.𝓑

The interface is set in [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk),
licensed under the SIL Open Font License 1.1.

[⬆ Back to top](#top)

---

<a id="turkce"></a>

## Türkçe

### Genel Bakış

paperless-pdf, PDF'leri tarayıcınızda birleştirmenize, bölmenize, sıkıştırmanıza,
dönüştürmenize, döndürmenize ve OCR ile aranabilir hale getirmenize yarar. Her işlem
cihazınızda, JavaScript ve WebAssembly ile çalışır. Dosyalarınızı yükleyeceğiniz bir sunucu
yoktur ve uygulamada analitik bulunmaz.

Canlı sürümü **[iacbi.github.io/paperless-pdf](https://iacbi.github.io/paperless-pdf/)**
adresinden deneyebilirsiniz.

#### Gizlilik

Hiçbir dosya cihazınızdan dışarı çıkmaz. PDF'leriniz, sayfa görüntüleriniz ve çıkarılan metin
bellekte işlenir; sonuç yerel bir indirme olarak size geri gelir. Pratikte bu şu anlama gelir:

- Dosyalarınızı, sayfa görüntülerinizi veya metninizi taşıyan hiçbir ağ isteği yapılmaz.
- Analitik, telemetri veya üçüncü taraf SDK'sı yoktur.
- PDF motorları (pdf-lib, pdf.js) ve OCR motoru (tesseract.js) tarayıcıda çalışır. OCR dil
  verisi ve pdf.js'in yedek yazı tipleri dahil, ihtiyaç duydukları her şey uygulamanın kendi
  adresinden gelir.
- Üretim derlemesinde sıkı bir İçerik Güvenlik Politikası (CSP) vardır: `connect-src 'self'`,
  `script-src 'self' 'wasm-unsafe-eval'` ve `object-src 'none'`. Politika yalnızca sayfayı değil,
  PDF'lerinizi okuyan worker'ları da kapsar.
- Boyut sınırları cihazınızı çok büyük veya kötü niyetli dosyalardan korur. Bir PDF en fazla
  200 MB ve 1.000 sayfa, bir birleştirme toplam 500 MB ve 2.000 sayfa, bir görsel 50 MB ve 40
  milyon piksel olabilir. Daha büyüğünde sekme donmaz, araç size sorunu söyler.

Proje React, Vite, TypeScript, Tailwind CSS, pdf-lib, pdf.js, tesseract.js ve dnd-kit ile
geliştirildi.

[⬆ Başa Dön](#top)

---

### Özellikler

| Araç              | Ne yapar                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Merge**         | Birden çok PDF'i birleştirir. Sayfaları sürükleyerek sıralayabilir, istemediklerinizi silebilirsiniz.                                 |
| **Split**         | `1-3, 5, 8-` gibi seçtiğiniz sayfaları tek bir PDF'e çıkarır ya da her aralığı ayrı dosya olarak ZIP içinde verir.                    |
| **Rotate**        | Tek bir sayfayı ya da hepsini 90°'lik adımlarla döndürür. Sonucu kaydetmeden önce görürsünüz.                                         |
| **Compress**      | Sayfaları görüntü olarak yeniden oluşturup dosyayı küçültür. Çözünürlüğü ve kaliteyi siz ayarlarsınız. Metin artık seçilemez.         |
| **OCR**           | Taranmış belgeyi aranabilir yapar. Her sayfa, üzerinde görünmez bir metin katmanı olan bir görüntüye dönüşür.                         |
| **Images to PDF** | JPG ve PNG görsellerini tek PDF'te toplar. Sayfa boyutu görsele göre, A4 veya Letter olabilir. Yan çekilmiş fotoğraflar düzgün çıkar. |
| **PDF to PNG**    | Sayfaları 1×, 2× veya 3× çözünürlükte PNG yapar; tek dosya ya da ZIP olarak indirirsiniz.                                             |

Dört tema var: Daylight ve Sage açık, Lamplight ve Midnight koyu. Uygulama başlangıçta sistem
ayarınıza uyar ve Daylight ya da Midnight ile açılır. Sayfa sıralama dahil her şey klavyeyle de
yapılabilir. Arayüz İngilizcedir.

paperless-pdf bir Progressive Web App'tir (PWA). İlk ziyarette bir service worker uygulamayı, OCR
motorunu ve dil verisini, toplam 11 MB kadar, cihazınıza kaydeder. Sonrasında bütün araçlar
çevrimdışı çalışır. Tarayıcınızın yükleme seçeneğiyle ana ekranınıza veya masaüstünüze
ekleyebilirsiniz.

[⬆ Başa Dön](#top)

---

### Gereksinimler

- Node.js: 22 serisinde 22.22.2 ve üzeri, 24 serisinde 24.15 ve üzeri ya da 26 ve sonrası. CI
  Node 24 ile çalışır.
- Uygulamayı kullanmak için Chrome veya Edge 125, Firefox 153 (güncel ESR), Safari 18 ya da daha
  yenisi. pdf.js'in desteklediği en eski sürümler bunlardır.

[⬆ Başa Dön](#top)

---

### Kurulum

```bash
git clone https://github.com/IACBI/paperless-pdf.git
cd paperless-pdf
npm install      # motor dosyalarını da hazırlar (postinstall)
npm run dev      # http://localhost:5173
```

Bir postinstall betiği OCR motorunu, pdf.js yazı tiplerini ve görüntü çözücülerini
`node_modules` içinden `public/` klasörüne kopyalar, ardından İngilizce dil verisini indirip
sabitlenmiş SHA-256 özetiyle karşılaştırır. Kendi makinenizde indirme başarısız olursa kurulum
bir uyarıyla tamamlanır; OCR, `npm run vendor` komutunu çalıştırana kadar kullanılamaz. CI'da
aynı hata işi durdurur.

Bu dosyalar `public/pdfjs/`, `public/tesseract/` ve `public/tessdata/` klasörlerinde durur ve
git'e eklenmez.

[⬆ Başa Dön](#top)

---

### Kullanım

| Komut              | Ne yapar                                                    |
| ------------------ | ----------------------------------------------------------- |
| `npm run dev`      | Vite geliştirme sunucusunu başlatır                         |
| `npm run build`    | Tip kontrolü yapar ve `dist/` klasörüne derler              |
| `npm run preview`  | Üretim derlemesini yerelde sunar                            |
| `npm test`         | Birim testlerini çalıştırır (Vitest)                        |
| `npm run test:e2e` | Derler, sunar ve uçtan uca testleri çalıştırır (Playwright) |
| `npm run lint`     | ESLint ile denetler                                         |
| `npm run format`   | Depoyu Prettier ile biçimlendirir                           |
| `npm run vendor`   | `public/` içindeki motor dosyalarını yeniden hazırlar       |

#### GitHub Pages'e dağıtım

Uygulama göreli bir taban (`base: './'`) ve `HashRouter` kullanır. Bu sayede
`https://iacbi.github.io/paperless-pdf/` gibi bir alt yolda ek bir ayar gerekmeden çalışır.

1. Depoyu varsayılan dalı `main` olacak şekilde GitHub'a gönderin.
2. **Settings → Pages** bölümünde **Source** olarak **GitHub Actions** seçin.
3. `main` dalına push yapın. [CI](./.github/workflows/ci.yml) geçtikten sonra
   [dağıtım iş akışı](./.github/workflows/deploy.yml) aynı commit'i derler ve `dist/` klasörünü
   yayınlar.

Başka bir barındırma servisi kullanacaksanız `npm run build` ile üretilen `dist/` klasörünü
herhangi bir statik sunucuda yayınlamanız yeterlidir.

[⬆ Başa Dön](#top)

---

### Yapılandırma

Varsayılan olarak yalnızca İngilizce OCR dili bulunur. Yeni bir dil eklemek için:

1. Tesseract dil kodunu [`scripts/vendor-assets.mjs`](./scripts/vendor-assets.mjs)
   içindeki `LANGS` listesine, `.traineddata.gz` dosyasının SHA-256 özetini ise
   `TESSDATA_SHA256` tablosuna ekleyin. Betik, özeti sabitlenmemiş bir dili indirmez. Özeti
   sabitlemeden önce upstream tessdata_fast sürümüyle karşılaştırın.
2. `npm run vendor` komutunu çalıştırın.
3. Dilin arayüzde görünmesi için [`src/lib/ocrLanguages.ts`](./src/lib/ocrLanguages.ts) içindeki
   `OCR_LANGUAGES` listesine ekleyin.

Dil modeli yalnızca bir kez, derleme yaptığınız makineye indirilir. Belgeleriniz hiçbir zaman
yüklenmez.

[⬆ Başa Dön](#top)

---

### Katkı

Hata bildirimleri ve pull request'ler memnuniyetle karşılanır. Pull request açmadan önce
`npm run lint` ve `npm test` komutlarını çalıştırın. PDF işleme veya arayüzde değişiklik
yaptıysanız `npm run test:e2e` komutunu da çalıştırın. İlk uçtan uca test çalıştırmasından önce
`npx playwright install chromium` gerekir.

Gizlilik ilkesini koruyun: hiçbir özellik kullanıcı verisini cihazın dışına göndermemelidir.
`index.html` içindeki CSP değişiklikleri de aynı titizlikle incelenmelidir. Geliştirme sunucusu,
React Refresh çalışabilsin diye bu politikayı kaldırır; üretim derlemesi ise politikayı korur.

Proje yapısı:

- `src/lib/`: çerçeveden bağımsız PDF mantığı; birim testleri yanında yer alır
- `src/tools/`: araç kayıt defteri ve her araç için bir klasör
- `src/components/`: ortak arayüz bileşenleri
- `src/pages/`: ana sayfa ve "bulunamadı" sayfası
- `src/index.css`: tasarım değişkenleri ve dört tema
- `tests/e2e/`: Playwright testleri

Bir güvenlik açığı bildirmek istiyorsanız [SECURITY.md](./SECURITY.md) dosyasındaki yönergeleri
izleyin. Herkese açık bir issue açmayın.

[⬆ Başa Dön](#top)

---

### Lisans

[MIT](./LICENSE) © 𝓐.𝓒.𝓑

Arayüzde SIL Open Font License 1.1 ile dağıtılan
[Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk) yazı tipi kullanılır.

[⬆ Başa Dön](#top)
