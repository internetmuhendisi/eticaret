# Hukukçuya sorulacaklar

Gerçek bir mağaza satışa açılmadan önce mağaza sahibinin hukukçusuna sorulacak soruların tek listesi (kart 0063). Altyapının yasal metinleri ve onayları bugün aşağıdaki varsayımlarla çalışır; cevap farklıysa ilgili ayar ya da kart değişir.

> **Şablon, hukuki görüş değildir.** Yasal metinlerin şablonlarını (`cekirdek/bolgeler/yasal/tr.json`) Claude yazdı. Hukukçu onayından geçmemiştir. Mağaza sahibi kendi hukukçusuna onaylatır; panelde değiştirmesi kart 0368'dedir. Toprak Atölye örnek mağazadır: bilgileri uydurmadır, bu sorular onun için sorulmaz.

Her sorunun yanında bugünkü davranış ve cevaba göre neyin değişeceği yazılıdır.

## Metinler ve içerikleri

1. **Metinlerin içeriği.** Yedi şablon (mesafeli satış sözleşmesi, ön bilgilendirme formu, KVKK aydınlatma metni, çerez politikası, iade koşulları, üyelik sözleşmesi, ticari elektronik ileti izni) mevzuata uygun mu, eksik madde var mı? Bugün: şablon, sitenin vitrininde `/yasal/<metin>` adresinde. Değişirse: şablon yeni sürümle güncellenir (sürüm koruması testte).
2. **Satıcının zorunlu bilgileri.** Mesafeli satış sözleşmesinde, ön bilgilendirme formunda ve sitenin kendisinde (elektronik ticarette hizmet sağlayıcının bilgileri) hangi satıcı bilgileri zorunlu: unvan, açık adres, telefon, e-posta, vergi dairesi ve numarası, MERSİS numarası, ticaret sicil numarası, KEP adresi? Şahıs işletmesinde vergi numarası alanı kimlik numarasıdır ve bugün metinlerde "vergi numarası" olarak açıkça yazılır; yazılmalı mı? Bugün zorunlu sayılanlar: unvan, adres, telefon, e-posta, vergi dairesi, vergi numarası (karar 0216, `cekirdek/kayitlar/yasal-metinler.ts`); MERSİS, ticaret sicil ve KEP boşsa metinde görünmez. Değişirse: kayıttaki `zorunlu` değeri değişir, açılış kontrolü (kart 0374) onu okur.
3. **Cayma ve iade süresi.** Şablon cayma süresini sabit 14 gün (teslimden sonra) yazar; sitenin iade talebi süresi ayarı (öneri 14 gün) iade koşullarında ayrıca yazar. Ayar 14 günden kısa olabilir mi (bugün en az 1 gün; o zaman iki metin çelişir)? Cayma hakkının kullanılamayacağı ürünlerin şablondaki listesi (kişiye özel, ambalajı açılınca hijyen açısından uygun olmayan, çabuk bozulan) yeterli mi; el yapımı seramik gibi ürünlerde ek madde gerekir mi? Bedelin cayma bildiriminin satıcıya ulaştığı günden başlayarak 14 gün içinde geri ödenmesi cümlesi (üç metinde aynı) doğru mu?
4. **Teslim süresi.** Şablon "siparişin onaylanmasından sonra en geç N iş günü içinde kargoya verilir; havale ve kartla ödemede süre ödemenin alınmasından başlar; teslim süresi 30 günü geçemez" diyor (N sitenin kargoya verme süresi ayarı; kapıda ödemede ödeme teslimde alınır). Doğru mu?
5. **Yurt dışı aktarım.** KVKK aydınlatma metni sunucuların ve yedeklerin Almanya'da olduğunu ve verinin yurt dışına aktarıldığını söylüyor (karar 0009). E-postalar Resend ile gönderilir; e-postaların içeriği ve gönderim kayıtları ABD'de saklanır, Resend aktarımı standart sözleşme maddelerine ve AB–ABD Veri Gizliliği Çerçevesi'ne dayandırır; metin bunu e-posta hizmeti olan sitede ayrı cümleyle yazar (karar 0225, şablonun 2. sürümü). ABD'ye aktarım için ayrı belge ve bildirim gerekir mi, metnin cümlesi yeterli mi? Aktarımın hukuki dayanağı (standart sözleşme, bildirim) ve metnin bunu nasıl anlatması gerektiği? Kimlikteki `yurtDisiAktarimBelgeleri` beyanı bu cevaba bağlı.

## Onaylar ve kayıtları

6. **KVKK aydınlatması onay kutusuyla mı?** Bugün: kayıtta ve ödemede onay kutusu değil, bağlantılı bilgi satırı ("Kişisel verileriniz KVKK aydınlatma metnindeki gibi işlenir."; karar 0215). Kayıt satırı yine metnin sürümüyle yazılır; tabloda ayrı bir "bilgilendirildi" durumu yoktur, satır "verildi" olarak durur. Açık rıza gereken bir işlem varsa ayrı kutu eklenir.
7. **Onay kaydının içeriği.** Onay satırında metnin sürümü ve anı var, IP adresi ve bağlantı adresi yok. Sürüm ve an yeterli mi, adres ya da başka bir kanıt gerekir mi?
8. **Onayların saklama süresi.** Onay satırları bugün hiç silinmez. Ne kadar saklanmalı?
9. **Üyelik sözleşmesi.** Üyelik sözleşmesinin onay kutusuyla kabul edilmesi gerekli mi, yoksa bilgi satırı yeter mi? Bugün: zorunlu kutu (karar 0215).
10. **Metin değişince eski onaylar.** Bugün: metin değişince yeni sürüm sonraki işlemlerden geçerlidir, üyeler yeniden onaylamaz (karar 0215). Uygun mu?

