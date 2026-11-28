-- Geri dönüş: geri alınabilir. Eski kod yeni alanları, "demo" bildirimini ve sınırlı rollerin demo.gor iznini kullanmaz; hepsi yerinde kalır.
-- Kart 0348: Demolar ekranı (karar 0209). İçe aktarmanın aşaması, görsel ilerlemesi ve özeti; yalnız panelde görünen "demo" bildirimi; sınırlı roller Demolar ekranını görür (karar 0204).
ALTER TABLE "panel_bildirimleri" DROP CONSTRAINT "panel_bildirimleri_bildirim";--> statement-breakpoint
ALTER TABLE "demo_ice_aktarmalari" ADD COLUMN "asama" text;--> statement-breakpoint
ALTER TABLE "demo_ice_aktarmalari" ADD COLUMN "gorsel_kaydedilen" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "demo_ice_aktarmalari" ADD COLUMN "gorsel_toplam" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "demo_ice_aktarmalari" ADD COLUMN "ozet" jsonb;--> statement-breakpoint
ALTER TABLE "demo_ice_aktarmalari" ADD CONSTRAINT "demo_ice_aktarmalari_asama" CHECK ("demo_ice_aktarmalari"."asama" is null or "demo_ice_aktarmalari"."asama" in ('gorseller', 'yaziliyor'));--> statement-breakpoint
ALTER TABLE "panel_bildirimleri" ADD CONSTRAINT "panel_bildirimleri_bildirim" CHECK ("panel_bildirimleri"."bildirim" in ('yeni-siparis', 'havale-bildirimi', 'iade-talebi', 'iptal', 'stok', 'yorum', 'kartla-odeme-uyusmazligi', 'bekleyen-iade', 'demo'));--> statement-breakpoint
INSERT INTO "rol_izinleri" ("rol_kimligi", "izin") SELECT "kimlik", 'demo.gor' FROM "roller" WHERE "kod" = 'gorevli';--> statement-breakpoint
INSERT INTO "rol_izinleri" ("rol_kimligi", "izin") SELECT "kimlik", 'demo.gor' FROM "roller" WHERE "kod" = 'siparis-gorevlisi';--> statement-breakpoint
INSERT INTO "rol_izinleri" ("rol_kimligi", "izin") SELECT "kimlik", 'demo.gor' FROM "roller" WHERE "kod" = 'icerik-editoru';
