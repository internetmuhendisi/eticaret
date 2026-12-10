-- Geri dönüş: geri alınabilir. Boş yeni alanlar; eski kod okumaz. Sabit sayfanın açıklamasına eklenen 320 harf sınırı eski sınırdan (300) geniştir.
-- Kart 0470 (karar 0266): kayıtların arama motoru başlığı ve açıklaması; boşsa vitrin kalıptan üretir. Sabit sayfanın açıklaması kendi aciklama alanıdır.
ALTER TABLE "etiketler" ADD COLUMN "arama_basligi" text;--> statement-breakpoint
ALTER TABLE "etiketler" ADD COLUMN "arama_aciklamasi" text;--> statement-breakpoint
ALTER TABLE "blog_yazilari" ADD COLUMN "arama_basligi" text;--> statement-breakpoint
ALTER TABLE "blog_yazilari" ADD COLUMN "arama_aciklamasi" text;--> statement-breakpoint
ALTER TABLE "sabit_sayfalar" ADD COLUMN "arama_basligi" text;--> statement-breakpoint
ALTER TABLE "kategoriler" ADD COLUMN "arama_basligi" text;--> statement-breakpoint
ALTER TABLE "kategoriler" ADD COLUMN "arama_aciklamasi" text;--> statement-breakpoint
ALTER TABLE "markalar" ADD COLUMN "arama_basligi" text;--> statement-breakpoint
ALTER TABLE "markalar" ADD COLUMN "arama_aciklamasi" text;--> statement-breakpoint
ALTER TABLE "urunler" ADD COLUMN "arama_basligi" text;--> statement-breakpoint
ALTER TABLE "urunler" ADD COLUMN "arama_aciklamasi" text;--> statement-breakpoint
ALTER TABLE "etiketler" ADD CONSTRAINT "etiketler_arama_basligi" CHECK ("etiketler"."arama_basligi" is null or char_length("etiketler"."arama_basligi") <= 120);--> statement-breakpoint
ALTER TABLE "etiketler" ADD CONSTRAINT "etiketler_arama_aciklamasi" CHECK ("etiketler"."arama_aciklamasi" is null or char_length("etiketler"."arama_aciklamasi") <= 320);--> statement-breakpoint
ALTER TABLE "blog_yazilari" ADD CONSTRAINT "blog_yazilari_arama_basligi" CHECK ("blog_yazilari"."arama_basligi" is null or char_length("blog_yazilari"."arama_basligi") <= 120);--> statement-breakpoint
ALTER TABLE "blog_yazilari" ADD CONSTRAINT "blog_yazilari_arama_aciklamasi" CHECK ("blog_yazilari"."arama_aciklamasi" is null or char_length("blog_yazilari"."arama_aciklamasi") <= 320);--> statement-breakpoint
ALTER TABLE "sabit_sayfalar" ADD CONSTRAINT "sabit_sayfalar_arama_basligi" CHECK ("sabit_sayfalar"."arama_basligi" is null or char_length("sabit_sayfalar"."arama_basligi") <= 120);--> statement-breakpoint
ALTER TABLE "sabit_sayfalar" ADD CONSTRAINT "sabit_sayfalar_arama_aciklamasi" CHECK ("sabit_sayfalar"."aciklama" is null or char_length("sabit_sayfalar"."aciklama") <= 320);--> statement-breakpoint
ALTER TABLE "kategoriler" ADD CONSTRAINT "kategoriler_arama_basligi" CHECK ("kategoriler"."arama_basligi" is null or char_length("kategoriler"."arama_basligi") <= 120);--> statement-breakpoint
ALTER TABLE "kategoriler" ADD CONSTRAINT "kategoriler_arama_aciklamasi" CHECK ("kategoriler"."arama_aciklamasi" is null or char_length("kategoriler"."arama_aciklamasi") <= 320);--> statement-breakpoint
ALTER TABLE "markalar" ADD CONSTRAINT "markalar_arama_basligi" CHECK ("markalar"."arama_basligi" is null or char_length("markalar"."arama_basligi") <= 120);--> statement-breakpoint
ALTER TABLE "markalar" ADD CONSTRAINT "markalar_arama_aciklamasi" CHECK ("markalar"."arama_aciklamasi" is null or char_length("markalar"."arama_aciklamasi") <= 320);--> statement-breakpoint
ALTER TABLE "urunler" ADD CONSTRAINT "urunler_arama_basligi" CHECK ("urunler"."arama_basligi" is null or char_length("urunler"."arama_basligi") <= 120);--> statement-breakpoint
ALTER TABLE "urunler" ADD CONSTRAINT "urunler_arama_aciklamasi" CHECK ("urunler"."arama_aciklamasi" is null or char_length("urunler"."arama_aciklamasi") <= 320);