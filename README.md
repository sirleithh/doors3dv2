# DOORS 3D — Otel (1–4 kişi)

Siteye girince otel lobisine düşersin. Asansöre bin → "kaç kişilik oda?" sorusu çıkar (1, 2, 3, 4).
Tek başına da, arkadaşlarınla (kodla) da, rastgele eşleşmeyle de oynanır. Asansör iner, odalar art arda gelir (ışınlanma yok).

## Dosyalar (klasör yapısı AYNEN böyle olmalı)
```
server.js
package.json
README.md
public/
  index.html  plan.js  gfx.js  ents.js  world.js  audio.js  core.js  play.js  game.js
```

## Bilgisayarında dene
1. https://nodejs.org → Node.js (LTS) kur.
2. Klasörün içinde cmd aç (adres çubuğuna `cmd` yaz, Enter) ve: `node server.js`
3. Tarayıcıda http://localhost:3000 aç. Birden fazla sekmeyle kendi kendine 2–4 kişilik deneyebilirsin
   (ya da bir sekmede "1 Kişi" seç).

## Render.com'da yayınla
1. GitHub reponda ESKİ dosyaları sil (eski index.html, world.js, game.js, audio.js, server.js, package.json — kökte veya public içinde ne varsa).
2. Bu klasörün İÇİNDEKİLERİ (server.js, package.json, README.md ve `public` klasörünün kendisi) repoya yükle
   (Add file → Upload files → hepsini sürükle; `public` klasörünü klasör olarak sürükle).
3. Render: Runtime = Node, Build Command = boş, Start Command = `node server.js`.
   Dosyalar repo kökündeyse Root Directory boş kalsın; bir alt klasördeyse (örn. doors3d) Root Directory'ye o klasörün adını yaz.
4. Deploy bitince adresi arkadaşlarına gönder. Ücretsiz Render 15 dk kullanılmazsa uyur; ilk açılış ~50 sn sürer.
5. Güncelleme sonrası tarayıcıda Ctrl+F5 yap (eski dosyalar önbellekte kalmasın).

## Kontroller
W A S D yürü · SHIFT koş · FARE bak · E etkileşim · ESC ayarlar menüsü
ESC menüsünde: ana ses, efekt sesi, müzik sesi, fare hassasiyeti, parlaklık, FOV, grafik seviyesi (düşük/orta/yüksek), tuş atamaları.

## Oyun
- Her 7 odada bir Rush (ışıklar titrer → dolaba gir). Ambush daha seyrek, geri dönebilir.
- Bazı odalarda demir kapı var: odadaki merdivenle mahzene in, şalteri çek, kapı ancak o zaman açılır.
- Bazı odalarda Eyes var: gözlere bakarsan can azalır, bakma.
- Oda 15, 30, 42: Seek kovalamacası. Koridor L şeklinde kıvrılır; kavşakta kırmızı ışıklı çıkmaz yanlış yoldur (ölürsün). Sıcak ışıkları takip et.
- Sargı bezi çok nadir (çekmecelerin ~%4.5'inde).
- Kilitli kapılar: odadaki çekmecede anahtar. Oda 50 kütüphane: 5 parlayan kitap + afişteki tabloyla 5 haneli şifre.
- Ölürsen 4 sn sonra odanın başında dirilirsin. Son kapıyı açınca hepsi kazanır.

## Ayarlar (server.js)
TARGET (varsayılan 50) son oda numarası.
