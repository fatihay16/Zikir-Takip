# Zikir Takip Android APK – kalıcı güncelleme notu

Bu dosya, APK güncelleme sorununun tekrar yaşanmaması için proje içinde tutulur.

## Sabit kimlik

- Kalıcı applicationId: `com.fatihay16.zikirtakip.yeni`
- `capacitor.config.json` içindeki `appId` kesinlikle değiştirilmemeli.
- Eski `com.fatihay16.zikirtakip` kimliğine dönülmemeli. Telefonda ADB ile doğrulanan kurulu paket `.yeni` kimliğidir.

## Asıl hata

12 Aralık 2026 tarihli Android Actions run `48987111144` günlüklerinde:
- `Cache not found for input keys: zikir-takip-android-debug-keystore-v1`
- İş bitiminde `Path Validation Error: Path(s) specified in the action for caching do(es) not exist`

Workflow, `~/.android/debug.keystore` dosyasını oluşturmadan cache'lemeye çalışıyordu. Runner'lar farklı geçici debug anahtarları kullandığı için APK sertifikaları değişti. Android, aynı packageId olsa bile farklı sertifikayla imzalanmış APK'yı güncelleme olarak kabul etmez.

## Kalıcı çözüm

- `.github/workflows/android-apk.yml` artık cache kullanmaz.
- Sabit debug keystore, `ANDROID_DEBUG_KEYSTORE_BASE64` adlı GitHub Actions secret'ından alınır.
- Her build aynı `~/.android/debug.keystore` dosyasını kullanır.
- APK `assembleDebug` ile üretilir; böylece `run-as` ile kontrollü veri kurtarma/taşıma mümkün kalır.
- `versionCode`, GitHub Actions `run_number` değerinden otomatik artırılır.
- Workflow beklenmeyen `appId` görürse derlemeyi durdurur.
- Kalıcı imza anahtarının SHA-1 parmak izi: `92:B7:A4:55:A7:20:32:2F:CB:67:C3:0C:47:B9:01:B6:BB:05:55:29`

## Tek seferlik GitHub secret kurulumu

1. Verilen `zikir-takip-debug.keystore` dosyasını güvenli yerde sakla.
2. Aynı klasördeki `BASE64_KOPYALA.bat` dosyasını çalıştır; anahtar Base64 olarak panoya kopyalanır.
3. GitHub `fatihay16/Zikir-Takip` → Settings → Secrets and variables → Actions → New repository secret.
4. Secret adı: `ANDROID_DEBUG_KEYSTORE_BASE64`
5. Secret değeri: panodaki metin.
6. Bundan sonra Actions → Android APK → Run workflow ile derlemeyi başlat.

Keystore dosyası repoya kesinlikle commit edilmemeli veya herkese açık paylaşılmamalı. Keystore kaybolursa aynı imza ile güncelleme yapılamaz.

## Mevcut telefondaki kurulum için önemli geçiş

Telefonda kurulu `com.fatihay16.zikirtakip.yeni` uygulaması, önceki geçici Actions debug sertifikalarından biriyle imzalı. Yeni sabit anahtarla imzalanan ilk APK doğrudan üstüne kurulamaz. İlk geçişte:
- Eski APK ve WebView verileri bilgisayarda saklanmalı.
- Mevcut `zikir-verileri.tar` arşivindeki Local Storage ve IndexedDB dosyaları yeni uygulamaya geri yüklenmeli.
- Ancak yedek doğrulandıktan sonra eski paket kaldırılıp sabit imzalı APK kurulmalı.
- Bu ilk geçişten sonra aynı appId + aynı keystore + artan versionCode ile normal APK güncellemeleri çalışmalı.

**Yasaklar:** appId değiştirme; keystore'u yenileme; cache'e güvenerek imza üretme; kullanıcıya yedeği doğrulamadan eski APK'yı sildirme.

## Yedekleme

Mevcut JS `<a download>` yöntemi Android Capacitor WebView'de dosyayı gerçekten kaydetmiyor. Bu nedenle ayrıca Capacitor Filesystem + Share / Android belge kaydetme akışıyla düzeltilmeli. Kullanıcıda ham WebView yedeği var; bu yedek kaybedilmemeli.
