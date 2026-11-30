# 0225 · E-posta hizmeti Resend; e-postaların verisi ABD'de durur

## Tarih

2026-11-30

## Karar

Kart 0060'ta sitelerin e-postası gerçek bir hizmete bağlandı. Hizmet Resend'dir (kullanıcı kararı).

- **Verinin yeri (kullanıcı kararı):** Resend'de gönderim bölgesi İrlanda (eu-west-1) seçilir. Bu yalnız e-postanın nereden gönderildiğini belirler. E-postaların içeriği, gönderim kayıtları ve hesabın bilgileri ABD'de saklanır; bunu AB'ye taşıyan bir ayar yoktur (Resend'in bölge belgesi ve GDPR sayfası, 2026-11-30). Resend aktarımı AB standart sözleşme maddelerine (kendi veri işleme sözleşmesi) ve AB–ABD Veri Gizliliği Çerçevesi'ne dayandırır.
  - Bu, karar 0009'un "müşteri verisi Almanya'da durur" kuralına e-posta için bir istisnadır. Sunucu, veritabanı ve yedekler Almanya'da kalır.
  - Kullanıcıya AB'de saklayan iki seçenek (Lettermint, Hollanda; Amazon SES, Frankfurt) söylendi; kullanıcı Resend'i seçti. Hukuki kısmı (aktarım belgeleri, metnin yeterliliği) mağaza sahibi kendi hukukçusuyla yürütür.
- **Sitelerin yurt dışı aktarımları:** Almanya (Hetzner: sunucu, veritabanı, yedekler; karar 0009), ABD (Resend: e-postalar; bu karar). Yedeğin ikinci kopyası (Cloudflare R2, AB yetki alanı; kart 0380) gelince listeye girer. Aktarım belgeleri ve hukukçuya sorulacaklar bu listeye bakar (`planlar/yasal-sorular.md`, 5. soru).
- **Aydınlatma metni:** KVKK aydınlatma şablonunun 2. sürümü, e-posta hizmeti olan sitede e-postaların bir hizmetle gönderildiğini, içeriğin ve gönderim kayıtlarının hizmetin sunucularında saklandığını ve ülkesini yazar. Ülke hizmet tablosundaki koddan (`veriUlkesi`) sitenin diliyle gelir (`epostaHizmetiUlkesi` bilgisi). Hizmeti olmayan sitede cümle görünmez. Mağaza sahibinin kendi yazdığı metin değişmez: panel ona şablonun yeni sürümünü söyler (karar 0217).
- **Hizmet tablosu:** `epostaHizmetleri` (`cekirdek/kayitlar/eposta.ts`): sunucu, kapı, kullanıcı adı, DKIM seçicisi, zarf adresinin alt adı ve verinin ülkesi. Gönderici yalnız tablodaki sunucuya bağlanır. Başka bir hizmet tabloya satır ve gerekirse göndericide bir dal olarak eklenir.
- **Bağlantı:** SMTP, `smtp.resend.com`, kapı 587, STARTTLS zorunlu (`requireTLS`), sertifika doğrulanır, en az TLS 1.2. Kullanıcı adı `resend`, şifre sitenin anahtarıdır. Sunucudan 2026-11-30'da ölçüldü: 587 ve 2587'de Resend'in selamlama satırı geliyor, 25 cevap vermiyor; 465 baştan şifreli olduğu için bu ölçümle görülmedi. 587 kullanılır.
- **Site ayarı:** `epostaHizmeti` (altyapı sahibinin, varsayılanı yok). Verilmezse site yalnız yerel posta kutusuna (geliştirme) gönderebilir. Hizmet ücret ve veri aktarımı getirdiği için altyapı sahibinindir.
- **Anahtar:** Her sitenin ayrı anahtarı vardır, Resend'de yalnız gönderim izniyle ve gönderen alan adına sınırlı açılır. Dışarıdan gelen gizli bilgidir (`EPOSTA_ANAHTARI`, karar 0142). Bilgisayarda `.env`'deki `EPOSTA_ANAHTARI_<KOD ADI>` satırındadır; `pnpm sunucu-disaridan-gizli <site> <ortam> EPOSTA_ANAHTARI` onu sitenin sunucudaki gizli bilgi klasörüne kurar (0400, kutunun kullanıcısı). Değer yalnız ssh'ın girdisinden gider: komut satırında, ekranda ve betikte yoktur.
- **Yayın:** `epostaHizmeti` verilmiş sitede yayın anahtar dosyasını iki kutuya da bağlar ve hizmetin adını `EPOSTA_HIZMETI` ortam değişkeniyle verir. Dosya sunucuda yoksa yayın veritabanına dokunmadan durur.
- **Gönderen alan adı:** Bütün siteler altyapının `posta.eticaretmagazasi.com` alt alan adından gönderir; her sitenin adresi `<kod adı>@posta.eticaretmagazasi.com`'dur (site ayarı `epostaGonderenAdresi`). Gönderen adı ve yanıt adresi mağaza sahibinin ayarıdır (karar 0197). Alan adında Resend'in DKIM kaydı (`resend._domainkey`, TXT), zarf adreslerinin iki CNAME'i (`send.posta` → `send.forge.rmta.net`, `rsend.posta` → `rsend-euw1.forge.rmta.net`; hedefleri SPF ve geri dönüş MX'ini taşır, İrlanda'nınki Amazon SES `eu-west-1`) ve DMARC kaydı (`_dmarc`) durur. Resend alan adını İrlanda bölgesiyle ekledi (kullanıcı, otomatik kurulumsuz); kayıtlar Cloudflare'e kullanıcının isteğiyle, vekilsiz ve `altyapi: e-posta Resend (karar 0225)` açıklamasıyla 2026-11-30'da eklendi. `send` hedefinin SPF'indeki adresler ABD'deki Amazon adresleridir; hangi gönderimin hangi zarf adresinden çıktığı ölçülmedi. Açılış kontrolü SPF'i `send.` altında ölçer, iki hedefte de SPF vardır. DMARC kaydı `v=DMARC1; p=quarantine`, Cloudflare'de `altyapi: e-posta DMARC (karar 0225)` açıklamasıyla, 2026-11-30'da kullanıcının onayıyla eklendi; bu alt alan adından yalnız Resend gönderir, kural baştan sıkıdır.
- **Denetim:** Sunucu denetimi yayındaki her gerçek mağazada hizmetin ayarlı, anahtarın sunucuda, kutunun anahtara bağlı ve gönderen adresinin var olduğunu ölçer; biri eksikse kırmızıdır. Satış beklenmez: mağaza sahibinin daveti ve şifre bağlantısı satışa açılmadan da gider. Açılış kontrolü SPF'i hizmetin zarf alt adında, DKIM'i hizmetin seçicisinde ölçer, hizmeti olmayan mağazayı kırmızı gösterir.

