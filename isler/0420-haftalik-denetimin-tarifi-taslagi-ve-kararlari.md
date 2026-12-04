# 0420 · Haftalık denetimin tarifi, taslağı ve kararları

## Amaç

Yirminci bölümde kalite düzenli olarak korunur. Her kartta test, bağımsız kontrol ve bilerek bozma yapılıyor, ama bunlar yalnız o kartın değiştirdiği yere bakıyor. Bundan sonra haftada bir, işi yapmayan bağımsız bir denetçi bütün projeye bakacak. Bulduklarını kart olarak açacak ve önem sırasıyla bir rapora yazacak. Rapor sahip panelinde görünecek, özeti altyapı sahibine e-postayla gelecek.

Bu kart kod yazılmadan önce denetimin tarifini, rapor ekranının taslağını ve ürün kararlarını çıkarır. Kart 0397, 0384 ve 0311 de aynı yoldan gitti.

Bölüm: Düzenli denetim (yirminci bölüm). Bölümün ilk işi.

## Olmazsa olmazlar

- **Okunacaklar.**
  - `.claude/rules/kurallari-koruyan-kontroller.md`: kontrol tablosu, "Gecelik tarama", "İhlal listesi" ve "Kendi kendini denetleme" satırları.
  - `.claude/rules/calisma-duzeni.md`.
  - Karar 0017 (kod denetimi), 0029 (kontrol hattı), 0236 (sahip paneli ve güncelleme), 0241 (bekçiler ve uyarı e-postası).
  - Bilinen bulgular olarak açık test ve kural kartları (bölümün listesi aşağıda).
- **Tarif.** `planlar/duzenli-denetim.md`'de şunlar yazılır:
  - **Denetçinin bakacağı dört şey:**
    - korumaların bilerek bozularak örneklenmesi (kart 0422);
    - sebepsiz düşen testler ve yavaşlayan testler (kart 0421);
    - eskiyen belgeler ve kural dosyasıyla kodun uyuşmadığı yerler (kart 0423).
  - **Her birinin girdisi, ölçütü ve sınırı.** Örneğin "sebepsiz düşen" ve "yavaşlayan" testin ölçüsü, bir haftada kaç koruma bozulacağı.
  - **Önem sırası.** Ölçütü yazılır. En üstte korumanın yakalamadığı bozma gelir, sonra yayını durduran ara sıra düşüş, en altta bayat belge.
  - **Raporun biçimi.**
  - **Bulguların kart olarak açılması:**
    - var olan kart yeniden açılmaz, ona not düşülür;
    - kartın şablonu ve numarası;
    - kaydın nereye gittiği.
  - **Bağımsızlık.** Denetçi o hafta iş yapan oturumun konuşmasını görmez, kodu ve hattın kayıtlarını kendisi okur.
- **Çalışacağı yer, yük ve sınırlar.** Kullanıcının koşulu iki tane:
  - Denetim sunucuyu ve siteleri yormaz.
  - Satıştaki mağazaya (bugün Toprak Atölye) hiç dokunmaz.

  Bu yüzden tarifte şunlar yazılır:
  - Ağır iş (test takımları, bozmalar, tarayıcı) sunucuda çalışmaz. Sunucuya yalnız raporu gönderen tek istek gider.
  - Denetimin ortamında sunucuya, sitelerin veritabanına ve yayına erişen hiçbir anahtar bulunmaz. Erişemediği yere dokunamaz; yalnız disiplin olarak bırakılmaz.
  - Çalışmanın süresi ve ücreti için üst sınır konur. Sınır dolunca denetim yarıda biter, raporunda bunu söyler.
  - Bu bilgisayarda yapılacak ölçümler (taslak, deneme çalıştırması) tek tek çalışır: aynı anda tek ağır test ya da tarayıcı.
- **Taslak.** Sahip panelinde rapor ekranı, `planlar/tasarim-yonu/sahip-paneli.html`'in yanında ayrı bir dosyada çizilir. Var olan taslak değişmez. Telefon ve bilgisayar genişliğinde, açık ve koyu temada şu hâller çizilir:
  - raporların listesi;
  - bir rapor: önem sırasıyla bulgular, her bulgunun kartı, ölçümü ve kanıtı;
  - geçen haftaya göre ne değişti (yeni, düzelen, süren);
  - yarıda kalmış denetim;
  - hiç bulgu yok;
  - denetim bu hafta çalışmadı.

  E-posta özetinin taslağı da çizilir.
