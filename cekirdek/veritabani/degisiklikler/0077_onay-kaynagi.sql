-- Geri dönüş: geri alınabilir. Eski kod onay satırının iki yeni alanını okumaz ve yazmaz (boş kalır); iki denetim boş alanı kabul eder.
ALTER TABLE "musteri_onaylari" ADD COLUMN "kaynak" text;--> statement-breakpoint
ALTER TABLE "musteri_onaylari" ADD COLUMN "odeme_oturumu" uuid;--> statement-breakpoint
ALTER TABLE "musteri_onaylari" ADD CONSTRAINT "musteri_onaylari_kaynak" CHECK ("musteri_onaylari"."kaynak" is null or "musteri_onaylari"."kaynak" in ('kayit', 'odeme', 'hesabim'));--> statement-breakpoint
ALTER TABLE "musteri_onaylari" ADD CONSTRAINT "musteri_onaylari_odeme_oturumu" CHECK ("musteri_onaylari"."odeme_oturumu" is null or "musteri_onaylari"."kaynak" = 'odeme');