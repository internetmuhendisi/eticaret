# 0220 · Ticari ileti izni ve müşterinin onay geçmişi

## Tarih

2026-11-30

## Karar

Kart 0371'de pazarlama izni (ticari ileti) öteki onaylar gibi yasal metne bağlandı ve mağaza sahibi müşterinin onay geçmişini görür:

- **İzin metne bağlıdır:** izin satırı "Ticari ileti izni" metninin (şablonda `ticari-ileti`) geçerli sürümünü ve onay anında gösterilen dolu metnin kopyasını taşır (`onayMetniniKaydet`, karar 0217). Kayıt, ödeme ve Hesabım aynı kutuyu kullanır (`TicariIletiKutusu`): metni "Ticari ileti göndermenize izin veriyorum.", altında metnin vitrindeki sayfasına bağlantı (yeni sekmede). Kart 0371'den önceki satırların sürümü "taslak-1"dir, kopyası yoktur.
- **Onayın yeri:** onay satırına yer yazılır (`kaynak`: kayıt, ödeme, Hesabım; `musteriOnayKaynaklari`). Ödemede verilen onay ödeme oturumuna bağlanır (`odeme_oturumu`); sipariş numarası siparişin oturumundan bulunur. Bağ yoktur: ödeme oturumu saklama süresi dolunca silinir, onay satırı kalır. Veritabanının iki denetimi kayıtla aynıdır, yeri boş satır da ödeme oturumu taşıyamaz.
- **Ödemedeki kutu yalnız üyeye görünür (kullanıcı kararı):** giriş yapmış üyeye ve ödemede hesap açmayı seçene. Hesapsız alışverişte kutu yoktur, sunucu da gelen izni yok sayar ve siparişin onaylarına ticari ileti satırı yazmaz (gösterilmeyen metin kaydedilmez): izin yalnız hesabın izinlerine yazılır ve yalnız oradan (Hesabım) geri alınır. İzni zaten verilmiş üyenin ödemesi yeni satır yazmaz (Hesabım'la aynı kural); siparişin onayında yine durur. Panelden girilen siparişte izin müşteriye sorulmaz, siparişin onaylarına da yazılmaz. Üye olmayanın izninin nereye yazılacağı hukukçu sorusu olarak kalır (`planlar/yasal-sorular.md`, soru 17).
- **Onay geçmişi panelde:** müşteri ayrıntısının "Onaylar" bölümü hesabın onay satırlarını ve siparişlerinin ön bilgilendirme ve mesafeli satış onaylarını eskiden yeniye gösterir: metin, sürüm (basınca onay anındaki metin pencerede), durum (verildi, geri alındı, verilmedi, KVKK'da bilgilendirildi), nerede (kayıt, ödeme ve siparişin numarası, Hesabım; panelden girilen siparişte "panel", yöneticinin beyanı) ve tarih. Siparişin onayının anı ödeme oturumunun açıldığı andır (kartla ödemede sipariş saatler sonra kurulabilir). "Geri alındı" yalnız aynı türün daha önce verilmiş bir satırı olan verilmemiş satırdır (veritabanından, görünen satırlardan bağımsız); kayıtta işaretlenmemiş izin "verilmedi"dir. Servis `musteriYonetimi.ayrinti`'nin `onaylar`'ı: hesabın satırlarından ve siparişlerin onaylarından ayrı ayrı en yeni 100 (çok siparişli müşteride izin geçmişi kaybolmasın). Telefonda her onay bir karttır, tablette ve üstünde tablo. Tarih panelin öteki ekranları gibi kısa tarih ve saattir (taslakta uzun tarih).
- **Hesabım:** iznin altında ne zaman verildiği ya da geri alındığı yazar ("İzni ... tarihinde geri aldınız"); hiç verilmemiş izinde yazmaz.
- **Onay sayısı:** yasal metnin sürüm geçmişindeki onay sayısı yalnız verilen onayları sayar; siparişin onaylarından yalnız ön bilgilendirme ve mesafeli satış sayılır (üyenin ödemedeki izni hesabın satırında sayılır, iki kez sayılmaz).
- **Müşteri listesinin izin süzgeci** en yeni satırı kullanmaya devam eder: geri alınan izin "yok"tur.

## Neden

- İzin de öteki onaylar gibi neye verildiğini kanıtlamalı: metin değişince eski izin eski metni göstermeli.
- Hesapsız alışverişte verilen iznin geri alınacak bir yeri yoktu; kutuyu göstermek geri alınamayan izin toplamak olurdu.
- Mağaza sahibi müşterinin hangi izni ne zaman, nerede ve hangi metinle verdiğini tek yerde görmeli (şikâyette kanıt).

## Düşünülen diğer yollar

- Üye olmayanın iznini siparişe yazıp e-postadaki bağlantıyla geri aldırmak: seçilmedi; geri alma yolu ve İleti Yönetim Sistemi kaydı hukukçu sorusu, toplu e-posta işiyle gelir.
- Onay satırına siparişin kimliğini yazmak: seçilmedi; onay ödeme oturumunda, sipariş kurulmadan yazılır (sipariş hiç kurulmayabilir).
- Onay geçmişini liste motoruyla çizmek: seçilmedi; süzgeci ve sıralaması olmayan kısa, salt okunur bir tablodur (100 satır).

## Sonuçları

- İki veritabanı değişikliği (0077, 0078): 0077'nin denetimi yeri boş satırı geçiriyordu, test buldu; uygulanmış değişiklik değiştirilmediği için düzeltme ayrı değişikliktir.
- Kart 0371'den önceki onay satırlarının yeri "bilinmiyor", eski ticari ileti izinlerinin metni yoktur ("Eski sürüm").
- Ödemedeki kutu hesapsız alışverişte görünmez: üye olmayan müşteriden izin alınmaz.
- Bağımsız kontrolün bulgularıyla: 100 satırlık ortak sınır çok siparişli müşterinin izin geçmişini yutuyordu, siparişin onayı siparişin kurulduğu anla görünüyordu, ödeme her seferinde yeni "verildi" satırı yazıyordu, hesapsız alışverişte gösterilmeyen metin kaydediliyordu; düzeldi.
- Bülten kaydı bölümünün onay metni de değişti (tek metin); bültenin bağlantısı KVKK metnine gider, bülten eklentisi gelince bakılır.
