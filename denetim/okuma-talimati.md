# Denetçinin okuyarak bulduğu uyumsuzluklar

Haftalık denetimin (karar 0249, `planlar/duzenli-denetim.md`) okuma bölümü. Mekanik denetimler (`pnpm belge-denetimi`, kart 0423) makinenin ölçebildiğini bulur. Bu talimat, makinenin ölçemediğini denetçinin nasıl okuyacağını yazar.

Denetçi işi yapmayan bir okuyucudur. O haftanın konuşmasını, hafızasını ve notlarını görmez; yalnız depoyu okur.

## Ne aranır

1. **Kuralın söylediğini kodun başka yapması.** Kural dosyası "X yalnız `f` ile yapılır" diyor, ama kodda X başka bir yerde de yapılıyor. Ya da kural bir sınır yazıyor, kod başka bir sınır uyguluyor.
2. **Koruyan denetimin kuralı tam görmemesi.** Bir tarama, test ya da denetim kuralı korur görünür, ama bir yazılışı, klasörü ya da durumu kaçırır. Örnekler:
   - tarama kalıbı bir biçimleme sonucunu görmüyor;
   - test yalnız metinde bir sözcüğün geçtiğine bakıyor, her yerde geçmesine değil;
   - kapsam listesi bir klasörü dışarıda bırakıyor.
3. **Belgenin kodun gerisinde kalması.** Ekran, uç ya da komut değişmiş, onu anlatan kural, uç belgesi (`cekirdek/kapi/uclar.md`) ya da yardım içeriği değişmemiş.
4. **Kopyalanıp ayrışmış kural ya da kod.** Aynı iş birkaç yerde ayrı ayrı yazılmış ve aralarında fark açılmış. Kural: bir iş tek yerde tanımlanır.
5. **"Yalnız disiplin" denen kuralın bugün çiğnenmesi.** Kontrol tablosunda "yalnız disiplindir" yazan bir madde koddan okunarak denetlenir.

## Nasıl okunur

- Her hafta bir kural dosyası ya da kontrol tablosunun birkaç satırı seçilir. Önce o hafta değişen koda dokunan kurallar seçilir, sonra en uzun süredir okunmayanlar.
- Önce kural okunur, sonra onu uygulayan kod ve onu koruyan test ya da tarama. Kuralın her cümlesi için "bunu ne garanti ediyor" sorusu sorulur.
- Bir tarama ya da kalıp okunurken, biçimleyicinin üretebileceği yazılışlar da düşünülür: satır sonu, ek boşluk, takma ad, başka uzantı, iç içe klasör.

## Bulgunun biçimi

Her bulgu şunları yazar:

- **Okuyarak bulundu** işareti.
- **Kanıt:** dosya ve satır. Yalnız "şurası şüpheli" denmez; kuralın cümlesi ve kodun ona uymayan satırı yan yana gösterilir.
- **Önem** (tarifin önem sırası): kural ve kod uyumsuzluğu orta, bayat belge düşük. Korunan bir kuralın yetki, veri ayrımı, ödeme, stok, vergi, yedek ya da gizli bilgi kuralı olması önemi değiştirmez; koruma kaybı bozma örneklemesinin işidir (kart 0422).
- **Ölçüm:** bugün bir ihlal var mı, yoksa yalnız koruma mı zayıf. Mümkünse ölçülür, ölçülmediyse "ölçülmedi" yazılır.

Bulgu, açık bir kartın metninde aynı dosya ve aynı sorun geçiyorsa o kartla eşleşir ve yeni kart açılmaz. Eşleşme raporda kartın numarasıyla yazılır.

## Sınırlar

- Denetçi kodu değiştirmez, testi çalıştırmak dışında hiçbir şey çalıştırmaz.
- Raporda gizli bilgi, kişisel veri ve sitelerin verisi yoktur. Hattın günlüğüne bulgunun ayrıntısı yazılmaz (karar 0249).