## Ödeme adımı (kart 0369)

11. **Düğme ve cümle.** "Siparişi onayla" düğmesi ve altındaki "Siparişi onaylayınca ödeme yükümlülüğü doğar." cümlesi mevzuata uygun mu (kart 0211, karar 0132)?
12. **Ön bilgilendirme formu.** Onay kutusuyla mı, yalnız gösterilerek mi alınır? Bugün: onay kutusuyla, pencerede siparişin bilgileriyle (karar 0215).
13. **Kalıcı veri saklayıcısı.** Sözleşmenin ve ön bilgilendirme formunun müşteriye kalıcı veri saklayıcısıyla iletilmesi için sipariş alındı e-postasında metnin kendisi mi, bağlantısı mı olmalı? Bugün (karar 0218): sipariş alındı e-postası iki metnin tamamını, müşterinin onayladığı hâliyle taşır; metinler ayrıca siparişin ayrıntısında (hesapta ve takipte) okunur. Siparişe özgü bilgiler (ürünler, tutarlar, teslimat) aynı e-postanın üst kısmındadır, metnin içine yazılmaz. Değişirse: e-postanın içeriği (`cekirdek/moduller/siparis/eposta-icerigi.ts`) değişir.

## Çerezler ve dış hizmetler (kart 0370)

14. **Favoriler.** Üye olmayan müşterinin favorileri tarayıcı deposunda (`localStorage`, anahtar `favoriler`) ve yalnız `/favoriler` yoluna giden, tarayıcı kapanınca silinen bir çerezde tutulur; ikisi de yalnız ürün kimliklerini taşır (karar 0110). Zorunlu (işlevsel) sayılıp izinsiz kullanılabilir mi? Bugün: zorunlu sayılır, çerez politikasında ve KVKK aydınlatma metninde anılır.
15. **Ürün videoları.** Ürün galerisindeki video yalnız oynata basınca video sitesinden (YouTube'un çerezsiz adresi, Vimeo izlemesiz) yüklenir; çerez izni sorulmaz (karar 0215). Uygun mu, yoksa oynatmadan önce izin mi istenmeli?
16. **Çerez seçimi.** Ölçüm kodu girilmemiş site yalnız zorunlu çerezleri kullanır, çerez bandı yoktur; çerez politikası bunu söyler. Ölçüm kodu girilince (kart 0370, karar 0219): sayfanın altındaki şeritte "Reddet", "Ayarlar", "Kabul et" aynı görünüşte; izin verilmeden ölçüm aracı hiç yüklenmez; seçim zorunlu bir çerezde 12 ay hatırlanır, politika değişince yeniden sorulur; alt kısımdaki "Çerez tercihleri" seçimi değiştirir (karar 0215). Seçimin kendisi (hangi gruba, ne zaman izin verildiği) sunucuda kaydedilmez, yalnız ziyaretçinin tarayıcısındadır. Uygun mu, izin kaydının sunucuda tutulması gerekir mi?

## Ticari ileti (kart 0371)

17. **Üye olmayanın izni.** Bugün (kart 0371, karar 0220): ödemede ticari ileti izni kutusu yalnız giriş yapmış üyeye ve hesap açana görünür; izin hesabın izinlerine metnin sürümü, onay anındaki metni ve ödeme oturumuyla yazılır, Hesabım'dan geri alınır. Hesapsız alışverişte izin alınmaz. Üye olmayandan da izin alınmalı mı; alınacaksa nereye yazılmalı ve nasıl geri alınmalı (e-postadaki bağlantı)? İleti Yönetim Sistemi'ne (İYS) kayıt gerekir mi? Değişirse: kutu üye olmayana da açılır, izin siparişe ve geri alma yoluna bağlanır.

## Kişisel verinin saklanması

18. **Siparişteki kişisel bilgiler.** Siparişteki ad, adres, telefon ve e-posta altyapı sahibinin ayarındaki süreden (taslakta 10 yıl) sonra silinir; tutarlar ve vergi dökümü kalır (karar 0145). Süre ve kapsam uygun mu?
19. **Sipariş takibi.** Üye olmayan müşterinin sipariş takibinde (numara ve e-postayla) adres kısaltılmış gösterilir. Yeterli mi?
20. **Stok bildirimi.** "Stoğa gelince haber ver" formunda onay kutusu yok; KVKK aydınlatma bağlantısı ve "yalnız bu bildirim için" cümlesi var (`planlar/stoga-gelince-haber-ver.md`). Uygun mu?

## Pazaryeri siparişleri (kart 0389)

21. **Trendyol müşterisinin bilgileri.** Trendyol'da verilen sipariş sitenin panelinde sipariş olarak durur (karar 0234): teslimatın adı, soyadı ve adresi siparişe yazılır ve siparişin saklama süresine uyar; telefon, e-posta ve kimlik numarası hiç saklanmaz, müşteriye sitenin e-postası gitmez. Bu veriler için veri sorumlusu kimdir (mağaza, Trendyol)? Mağazanın aydınlatma metni Trendyol'dan gelen veriyi anmalı mı? Değişirse: KVKK aydınlatma şablonuna pazaryeri bölümü eklenir.
