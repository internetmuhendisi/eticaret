// Sürüm notunun çizimi (kart 0402, karar 0243): paragraf, girintili liste, kalın ve kod; HTML yazı kalır.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { bloklaraAyir, NotMetni } from "../not-metni";

describe("not metni", () => {
  it("üç düzeyli liste ve devam satırı", () => {
    const bloklar = bloklaraAyir(
      "Giriş\nsatırı.\n\n- bir\n  - iki\n    - üç\n  devam\n- dört\n\nSon.",
    );
    expect(bloklar.map((b) => b.tur)).toEqual(["paragraf", "liste", "paragraf"]);
    const liste = bloklar[1];
    if (liste?.tur !== "liste") throw new Error("liste yok");
    expect(liste.maddeler.map((m) => m.metin)).toEqual(["bir", "dört"]);
    expect(liste.maddeler[0]?.altlar[0]?.metin).toBe("iki");
    expect(liste.maddeler[0]?.altlar[0]?.altlar[0]?.metin).toBe("üç devam");
    expect(bloklar[0]).toMatchObject({ metin: "Giriş satırı." });
  });

  it("kalın, kod; HTML ve kapanmayan işaret yazı olarak", () => {
    const html = renderToStaticMarkup(
      <NotMetni metin={"**Kalın:** `0001_bir` ve <script>x</script> **açık"} />,
    );
    expect(html).toContain("<strong>Kalın:</strong>");
    expect(html).toContain('<code class="font-kod">0001_bir</code>');
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("**açık");
  });
});
