# 0260 · Felaket kurulumunun yeri ve provanın adres kipi

## Tarih

2026-12-08

## Karar

Yedeklerden sunucu kurmak `pnpm felaket-kur` ile yapılır (kart 0445). İki kipi vardır:
- prova: geçici sunucu, geçici adresler, dış etkiler kapalı;
- gerçek: ana sunucunun yerine geçen sunucu.

Gerçek felakette sunucunun yeri duruma göredir (kullanıcı kararı, 2026-12-08). Ana sunucunun veri merkezi ayaktaysa oradadır, değilse öteki Alman veri merkezindedir (`--ana-dustu`). Asıl yedek deposu ana sunucuyla aynı veri merkezindeyse, felaket kaydı varken bu durum hata değil uyarıdır. Yedekler gerçekte asıl depodan okunur. Provada ikinci kopyadan, yalnız okuyan anahtarla okunur.

Provanın adres kipi bir ortam değişkenidir (`ALTYAPI_FELAKET_PROVASI=1`). Komut kendini bu değişkenle yeniden başlatır. Kip açıkken:
- deneme alanı ve sahip panelinin adresi `*.felaket.<altyapı alanı>` olur;
- asıl adres kullanılmaz;
- kutuya site adresi felaket adresiyle verilir;
- e-posta hizmeti bağlanmaz;
- ana sunucuya ön kapı kurulamaz;
- komutların sunucu kaydı felaket sunucusununkidir (`sunucu/felaket-sunucusu.json`).

Var olan komutlar kayıttaki ilk sunucuyu hedef alır; provada o, felaket sunucusudur. Ana sunucunun kaydına yalnız açıkça bakılır (`anaSunucuKayitlari`).

Adımlar sırayla yürür:
1. sunucu;
2. gizli kopya;
3. veritabanı;
4. adresler;
5. hata izleme;
6. sahip paneli;
7. siteler;
8. çekirdekler;
9. doğrulama;
10. bağlama (yalnız gerçek kipte).

Her adım ve her site bitince durum dosyasına (`sunucu/olusan/felaket-<kip>.json`) yazılır. Yarıda kalan komut kaldığı yerden sürer. Gerçek kipte dışarıyı değiştiren adımlar (adresler, bağlama) ayrıca adım adım onay ister (`--adim-onayi=<kod>`).

Her sitenin çekirdeği, gizli kopyadaki yayın kaydının trafiği alan yayınından yeniden üretilir: çekirdek o yayının kaydından, site klasörü kendi kaydından gelir (karar 0252'nin eski sürüm yolu).

## Neden

Felakette en sık yapılan hata yanlış sunucuya dokunmaktır. 2026-12-07'de bir test ana sunucunun ön kapısını sitesiz kurdu (kart 0454). Var olan komutları değiştirmeden provaya bağlamanın en dar yolu, kayıt okuma ile adresleri tek kipe bağlamaktır: kip açıkken ana sunucu kayıttan hiç görünmez. Yer kuralı, ana veri merkezi düşünce yedekle aynı yerde kalmamak içindir; veri merkezi ayaktaysa yakın kurulum daha hızlıdır.

## Düşünülen diğer yollar

- Her komuta `--sunucu` seçeneği eklemek: komut başına ayrı değişiklik ister. Bir komut unutulursa prova ana sunucuya giderdi.
- Provayı ayrı bir Hetzner projesinde yapmak: kullanıcı canlı projede açılmasını seçti. Geçici sunucunun silme koruması kapalıdır, duvarı kendisinindir.
- Gerçek kipte her şeyi tek onayla yürütmek: alan adını ve bekçileri değiştiren adımlar geri alınamaz, ayrı onay ister.

## Sonuçları

- Kip ortam değişkeni olduğu için modül yüklenirken okunur. Komut kendini yeniden başlatır; kipi elle unutmak mümkün değildir.
- Bağlama adımı (bekçiler, gece yedeği, prova sunucusu) henüz elle yapılır, komut o adımda durur.
- Gerçek kipte asıl adresler felaket sunucusuna ancak alan adı adımı onaylanınca gelir. O ana kadar siteler kapalıdır.