- **Ürün kararları.** Taslakta seçenek olarak gösterilir, kullanıcıya sorulur:
  - **Denetçi nerede çalışır?** Seçenekler:
    - kontrol hattının makinesi (GitHub Actions, ücretli);
    - Claude'un bulutta zamanlanmış görevi;
    - ayrı küçük bir makine;
    - bunların birleşimi.

    Her seçeneğin haftalık tahmini süresi ve ücreti ölçülerek yazılır. Prova sunucusu (kart 0411) seçenek değildir: yedeklerin açma anahtarlarını tutar, üstünde başka iş çalışmaz.
  - **Depo herkese açık (2026-12-04'te ölçüldü: `gh repo view`, `PUBLIC`).** Bunun iki sonucu var:
    - **Bulguların yeri.** Ana dala ya da depodaki bir dala yazılan kart herkese açıktır. Koruması kaybolmuş bir yetki ya da güvenlik bulgusu, düzeltilmeden önce herkesin okuyabileceği yere düşer. Hangi bulgunun depoya açık kart olarak, hangisinin yalnız sahip panelinde ve e-postada duracağı kullanıcıya sorulur. Öneri: güvenlik ve yetki bulguları düzeltilene kadar yalnız panelde ve e-postada durur, kartı düzeltmeyle birlikte girer.
    - **Ücret.** Hatta GitHub'ın kendi makinesi (`ubuntu-24.04`) kullanılıyor. GitHub herkese açık depolarda bu makineleri ücretsiz sayıyor olabilir. Bu bir tahmindir: hesabın fatura sayfasından ölçülür ve kullanıcıya söylenir. Sonuç, hattın ücretli olduğu varsayımını da (hafıza notu) değiştirebilir.
  - **Haftalık üst sınır:** süre ve ücret. Ölçüm: son yeşil hatlar 60–87 dakika sürdü (2026-12-03/04, on yeşil çalışma).
  - **Gün ve saat.**
  - **Bulgular nasıl girer?**
    - Öneri: denetçi bulguları kendi dalına kart olarak yazar, ana dala kullanıcı onayıyla alınır.
    - Ana dala doğrudan yazmaz ve hattı tetikleyecek gönderim yapmaz.
  - **E-postanın kapsamı.** Her hafta mı gelsin, yoksa yalnız yeni ya da önemli bulgu varsa mı? Alıcı verilmiş bir karardır, yeniden sorulmaz (kullanıcı, 2026-12-04): bekçilerle aynı, sahip panelinin hesabının e-postası, bugün info@ adresi (karar 0241).
  - **Önem sırasının basamakları** ve hangi basamağın e-postada ayrıca söyleneceği.
  - **Bir haftada kaç koruma bozulur?** Örnek büyüklüğü.
- **Kontrol tablosu.** "Gecelik tarama", "İhlal listesi" ve "Kendi kendini denetleme" satırlarının bu bölümle ilişkisi yazılır.

## Sınırlar

- Ürün kodu yazılmaz. Taslak kaynak değil, karşılaştırma ölçüsüdür (karar 0075).
- Var olan taslaklar değişmez.
- Açık test kartları bu kartta çözülmez. Bilinen bulgular olarak listelenir.
- Prova sunucusu (kart 0411) bu bölümde değildir.

## Bitti sayılır

- `planlar/duzenli-denetim.md` dört bakış alanını, ölçütleri, önem sırasını, sınırları ve bulguların kart olarak girişini yazıyor.
- Her hâl taslakta iki genişlikte ve iki temada var. E-posta taslağı var.
- Taslak sayfa hatası, yana kayma ve axe taraması (WCAG 2.2 AA) olmadan açılıyor. Basılan alanlar en az 44 px. Görüntüler tek tek gözden geçirildi.
- Çalışma yeri seçeneklerinin süresi ve ücreti ölçülerek yazıldı. Tahmin olanlar tahmin diye işaretli.
- Kullanıcı taslağı ve kararları onayladı, kararlar bir karar kaydına yazıldı.
- Bölümün kartları (0421–0426) kararlara göre güncellendi.
- Ölçümler ve tarayıcı tek tek çalıştırıldı, sunucu paylaşılıyor.

## Sonuç (2026-12-04)

- **Tarif.** `planlar/duzenli-denetim.md`. İçinde şunlar yazılı:
  - dört bakış ve ölçütleri;
  - önem basamakları;
  - bağımsızlık;
  - sunucu, siteler ve satıştaki mağaza sınırları;
  - deponun herkese açık olmasının sonuçları;
  - bulguların kart olarak girişi;
  - raporun biçimi, çalışma yeri, gün, örnek büyüklüğü ve e-posta;
  - kontrol tablosunun üç satırıyla ilişki ("Neden" bölümünde).
- **Taslak.** `planlar/tasarim-yonu/denetim.html`. Stiller `sahip-paneli.html`'den alındı, o dosya değişmedi. Dört ekranda on hâl var:
  - **Denetim:** liste, rapor gelmedi, henüz rapor yok;
  - **Rapor:** bulgulu, yarıda kaldı, temiz, çalışamadı;
  - **E-posta:** bulgulu, temiz hafta;
  - **Çalışma yeri.**

  Bilinen bulgular gerçek açık kartlardır. Kaybolan koruma örneği, sayılar ve saatler uydurmadır.
- **Ölçümler.** Her ekran, her hâl ve her seçenek iki temada ve iki genişlikte gerçek tarayıcıda açıldı: 192 ölçüm.
  - Sayfa hatası, yana kayma, axe taraması (WCAG 2.2 AA) ve 44 px temiz.
  - Betik `sunucu/olusan/taslak-0420.mts`'tir, kayda girmez. Biome temiz.
  - Görüntülerde üç sorun bulundu ve düzeldi: çalışamayan ve yarıda kalan raporun üst satırı "41 dk" yazıyordu, düşük önemli bulgunun "Yeni" rozeti kırmızıydı, orta ve düşük rozetler aynıydı.
- **Ölçülen süreler.**
  - Kontrol hattı on yeşil çalışmada 60–87 dk.
  - Gerçek veritabanlı bir test dosyası bu bilgisayarda 18,6 sn.
  - Denetimin kendi süresi ilk denetimde (kart 0426).
- **Depo herkese açık** (`gh repo view`, `PUBLIC`). Hattın ücretli olup olmadığına kullanıcı fatura sayfasından bakacak, şimdilik ücretli varsayılıyor.
- **Kararlar (2026-12-04).** Kullanıcı önerileri onayladı, karar 0249'a yazıldı:
  - güvenlik ve yetki bulgusu düzelene kadar yalnız panelde ve e-postada;
  - e-posta her hafta, info@ adresine (bekçilerle aynı);
  - pazar 03.00;
  - 90 dakika sınır;
  - haftada 20 bozma;
  - dört önem basamağı.
- **Çalışma yeri.** Karar üç adımda verildi:
  - Kullanıcı önce ayrı küçük makineyi seçti.
  - Sonra yeni sunucu açılmamasını ve prova sunucusunun kullanılmasını istedi.
  - Bedeli okuyunca geri döndü: yedek anahtarlarının durduğu makinede depodaki kod çalışmaz.

  Sonuç GitHub'ın zamanlanmış hattıdır, ayrı bir iş olarak:
  - sunucu yok;
  - yedek anahtarı hiçbir yerde yok;
  - iki gizli bilgi, depoya yalnız okuma;
  - günlüğe yalnız sayılar yazılır, iş kendi günlüğünü tarar;
  - kartların metni raporla gelir, dal bilgisayardan kurulur.

  Önce ölçülecek: denetçinin dökümü günlüğe düşmeden yürüyor mu? Yürümezse ayrı küçük makineye dönülür (kullanıcının kararı, kart 0424).
- **Taslak onayı.** Kullanıcı taslağın dört ekranına tarayıcıda baktı ve onayladı (2026-12-04).
- **Kartlar 0421–0426 kararlara göre güncellendi.**
- **Ücret 0424'e kaldı (kullanıcı kararı, 2026-12-04).** "Süre ve ücret ölçülerek yazıldı" maddesinin süre kısmı tamam. Ücret ölçülmedi: hattın dakika ücreti fatura sayfasına bağlı, denetçinin ücreti ilk çalışmadan önce ölçülemez. İkisi kart 0424'ün ilk ölçümüyle yazılır.

## Durum

bitti
