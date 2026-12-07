# 0446 · Felaket provası

## Amaç

Ana sunucunun tamamen kaybolduğu varsayılır. Yeni, geçici bir sunucuda yalnız yedeklerden, depodan ve sunucu dışındaki kopyalardan bütün siteler ayağa kalkar: satıştaki mağaza (Toprak Atölye), demo siteler ve sahip paneli. Süre ölçülür, sonra geçici sunucu kaldırılır. Canlıdaki sitelere ve alan adlarına dokunulmaz, ölçüm geçici adreslerle yapılır.

Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm). Bölümün son işi; önce 0444, 0054 ve 0445 bitmiş olmalı.

## Olmazsa olmazlar

- **Açılış.** Geçici sunucu Almanya'da açılır (karar 0009). Boyutu ve ücreti 0439'un kararına göre, kullanıcının onayıyla.
- **Kurulum.** `0445`'in komutu prova kipinde çalışır; bütün siteler yedeklerden kurulur.
- **Ölçülenler, site site:**
  - toplam süre ve adım adım süre;
  - veri kaybı penceresi (yedeğin anı ile provanın anı arası);
  - verinin yedeğin özetiyle aynılığı ve dosyaların depodaki kopyalarıyla aynılığı;
  - geçici adreste sağlık ucu, vitrin ve panel girişi;
  - yönetici iki aşamalı girişi kurulu hesapla (kart 0054'ün sonucu).
- **Dış etkilerin kapalılığı ölçülür.** Prova boyunca:
  - geçici sunucudan posta, ödeme kuruluşu ve Trendyol adreslerine hiç bağlantı gitmedi;
  - canlı sunucuya ve depoya yazılmadı;
  - canlı sitelerin bekçi raporları kesintisiz yeşil kaldı;
  - alan adı kayıtları değişmedi (önce ve sonra okunur).
- **Kaldırma.** Prova bitince geçici sunucu diskleri, IP'leri ve duvarıyla kaldırılır, kaldırıldığı Hetzner'den ölçülür. Satıştaki mağazanın kişisel verisi geçici sunucuda kalmaz.
- **Sonuç.** Tarife ve kontrol tablosuna yazılır. Tarifte eksik ya da yanlış çıkan adım düzeltilir ya da kart olur. Provanın sıklığı 0439'un kararına göre zamanlanır ya da yalnız disiplin diye işaretlenir.

## Sınırlar

- Canlı sunucuya, sitelere, alan adlarına, ödeme kuruluşuna ve müşterilere dokunulmaz.
- Bu bilgisayarda ve sunucuda aynı anda tek ağır iş çalışır; prova ana sunucunun yoğun saatine konmaz.

## Bitti sayılır

- [ ] Bütün siteler geçici sunucuda ayağa kalktı; süreler ve veri kaybı penceresi karta yazıldı.
- [ ] Dış etkilerin kapalılığı ve canlının değişmediği ölçüldü.
- [ ] Geçici sunucu kaldırıldı, kaldırıldığı ölçüldü.
- [ ] Tarif ve kontrol tablosu güncellendi.

## Durum

yapılacak
