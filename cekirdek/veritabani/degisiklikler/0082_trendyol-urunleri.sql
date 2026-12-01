-- Geri dönüş: geri alınabilir. Yeni tablolar (kart 0387) ve panel bildiriminin yeni türü: eski kod okumaz ve yazmaz; geri dönerken tablolar kalabilir. Bildirim denetimi geri alınırsa önce "trendyol-ret" satırları silinmelidir.
CREATE TABLE "trendyol_urun_degisiklikleri" (
	"urun_kimligi" uuid PRIMARY KEY NOT NULL,
	"zaman" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trendyol_urunleri" (
	"urun_kimligi" uuid PRIMARY KEY NOT NULL,
	"durum" text NOT NULL,
	"islem" text,
	"istek_zamani" timestamp with time zone,
	"toplu_istek" text,
	"toplu_istek_zamani" timestamp with time zone,
	"nedenler" text[] DEFAULT '{}'::text[] NOT NULL,
	"kalemler" text DEFAULT '[]' NOT NULL,
	"icerik_ozeti" text,
	"olusturuldu" boolean DEFAULT false NOT NULL,
	"icerik_kimligi" integer,
	"adres" text,
	"son_esitleme_zamani" timestamp with time zone,
	"durum_zamani" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trendyol_urunleri_durum" CHECK ("trendyol_urunleri"."durum" in ('gonderiliyor', 'onay-bekliyor', 'satista', 'reddedildi', 'esitleme-hatasi', 'satistan-kaldirildi')),
	CONSTRAINT "trendyol_urunleri_islem" CHECK ("trendyol_urunleri"."islem" is null or "trendyol_urunleri"."islem" in ('gonder', 'kaldir'))
);
--> statement-breakpoint
ALTER TABLE "panel_bildirimleri" DROP CONSTRAINT "panel_bildirimleri_bildirim";--> statement-breakpoint
ALTER TABLE "trendyol_urunleri" ADD CONSTRAINT "trendyol_urunleri_urun_kimligi_urunler_kimlik_fk" FOREIGN KEY ("urun_kimligi") REFERENCES "public"."urunler"("kimlik") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "trendyol_urunleri_durum_dizini" ON "trendyol_urunleri" USING btree ("durum");--> statement-breakpoint
CREATE INDEX "trendyol_urunleri_islem_dizini" ON "trendyol_urunleri" USING btree ("istek_zamani") WHERE "trendyol_urunleri"."islem" is not null;--> statement-breakpoint
CREATE INDEX "trendyol_urunleri_toplu_istek" ON "trendyol_urunleri" USING btree ("toplu_istek") WHERE "trendyol_urunleri"."toplu_istek" is not null;--> statement-breakpoint
ALTER TABLE "panel_bildirimleri" ADD CONSTRAINT "panel_bildirimleri_bildirim" CHECK ("panel_bildirimleri"."bildirim" in ('yeni-siparis', 'havale-bildirimi', 'iade-talebi', 'iptal', 'stok', 'yorum', 'kartla-odeme-uyusmazligi', 'bekleyen-iade', 'hatali-is', 'demo', 'trendyol-ret'));