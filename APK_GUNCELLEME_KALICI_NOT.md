# Zikir Takip APK – kalıcı teknik not

## Mevcut kayıtlı GitHub secrets

Kullanıcı 12.12.2026 tarihinde Actions secrets sayfasında şu dört secret'ın zaten kayıtlı olduğunu doğruladı:
- ANDROID_KEYSTORE_BASE64
- ANDROID_KEYSTORE_PASSWORD
- ANDROID_KEY_ALIAS
- ANDROID_KEY_PASSWORD

Bunlar mevcut kalıcı release keystore içindir. Kullanıcıdan tekrar secret oluşturması veya yeni keystore üretmesi istenmemeli.

## Doğru tarihsel imza yöntemi

11.11.2026 commit'i `941162621c70b58c4116ba58e429f9b5255a82b2` bu dört secret'ı kullanıp `~/.android/zikir-release.jks` oluşturuyor ve `assembleRelease` ile imzalı APK üretiyordu.

Sonraki commit `251d4409b53b993b8c1753ae8f6c0298e409cfe4` bu yöntemi bırakıp `~/.android/debug.keystore` için Actions cache kullandı. 12 Aralık 2026 run `48987111144` loglarında cache miss ve cache path validation hatası görüldü. Debug keystore kalıcı değildi; build'ler arasında imza değişti.

## Güncel düzeltme (12.12.2026)

Workflow commit: `909d75f1f6c869af7d92f2e757e9592c561abc37`

- Workflow mevcut dört secret'ı kullanır.
- Debug keystore/cache kullanmaz.
- Release APK üretir (`assembleRelease`).
- versionCode'u Actions run_number ile artırır.
- appId'nin `com.fatihay16.zikirtakip.yeni` olduğunu doğrular.
- Üretilen APK'nın imzasını apksigner ile loglar.

## Sabit paket kimliği ve geçiş

ADB ile telefonda görülen paket: `com.fatihay16.zikirtakip.yeni`. Bu nedenle mevcut kimlik değiştirilmedi.

DİKKAT: Kullanıcının telefondaki mevcut .yeni APK'sı geçici debug imzasıyla kurulmuş olabilir. Yeni release APK doğrudan üstüne yüklenmeden önce telefondaki mevcut APK sertifikası ile release keystore sertifikası karşılaştırılmalı. İmza farklıysa Android güncellemeyi reddeder. Bu durumda uygulama kaldırılmadan önce veri aktarımı ve ham WebView yedeğinin yeni APK'da doğrulanması şarttır.

## Veri koruma

Kullanıcının elinde:
- zikir-tam-yedek.tar
- zikir-tam-yedek-GUVENLI-KOPYA.tar
- zikir-verileri.tar

Bu dosyalar saklanmalı. Eski APK silinmemeli, veriler temizlenmemeli.

## Yedekleme

HTML `<a download>` yöntemi Android Capacitor WebView'de gerçek dosya kaydı yapmıyor. Native Filesystem + Share veya ACTION_CREATE_DOCUMENT akışı eklenmeli.
