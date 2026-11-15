# Age of Conquerors

Tarayıcıda çalışan, tamamen istemci taraflı bir büyük strateji oyunu. Age of History 2'nin sade ülke yönetimi ile Age of History 3'ün daha derin ekonomi, diplomasi ve savaş sistemlerini birleştirmeyi hedefler. Sunucu, hesap ya da ücretli API gerektirmez; oyun durumu tarayıcıdaki IndexedDB'de saklanır.

## 26.3 yenilikleri

- **General akademisi** (ülke başına en fazla 5): 1–5 yıldızlı general yetiştirir; akademi seviyesi yükseldikçe yüksek yıldız olasılığı artar. General sınırı 15; "Otomatik ata" boştaki generalleri komutansız ordulara dağıtır.
- **Özel askerî kamp:** bölgede tek seferde basılabilecek asker 1. seviyede 30 B, 2. seviyede 50 B, 3. seviyede 100 B olur. Pahalı, uzun sürer; aynı bölgede askerî tesis ve kalabalık nüfus ister.
- **Tur sonu toprak değişimi** (AoH2 gibi): kaybedilen ve ele geçirilen bölgeler sırayla gösterilir, kamera gider ve bölge yanıp söner; Boşluk ile sıradakine geçilir, Esc ile atlanır. Ayarlardan kapatılabilir.
- **Ülke yönetimi:** verginin altında Araştırma, Mülteciler ve Yatırımlar ayarları.

## 26.2 yenilikleri

- **Entrika ve diplomasi:** casusluk (istihbarat, sabotaj, ayaklanma) ve İstihbarat Başkanı, savaş gerekçeleri, ambargo ve yaptırım çağrısı, müttefik paylı barış konferansı, nötr başlangıç (ilişkiler 0, ittifak yok), Birleşmiş Milletler (yaptırım, kınama, barış gücü; veto ve oy satın alma), büyük güç sıralaması.
- **Ekonomi:** devlet tahvili ve ülkeler arası kredi, borsa, para basma ve enflasyon, dünya pazarı (gıda, demir, kömür, kereste, petrol) ve petrol politikası, mega projeler.
- **Devlet ve toplum:** 19 ideoloji, seçimler, generaller, kültür ve din, birlik kurma (Turan, Avrupa Federasyonu…), başkent taşıma, bölge/ülke adı, bayrak ve renk değiştirme, otomatik yönetim.
- **Olaylar:** salgın, deprem, sel, kuraklık, kasırga, orman yangını, iklim zirvesi.
- **Çevrimiçi:** konuk olayları, sohbet, tur süresi sınırı, oda linki (isteğe bağlı sinyalleşme: ntfy.sh; `NEXT_PUBLIC_SIGNAL_URL` ile değiştirilebilir), kopunca yeniden bağlanma.
- **Arayüz:** tarihçe ekranı ve görsel dışa aktarma, zaman atlamalı tekrar (WebM), mini harita ve arama, tur özeti, geri al (Ctrl+Z), hızlı kayıt yuvaları ve F9, renk körlüğü paleti, büyük yazı, klavye ile oynama, mobil alt çubuk ve çift dokunma, F3 performans ekranı, vals müziği, davul ve fanfar, Almanca/Rusça/İspanyolca temel arayüz.
- **Harita ve hız:** Muğla ayrı il (26.1 kayıtları otomatik taşınır), tur hesabında yaklaşık %45 hızlanma, uzak görünümde ara bellekli çizim.

## 26.1 yenilikleri

Sürüm numarası yıl.güncelleme biçimindedir. 26.1: tek birlik türü, nükleer silahlar, iç savaş ve asi devletler, gönderilecek asker sayısı, öğretici, Age of History 2 tarzı barış müzakeresi, limanlar ve deniz taşıma, bakanlar ve 2020 liderleri, mobil destek, WebRTC ile sunucusuz çevrimiçi mod (oda sahibi sunucudur, tur herkes hazır olunca ilerler), seçimli olaylar, asimilasyon, protesto ve askerî darbe, siyah-altın tema ve 1900'ler yazı tipleri.

