// =====================================================================
// PaceQR · Bağlantı ayarları (tek yer)
//
// İki alan BOŞ ise ekranlar eskisi gibi DEMO modunda çalışır: veri yalnızca
// bu tarayıcıda tutulur (localStorage), internet bağlantısı gerekmez.
//
// Supabase hesabı açtıktan sonra Project Settings > API (ya da "API Keys")
// sayfasındaki iki bilgiyi aşağıya yapıştırın; iki ekran da canlı moda geçer.
// =====================================================================
window.AKILLIMASA_AYAR = {
  supabaseUrl: "https://tbepixkoykuhodztfelw.supabase.co",   // örnek: "https://abcdefghijkl.supabase.co"
  anahtar: "sb_publishable_dqQzpQlWjPvNdPtXrw28-w_s-GHE-Ze",       // "Publishable key" (sb_publishable_...) ya da eski adıyla "anon public" key
  isletme: "cinaralti", // QR bağlantısında ?isletme= yoksa kullanılacak işletme
  googlePlaceId: "",   // yalnızca demo modu için; canlıda Supabase > isletmeler.google_place_id kullanılır

  // TEST ORTAMI (isteğe bağlı): denemeler gerçek restoranın verisine karışmasın diye
  // ikinci, ayrı bir ücretsiz Supabase projesi. Bağlantının sonuna ?ortam=test
  // (ya da &ortam=test) eklenince aşağıdaki bilgiler kullanılır. Boşsa test
  // bağlantısı demo modunda açılır, gerçek veriye asla dokunmaz.
  test: {
    supabaseUrl: "",
    anahtar: ""
  }
};
(function (A) {
  if (/(^|[?&;])ortam=test\b/.test(location.search)) {
    A.ortam = "test";
    A.supabaseUrl = A.test.supabaseUrl;
    A.anahtar = A.test.anahtar;
  } else A.ortam = "canli";
})(window.AKILLIMASA_AYAR);
