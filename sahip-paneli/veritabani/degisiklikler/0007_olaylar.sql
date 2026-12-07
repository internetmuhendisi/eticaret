-- Geri dönüş: geri alınabilir. Olay notlarının tabloları ve korumaları (kart 0441); yeni tablolar ve işlev, eski kod onları okumaz.
CREATE TABLE "olay_haberleri" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"olay" uuid NOT NULL,
	"tur" text NOT NULL,
	"kanal" text NOT NULL,
	"an" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "olay_haberleri_tur" CHECK ("olay_haberleri"."tur" in ('acilis', 'guncelleme', 'kapanis')),
	CONSTRAINT "olay_haberleri_kanal" CHECK ("olay_haberleri"."kanal" in ('panel-ve-eposta', 'eposta'))
);
--> statement-breakpoint
CREATE TABLE "olay_uyarilari" (
	"olay" uuid NOT NULL,
	"uyari" uuid,
	"kontrol" text NOT NULL,
	"yer" text NOT NULL,
	"ilk_neden" text NOT NULL,
	"acilma" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "olaylar" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"baslik" text NOT NULL,
	"tur" text NOT NULL,
	"onem" text NOT NULL,
	"siteler" text[] DEFAULT '{}'::text[] NOT NULL,
	"anahtar" text,
	"acan" text NOT NULL,
	"baslangic" timestamp with time zone,
	"fark" timestamp with time zone DEFAULT now() NOT NULL,
	"durma" timestamp with time zone,
	"kapanma" timestamp with time zone,
	"adimlar" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"ne_oldu" text,
	"neden" text,
	"yapilanlar" text,
	"etkisi" text,
	"acilan_kartlar" text,
	"surum" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "olaylar_tur" CHECK ("olaylar"."tur" in ('site-erisilemez', 'yedek-prova', 'hata-artisi', 'satis-durdu', 'sunucu-kaynagi', 'koruma', 'gizli-bilgi', 'ana-sunucu')),
	CONSTRAINT "olaylar_onem" CHECK ("olaylar"."onem" in ('kritik', 'yuksek', 'dusuk')),
	CONSTRAINT "olaylar_acan" CHECK ("olaylar"."acan" in ('bekci', 'elle')),
	CONSTRAINT "olaylar_kapanis_notu" CHECK ("olaylar"."kapanma" is null or ("olaylar"."ne_oldu" is not null and "olaylar"."neden" is not null and "olaylar"."yapilanlar" is not null and "olaylar"."etkisi" is not null and "olaylar"."acilan_kartlar" is not null))
);
--> statement-breakpoint
ALTER TABLE "olay_haberleri" ADD CONSTRAINT "olay_haberleri_olay_olaylar_kimlik_fk" FOREIGN KEY ("olay") REFERENCES "public"."olaylar"("kimlik") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "olay_uyarilari" ADD CONSTRAINT "olay_uyarilari_olay_olaylar_kimlik_fk" FOREIGN KEY ("olay") REFERENCES "public"."olaylar"("kimlik") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "olay_uyarilari" ADD CONSTRAINT "olay_uyarilari_uyari_bekci_uyarilari_kimlik_fk" FOREIGN KEY ("uyari") REFERENCES "public"."bekci_uyarilari"("kimlik") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "olay_haberleri_olay" ON "olay_haberleri" USING btree ("olay","an");--> statement-breakpoint
CREATE UNIQUE INDEX "olay_uyarilari_uyari" ON "olay_uyarilari" USING btree ("uyari");--> statement-breakpoint
CREATE INDEX "olay_uyarilari_olay" ON "olay_uyarilari" USING btree ("olay");--> statement-breakpoint
CREATE UNIQUE INDEX "olaylar_acik_anahtar" ON "olaylar" USING btree ("anahtar") WHERE "olaylar"."kapanma" is null and "olaylar"."anahtar" is not null;--> statement-breakpoint
CREATE INDEX "olaylar_acik" ON "olaylar" USING btree ("fark") WHERE "olaylar"."kapanma" is null;--> statement-breakpoint
CREATE INDEX "olaylar_kapanma" ON "olaylar" USING btree ("kapanma");--> statement-breakpoint
-- Olay notları silinmez, kapanmış olay değişmez (tarif planlar/olay-ani.md). Haberin ve uyarı bağının kaydı silinmez;
-- uyarının kimliği bekçinin temizliğinde boşalır (ON DELETE SET NULL), bağın kopyası kalır.
CREATE FUNCTION "olay_korumasi"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND TG_TABLE_NAME = 'olaylar' THEN
    IF OLD."kapanma" IS NOT NULL THEN
      RAISE EXCEPTION 'kapanmis olay degismez: %', OLD."kimlik" USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION '% kaydi silinmez', TG_TABLE_NAME USING ERRCODE = 'check_violation';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "olaylar_korumasi" BEFORE UPDATE OR DELETE ON "olaylar" FOR EACH ROW EXECUTE FUNCTION "olay_korumasi"();--> statement-breakpoint
CREATE TRIGGER "olaylar_bosaltma" BEFORE TRUNCATE ON "olaylar" FOR EACH STATEMENT EXECUTE FUNCTION "olay_korumasi"();--> statement-breakpoint
CREATE TRIGGER "olay_haberleri_korumasi" BEFORE DELETE ON "olay_haberleri" FOR EACH ROW EXECUTE FUNCTION "olay_korumasi"();--> statement-breakpoint
CREATE TRIGGER "olay_haberleri_bosaltma" BEFORE TRUNCATE ON "olay_haberleri" FOR EACH STATEMENT EXECUTE FUNCTION "olay_korumasi"();--> statement-breakpoint
CREATE TRIGGER "olay_uyarilari_korumasi" BEFORE DELETE ON "olay_uyarilari" FOR EACH ROW EXECUTE FUNCTION "olay_korumasi"();--> statement-breakpoint
CREATE TRIGGER "olay_uyarilari_bosaltma" BEFORE TRUNCATE ON "olay_uyarilari" FOR EACH STATEMENT EXECUTE FUNCTION "olay_korumasi"();