## Hızlı başlangıç

```bash
npm install        # bağımlılıklar + bayrak dosyalarının public/flags'e kopyalanması
npm run dev        # http://localhost:3000
```

Üretim derlemesi:

```bash
npm run build
npm start
```

Denetimler:

```bash
npm run typecheck  # TypeScript (strict)
npm run lint       # ESLint
npm test           # Vitest birim/entegrasyon testleri
```

Gereksinim: Node.js 20.9+ (Next.js 16).

### Statik yayın (GitHub Pages)

```bash
STATIC_EXPORT=1 NEXT_PUBLIC_BASE_PATH=/age-of-conquerors npm run build   # çıktı: out/
```

`.github/workflows/pages.yml` her push'ta tür denetimi ve testleri çalıştırır, statik siteyi derler ve GitHub Pages'e yükler (depo ayarlarında *Settings → Pages → Source: GitHub Actions* seçili olmalıdır).

## Oyunun içeriği

- **Tasarım ilkesi:** Age of History 2 kadar sade, Age of History 3 kadar güzel. Dört sekme (Ülke · Ordu ve Savaş · Diplomasi · Araştırma); her panelde önce temel bilgiler ve tek tıklık eylemler (inşa et, piyade topla, ittifak öner…), ayrıntılar katlanır bölümlerde. Araştırma varsayılan olarak otomatiktir.
- **Harita:** Natural Earth verisinden üretilmiş 2.863 bölge, 4.167 deniz düğümü, boğaz/kanal denetimi, nehirler, göller ve başkentler. Yakınlaştırılabilir Canvas haritası; araziye göre kabartma tonları, kıyılarda sığ su parıltısı, gölgeli sınırlar ve kâğıt dokusu. Siyasi, diplomatik ve ekonomik katmanlar (istikrar, askerî kontrol, ikmal ve arazi "Diğer" listesinde). İşgal edilmiş bölgeler çizgili gösterilir; ordular, rotalar, muharebeler ve kuşatmalar haritada görünür.
- **Senaryo:** *Modern Dünya — 1 Ocak 2020* tam ve oynanabilir: 199 ülke, NATO ve KGAÖ, AB tek pazarı, gümrük birlikleri ve serbest ticaret anlaşmaları, savunma paktları, çekirdek bölge ve toprak talepleri, yaklaşık ordu büyüklükleri, senaryoya özgü olaylar. 26.1 sürümünde yalnızca 2020 senaryosu vardır (bkz. *Yeni senaryo eklemek*).
- **Tur sistemi (Age of History 2 gibi):** Oyun tur tabanlıdır. **Boşluk** tuşu ya da **Turu Bitir** düğmesi tam bir tur ilerletir ve durur (varsayılan tur uzunluğu 1 hafta; oyun menüsünden gün/ay yapılabilir). Her tur sabit sırayla işlenir: hareket → muharebe → ele geçirme → ekonomi → nüfus/ikmal → diplomatik süreler → inşaat/asker toplama/araştırma → yapay zekâ → olaylar/istikrar/isyanlar → zafer kontrolü → tarih. Simülasyon tohumlu RNG ile deterministiktir.
- **Toprak ele geçirme (Age of History 2 gibi):** Ordular her turda karada bir bölge, denizde üç deniz düğümü ilerler. Düşman ordusu olan bölgeye girildiğinde muharebe aynı turda sonuçlanır; savunmasız düşman bölgesine giren ordu orayı anında ele geçirir ve bölge fatihin renginde görünür (eski sahibi ince çizgilerle). Barışta herkes ele geçirdiğini korur; bütün toprakları ele geçirilen ve ordusu kalmayan ülke haritadan silinir.
- **Mobil:** Dokunmatik kontroller (dokun = seç, ordu seçiliyken bir bölgeye dokun = oraya git, iki parmakla yakınlaştır), alt panel olarak açılan bilgi ekranı ve dar ekranlara uyan üst çubuk.
- **Ekonomi:** Hazine, vergi/ticaret/üretim/ihracat gelirleri ile ordu, donanma, tahkimat, politika, ithalat ve faiz giderlerinin ayrıntılı dökümü; borçlanma ve iflas. Sekiz bina türü (tarım, sanayi, ticaret merkezi, liman, yollar, üniversite, askerî tesis, tahkimat): maliyet, süre, seviye, teknoloji ve arazi kısıtlarıyla. Yiyecek, demir, kömür, kereste stokları; açıkların otomatik ithalatı, fazlaların ihracatı.
- **Ordu ve donanma:** Dönemine göre açılan birlik türleri (piyade, hafif birlik, süvari, topçu, kuşatma, zırhlı, hava, donanma); para + insan gücü + süre ile asker toplama; moral, tecrübe, ikmal ve bakım. Dijkstra rota bulma (kara, boğaz geçişi, liman–deniz, deniz–deniz); deniz aşırı nakliye donanma kapasitesiyle sınırlıdır. Ordu birleştirme, bölme, terhis, rota önizleme.
- **Muharebe:** Sayı, birlik türü, cephe genişliği, arazi, tahkimat, moral, tecrübe, ikmal, teknoloji ve komutan/politika değiştiricileriyle günlük turlarda işleyen muharebe; ayrıntılı muharebe raporu ve kazanma olasılığı tahmini. Kuşatmada bekleme ya da (kayıp vererek) hücum seçeneği.
- **Diplomasi:** İlişki geliştirme/kötüleştirme, saldırmazlık paktı, askerî ittifak, savunma anlaşması, ticaret anlaşması, geçiş izni, normalleşme, bağlı devlet, tanıma, toprak talebi, bölge devri/isteği, müttefiki savaşa çağırma, savaş ilanı ve barış görüşmesi (bölge, tazminat, ulus serbest bırakma, bağlı devlet, ilhak; karşı teklif). Kararlar ilişkiler, güç dengesi, tehdit, savaş skoru ve itibar üzerinden verilir; kabul/ret gerekçeleri gösterilir.
- **İç yönetim:** Vergi, askerî bütçe, altyapı, eğitim, iç güvenlik, kamu harcamaları ve kalkınma politikaları; istikrar, bölgesel huzursuzluk, isyanlar ve bağımsızlık hareketleri.
- **Araştırma:** 9 dal, 96 teknoloji (ekonomi, tarım ve üretim, altyapı, kara ordusu, denizcilik, topçu ve hava, lojistik, yönetim, diplomasi); teknolojiler bina seviyelerini, birlik türlerini ve değiştiricileri açar.
- **Yapay zekâ:** Her ülke ekonomi, asker toplama, ordu hareketi, diplomasi ve barış kararları verir. Zorluk seviyesi yalnızca bonus değil karar kalitesini de değiştirir (arama derinliği, hata payı, arazi farkındalığı, hücum kararları, düşünme sıklığı).
- **Olaylar:** Veri odaklı olay sistemi (koşul + seçenek + etki); genel olaylar ve senaryoya özgü olaylar.
- **Zafer:** Serbest oyun, hâkimiyet, bölge sayısı, ekonomik üstünlük ve ittifak hedefleri. Oyuncu ülkesi yok olursa yenilgi; başka bir ülkeyle devam edilebilir. Başkent kaybında başkent taşınır.
- **Kayıt:** Otomatik (3 döngüsel yuva), hızlı, adlandırılmış ve oturum kayıtları; dosyaya aktarma/dosyadan yükleme; sürümlü kayıt biçimi ve taşıma (migration); bozuk/uyumsuz kayıt uyarıları. Sayfa yenilendiğinde oyun kaldığı yerden devam eder.
- **Ayarlar ve dil:** Türkçe (varsayılan) ve İngilizce; ses/müzik, animasyon, harita kalitesi, varsayılan zorluk/hız/zaman adımı, otomatik kayıt sıklığı, bildirim tercihleri, varsayılan harita katmanı, değiştirilebilir klavye kısayolları.

