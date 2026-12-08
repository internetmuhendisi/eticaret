-- Geri dönüş: geri alınabilir. İki yeni alan (varsayılanlı ve boş); eski kod ikisini de okumaz.
-- Kart 0461: sahip paneli çekirdeğin yönetici tablolarını paylaşır (yoneticiler.acilis_yolu, yonetici_oturumlari.en_gec_bitis).
ALTER TABLE "yonetici_oturumlari" ADD COLUMN "en_gec_bitis" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "yoneticiler" ADD COLUMN "acilis_yolu" text DEFAULT 'sunucu' NOT NULL;--> statement-breakpoint
ALTER TABLE "yoneticiler" ADD CONSTRAINT "yoneticiler_acilis_yolu" CHECK ("yoneticiler"."acilis_yolu" in ('davet', 'destek', 'sunucu'));