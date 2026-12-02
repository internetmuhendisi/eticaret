// Sahip panelinin ara katmanı (kart 0398). Kapı (/kapi) ve Next.js'in kendi dosyaları dışındaki her adres panelin
// sayfasıdır: girişsiz istek giriş sayfasına yönlenir (kapi/korumasi.ts). Veritabanına ulaşılamazsa panel açılmaz.
// Her yanıt arama motorlarına kapalıdır.
import { type NextRequest, NextResponse } from "next/server";
import { hatayiKaydet } from "../cekirdek/izleme/hata-katmani";
import { sahipYoklamasi } from "./kapi/korumasi";

export const config = {
  matcher: ["/((?!kapi/|kapi$|_next/).*)"],
};

const aramaMotoru = "noindex, nofollow";

export async function proxy(istek: NextRequest) {
  const yanit = await yonlendir(istek);
  yanit.headers.set("X-Robots-Tag", aramaMotoru);
  return yanit;
}

async function yonlendir(istek: NextRequest): Promise<NextResponse> {
  // Site ikonu yoktur: tarayıcının kendiliğinden istediği adres gövdesiz 404 alır.
  if (istek.nextUrl.pathname === "/favicon.ico") return new NextResponse(null, { status: 404 });
  // Arama motorlarına bütün site kapalıdır. Adres dosyası yazılmaz: kapı dışında adres olmaz (rol-uc-erisimi.test.ts).
  if (istek.nextUrl.pathname === "/robots.txt") {
    return new NextResponse("User-agent: *\nDisallow: /\n", {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  // Sayfa POST kabul etmez: kodu yüklenmeden gönderilen form (kart 0057) temiz açılır, şifre yeniden gönderilmez.
  if (istek.method !== "GET" && istek.method !== "HEAD") {
    return NextResponse.redirect(new URL(istek.nextUrl.pathname, istek.url), 303);
  }
  try {
    const { yonlendir, cerezler } = await sahipYoklamasi(istek);
    const yanit =
      yonlendir === null
        ? NextResponse.next()
        : NextResponse.redirect(new URL(yonlendir, istek.url), 307);
    for (const cerez of cerezler) yanit.headers.append("Set-Cookie", cerez);
    return yanit;
  } catch (hata) {
    hatayiKaydet(hata, { kaynak: "sahip-korumasi" });
    return new NextResponse(null, { status: 503, headers: { "Retry-After": "30" } });
  }
}