### Kontroller

| Eylem | Varsayılan |
| --- | --- |
| Turu bitir (tek tur) | Boşluk |
| Ülke / Ordu ve Savaş / Diplomasi / Araştırma | C (veya E, P) / A (veya W) / D / R |
| Harita katmanını değiştir | M |
| Başkente git | H |
| Hızlı kayıt | F5 |
| Seçimi kaldır | Esc |
| Ordu seç | Sol tık (Shift ile çoklu seçim) |
| Hareket emri | Ordu seçiliyken hedef bölgeye tıkla/dokun (sağ tık da olur) |

Kısayollar *Oyun Ayarları* ekranından değiştirilebilir.

## Mimari

```
src/
  app/               Next.js App Router sayfaları (menü, yeni oyun, oyun, kayıtlar, ayarlar…)
  components/
    map/             Canvas harita çizicisi, geometri, harita katmanları
    game/            Oyun ekranı: üst çubuk, sol sekmeler, sağ bağlam paneli, diyaloglar
  game/              React'ten bağımsız oyun motoru (saf TypeScript)
    engine.ts        Oyun kurulumu ve tur sırası
    commands.ts      Doğrulanan oyuncu komutları
    economy.ts movement.ts combat.ts siege.ts war.ts diplomacy.ts
    construction.ts stability.ts population.ts events.ts victory.ts save.ts
    ai/              Yapay zekâ (ekonomi, askerî, diplomasi)
    defs/            Bina, birlik, teknoloji, politika ve arazi tanımları
    data/            Olay verileri
    scenarios/       Senaryo kayıtları ve modern senaryo verisi
  worker/            Simülasyonu çalıştıran Web Worker ve mesaj protokolü
  store/             Zustand depoları (oyun köprüsü, arayüz, ayarlar)
  lib/               IndexedDB kayıtları, biçimlendirme, ses
  i18n/              Merkezî çeviri sistemi (tr, en)
scripts/
  build-map.mjs      Natural Earth → oyun haritası veri hattı
  copy-flags.mjs     flag-icons bayraklarını public/flags'e kopyalar
tests/               Vitest testleri
```