## Neden

- Kullanıcının Resend hesabı açıktı ve onu seçti. Ücretsiz plan (ayda 3.000, günde 100 e-posta, 3 alan adı) bugünkü mağazalara yeter; Pro plan ayda 20 dolar ve 50.000 e-posta (2026-11-30 fiyatı).
- SMTP, karar 0050'nin yoluyla aynıdır: yerel kutuda denenen kod gerçek hizmette de çalışır, hizmet değiştirmek tabloya bir satırdır.
- Hizmet adı ile anahtarın ikisinin birden gerekmesi karar 0050'nin korumasını sürdürür: geliştirmedeki tek yanlış satır e-postayı dışarı göndermez. Tanınmayan hizmet adı yerel kutuya da düşmez.
- 587 ve zorunlu STARTTLS: şifresiz bağlantıda anahtar açık giderdi; şifreli bağlantı sunmayan sunucuya hiçbir şey gönderilmez (testte ölçülür).
- Her siteye ayrı anahtar: bir sitenin anahtarı sızarsa yalnız o geri alınır; site devredilince (karar 0014) anahtarı silinir.
- Anahtarın sunucuda yoksa yayının durması: dosyası olmayan gizli bilgiyle kutu açılmaz, yarım yayın yerine açık bir neden verilir.

## Düşünülen diğer yollar

- **Lettermint (Hollanda) ya da Amazon SES (Frankfurt):** Veri AB'de kalırdı, karar 0009 ve aydınlatma metni değişmezdi. Kullanıcı Resend'i seçti.
- **Resend'in programlama arayüzü (HTTP):** Hizmeti koda bağlardı, yerelde denenemezdi; SMTP aynı işi görür.
- **Bütün sitelere tek anahtar:** Bir sitenin sızıntısı bütün siteleri etkilerdi; devirde anahtar ayrılamazdı.
- **Hizmeti ayar yerine anahtar dosyasının varlığından anlamak:** Örtük kalırdı; denetim "anahtar var ama hizmet bağlı değil" ile "hizmet bağlı ama anahtar yok"u ayıramazdı.
- **Aydınlatma metnine ülkeyi sabit yazmak:** Hizmeti olmayan sitede yanlış olurdu, hizmet değişince metin elle değişirdi.

## Sonuçları

- Mağazaların aktarım belgelerine ABD de girer. Gerçek mağaza satışa açılmadan önce mağaza sahibi bunu hukukçusuyla çözer (`yurtDisiAktarimBelgeleri` beyanı).
- Resend'in ücretsiz planında günde 100 e-posta sınırı vardır. Bütün sitelerin e-postaları aynı hesaptan sayılır; mağaza sayısı ve sipariş arttıkça Pro plana geçilir. Sınıra yaklaşmayı bugün hiçbir şey ölçmez.
- Gönderen alan adının ayarı Resend'de ve Cloudflare'dedir; Resend'in kayıtlarının değişmesini bugün yalnız açılış kontrolü (SPF, DKIM, DMARC) görür.
- Bir site başka bir hizmete geçerse aydınlatma metni kendiliğinden yeni ülkeyi yazar; mağaza sahibinin kendi yazdığı metni o düzeltir.
- Mesaj kimliği her denemede aynıdır (karar 0050); Resend'in SMTP'de aynı kimlikli ikinci iletiyi tanıyıp tanımadığı ölçülmedi.
- Karar 0009 değişmez; bu karar e-posta için istisnasını yazar.
