-- Geri dönüş: geri alınabilir. Eski kod iki tabloyu ve onay satırının yeni alanını okumaz ve yazmaz; yerinde kalırlar, silinmez. Eski kod yasal metni koddaki şablondan okur.
CREATE TABLE "yasal_metin_kopyalari" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"surum_kimligi" uuid NOT NULL,
	"ozet" text NOT NULL,
	"html" text NOT NULL,
	"zaman" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "yasal_metin_surumleri" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"metin" text NOT NULL,
	"sira" integer NOT NULL,
	"sablon" text NOT NULL,
	"kaynak" text NOT NULL,
	"sablon_surumu" text,
	"not" text,
	"zaman" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "yasal_metin_surumleri_sira_pozitif" CHECK ("yasal_metin_surumleri"."sira" > 0),
	CONSTRAINT "yasal_metin_surumleri_kaynak" CHECK ("yasal_metin_surumleri"."kaynak" in ('sablon', 'magaza')),
	CONSTRAINT "yasal_metin_surumleri_sablon_surumu" CHECK (("yasal_metin_surumleri"."kaynak" = 'sablon') = ("yasal_metin_surumleri"."sablon_surumu" is not null))
);
--> statement-breakpoint
ALTER TABLE "musteri_onaylari" ADD COLUMN "metin_kopyasi" uuid;--> statement-breakpoint
ALTER TABLE "yasal_metin_kopyalari" ADD CONSTRAINT "yasal_metin_kopyalari_surum_kimligi_yasal_metin_surumleri_kimlik_fk" FOREIGN KEY ("surum_kimligi") REFERENCES "public"."yasal_metin_surumleri"("kimlik") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "yasal_metin_kopyalari_ozet" ON "yasal_metin_kopyalari" USING btree ("surum_kimligi","ozet");--> statement-breakpoint
CREATE UNIQUE INDEX "yasal_metin_surumleri_sira" ON "yasal_metin_surumleri" USING btree ("metin","sira");--> statement-breakpoint
ALTER TABLE "musteri_onaylari" ADD CONSTRAINT "musteri_onaylari_metin_kopyasi_yasal_metin_kopyalari_kimlik_fk" FOREIGN KEY ("metin_kopyasi") REFERENCES "public"."yasal_metin_kopyalari"("kimlik") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE FUNCTION "yasal_metinler_degistirilemez"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'yasal metin surumleri ve kopyalari sonradan degistirilemez' USING ERRCODE = 'restrict_violation';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "yasal_metin_surumleri_degistirilemez" BEFORE UPDATE OR DELETE OR TRUNCATE ON "yasal_metin_surumleri" FOR EACH STATEMENT EXECUTE FUNCTION "yasal_metinler_degistirilemez"();--> statement-breakpoint
CREATE TRIGGER "yasal_metin_kopyalari_degistirilemez" BEFORE UPDATE OR DELETE OR TRUNCATE ON "yasal_metin_kopyalari" FOR EACH STATEMENT EXECUTE FUNCTION "yasal_metinler_degistirilemez"();