- **Simülasyon iş parçacığı:** Oyun durumu Web Worker'da tutulur ve ilerletilir; arayüz yalnızca komut gönderir ve her turdan sonra durum anlık görüntüsünü alır. Rota önizleme ve muharebe tahmini gibi salt okunur sorgular ana iş parçacığında son anlık görüntü üzerinde hesaplanır. Böylece arayüz, yoğun simülasyon sırasında da akıcı kalır.
- **Deterministik durum:** `GameState` JSON'a çevrilebilir tek bir nesnedir; RNG durumu (mulberry32) kayıtla birlikte saklanır. Aynı tohum ve aynı komutlar aynı sonucu üretir.
- **Performans:** Harita iki tuvalden oluşur: taban katmanı (renkler, sınırlar, nehirler, adlar) yalnızca renkler, sahiplik ya da görünüm değişince çizilir; kaydırma/yakınlaştırma sırasında GPU ile taşınır ve hareket durunca tam kalitede yenilenir. Fare vurgusu, ordular ve rotalar hafif üst katmandadır. Uzak bakışta sadeleştirilmiş geometri (ayrıntı seviyeleri) kullanılır. Simülasyon arayüze saniyede en çok ~4 durum gönderir; kayıtları simülasyon iş parçacığı yazar. Ölçülen (Chromium): duraklatılmışken ve hız 3'te 60 FPS, en yüksek hızda ~57 FPS. İsabet testi ızgara üzerinden yapılır. Rota bulma tipli dizilerle Dijkstra kullanır; yapay zekâ her gün değil zorluğa göre aralıklarla düşünür. Modern senaryoda bir gün ortalama ~20 ms sürer.

