-- Geri dönüş: geri alınabilir. Eski kod (0.100.0) olay_haberleri tablosuna satır yazmaz (haberiKaydet çağrılmıyordu), yeni alanları ve haber_alicilari tablosunu okumaz; genişleyen e-posta türü denetimi yeni hâlinde kalır.
-- Kart 0442 (karar 0253, 0258): mağaza sahibine olay haberinin yeri, konusu, metni, panel satırının durumu ve e-postayı gönderen; sitelerin haber alıcıları.
CREATE TABLE "haber_alicilari" (
	"yer" text PRIMARY KEY NOT NULL,
	"alicilar" jsonb NOT NULL,
	"an" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sahip_epostalari" DROP CONSTRAINT "sahip_epostalari_tur";--> statement-breakpoint
ALTER TABLE "olay_haberleri" ADD COLUMN "yer" text NOT NULL;--> statement-breakpoint
ALTER TABLE "olay_haberleri" ADD COLUMN "konu" text NOT NULL;--> statement-breakpoint
ALTER TABLE "olay_haberleri" ADD COLUMN "metin" text NOT NULL;--> statement-breakpoint
ALTER TABLE "olay_haberleri" ADD COLUMN "panel" text NOT NULL;--> statement-breakpoint
ALTER TABLE "olay_haberleri" ADD COLUMN "eposta" text NOT NULL;--> statement-breakpoint
CREATE INDEX "olay_haberleri_bekleyen" ON "olay_haberleri" USING btree ("yer") WHERE "olay_haberleri"."panel" = 'bekliyor';--> statement-breakpoint
ALTER TABLE "olay_haberleri" ADD CONSTRAINT "olay_haberleri_panel" CHECK ("olay_haberleri"."panel" in ('yazildi', 'bekliyor', 'yok'));--> statement-breakpoint
ALTER TABLE "olay_haberleri" ADD CONSTRAINT "olay_haberleri_eposta" CHECK ("olay_haberleri"."eposta" in ('site', 'sahip-paneli'));--> statement-breakpoint
ALTER TABLE "sahip_epostalari" ADD CONSTRAINT "sahip_epostalari_tur" CHECK ("sahip_epostalari"."tur" in ('uyari-acilis', 'uyari-kapanis', 'denetim', 'olay-haberi'));