## Harita verisi ve yeniden üretme

`public/data/world.json` (bölgeler, komşuluklar, deniz grafiği, nüfus/GSYH tahmini) ve `public/data/world-geo.json` (çizim geometrisi) depoda hazır gelir. Yeniden üretmek için:

```bash
npm run build:map                       # Natural Earth dosyalarını .cache/naturalearth altına indirir
npm run build:map -- --data-dir <klasör> # önceden indirilmiş GeoJSON dosyalarını kullanır
```

Hat, Natural Earth 1:10m yönetim birimi (admin-1) sınırlarını Miller projeksiyonuna dönüştürür, topoloji korunarak sadeleştirir, nüfus yoğunluğuna göre birleştirir/böler, T-kavşakları onarır, kıyı/deniz komşuluklarını ve boğaz geçişlerini üretir.

## Yeni senaryo eklemek

Senaryolar `src/game/scenarios/` altında `ScenarioInfo` biçimindedir: başlangıç tarihi, bölge sahipliği (ülke kodu → sahip), hükûmet türleri, ordular, ittifaklar, antlaşmalar, ilişkiler, çekirdek/talep bölgeleri, senaryo olayları ve zafer koşulları. Modern senaryo (`modern.ts`) örnek uygulamadır. Bir senaryonun `available: false` alanı, verisi kaynaklarıyla doğrulanana kadar menüde başlatılamaz olarak kalmasını sağlar.

## Veri kaynakları ve lisanslar

| Kaynak | Kullanım | Lisans |
| --- | --- | --- |
| [Natural Earth](https://www.naturalearthdata.com/) v5.1.2 | Sınırlar, yerleşimler, nehirler, göller, nüfus ve GSYH tahminleri | Kamu malı |
| [flag-icons](https://github.com/lipis/flag-icons) | Ülke bayrakları | MIT |
| [Lucide](https://lucide.dev/) | Arayüz ikonları | ISC |
| Oyun içi Web Audio | Ses efektleri ve müzik (dosya kullanılmaz) | — |

Bazı tanınmamış/özel varlıkların bayrakları (`public/flags-custom/`) oyun için basit biçimde çizilmiştir.

**Yaklaşık değerler:** Başlangıç orduları başlıca ülkeler için 2020 düzeyindeki kamuya açık değerlerin yuvarlanmış yaklaşıklarıdır; diğer ülkelerde nüfus ve ekonomiye göre tahmin edilir. Bölge nüfusu ve üretimi, Natural Earth ülke toplamlarının yerleşim yerlerine göre dağıtılmasıyla tahmin edilir. Bunlar oyun dengesi için kullanılan yaklaşık verilerdir; kesin istatistik iddiası taşımaz.

## Testler

`tests/` klasöründeki testler şunları doğrular: ekonomi güncellemesi ve bütçe tutarlılığı, inşaat/asker toplama maliyet ve süreleri, arazi kısıtları, geçerli rotalar ve engellenen geçersiz hareketler, geçiş izni ve deniz nakliye kuralları, muharebe sonuçlarının uygulanması, kuşatma ve işgal, barış sonrası sahiplik değişimi, antlaşmaların kurallara etkisi (saldırmazlık paktı, savunma paktı, ateşkes, ittifak çağrısı), kayıt/yükleme ve sürüm taşıma, IndexedDB oturum kaydı (sayfa yenileme), determinizm, zaman adımları, yapay zekâ kararları, zafer/yenilgi algılama ve senaryo başlangıç verisi.

## Lisans

Apache License 2.0 — bkz. [LICENSE](LICENSE).
