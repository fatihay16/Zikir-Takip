const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const backup = path.join(root, "zikir-tam-yedek-GUVENLI-KOPYA.tar");
if (!fs.existsSync(backup)) throw new Error("Ham Zikir yedeği depoda bulunamadı.");

const assets = path.join(root, "android", "app", "src", "main", "assets", "public");
fs.mkdirSync(assets, { recursive: true });
fs.copyFileSync(backup, path.join(assets, "zikir-kurtarma.tar"));

const packageName = "com.fatihay16.zikirtakip.yeni";
const javaDir = path.join(root, "android", "app", "src", "main", "java", ...packageName.split("."));
fs.mkdirSync(javaDir, { recursive: true });
const java = `package ${packageName};

import android.os.Bundle;
import android.util.Log;
import com.getcapacitor.BridgeActivity;
import java.io.*;

public class MainActivity extends BridgeActivity {
    private static final String TAG = "ZikirRestore";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        restoreOriginalWebViewDataOnce();
        super.onCreate(savedInstanceState);
    }

    // getDataDir() API 24'te geldiği için eski Android'lerde files dizininin
    // üst klasörünü kullanıyoruz.
    private File appDataDir() {
        return getFilesDir().getParentFile();
    }

    // WebView ilk açılışta boş LOG/LOCK/CURRENT dosyaları oluşturabilir.
    // Bunları gerçek kullanıcı verisi sanıp yedeği atlamamak için yalnızca
    // dolu LevelDB veri dosyalarını mevcut kayıt kabul ediyoruz.
    private boolean hasMeaningfulDatabaseFiles(File dir) {
        if (!dir.exists()) return false;
        File[] list = dir.listFiles();
        if (list == null) return false;
        for (File f : list) {
            if (f.isDirectory()) {
                if (hasMeaningfulDatabaseFiles(f)) return true;
            } else {
                String n = f.getName();
                if ((n.endsWith(".ldb") && f.length() > 512)
                        || (n.matches("[0-9]+\\.log") && f.length() > 1024)) {
                    return true;
                }
            }
        }
        return false;
    }

    private int readBlock(InputStream in, byte[] block) throws IOException {
        int total = 0;
        while (total < block.length) {
            int n = in.read(block, total, block.length - total);
            if (n < 0) break;
            total += n;
        }
        return total;
    }

    private long parseOctal(byte[] header, int offset, int length) throws IOException {
        long value = 0;
        boolean seen = false;
        for (int i = offset; i < offset + length; i++) {
            int c = header[i] & 255;
            if (c == 0 || c == 32) {
                if (seen) break;
                continue;
            }
            if (c < '0' || c > '7') throw new IOException("Geçersiz TAR boyutu");
            seen = true;
            value = (value * 8) + (c - '0');
        }
        return value;
    }

    private void copyEntry(InputStream in, File out, long size) throws IOException {
        File parent = out.getParentFile();
        if (parent != null && !parent.exists() && !parent.mkdirs() && !parent.exists())
            throw new IOException("Klasör oluşturulamadı: " + parent);
        try (OutputStream os = new BufferedOutputStream(new FileOutputStream(out))) {
            byte[] buffer = new byte[32768];
            long remaining = size;
            while (remaining > 0) {
                int n = in.read(buffer, 0, (int)Math.min(buffer.length, remaining));
                if (n < 0) throw new EOFException("TAR dosyası eksik");
                os.write(buffer, 0, n);
                remaining -= n;
            }
        }
    }

    private void skipFully(InputStream in, long count) throws IOException {
        while (count > 0) {
            long skipped = in.skip(count);
            if (skipped <= 0) {
                if (in.read() < 0) throw new EOFException("TAR sonu beklenenden erken");
                skipped = 1;
            }
            count -= skipped;
        }
    }

    private void restoreOriginalWebViewDataOnce() {
        File data = appDataDir();
        File marker = new File(getFilesDir(), ".zikir_raw_backup_restored");
        if (marker.exists()) return;

        File profile = new File(data, "app_webview/Default/IndexedDB");
        File local = new File(data, "app_webview/Default/Local Storage/leveldb");
        if (hasMeaningfulDatabaseFiles(profile) || hasMeaningfulDatabaseFiles(local)) {
            Log.i(TAG, "Gerçek WebView kayıtları bulundu; mevcut kullanıcı verisi korundu.");
            return;
        }
        Log.i(TAG, "Boş WebView deposu algılandı; gömülü zikir yedeği kuruluyor.");

        int restored = 0;
        try (InputStream in = new BufferedInputStream(getAssets().open("public/zikir-kurtarma.tar"))) {
            byte[] header = new byte[512];
            while (true) {
                int got = readBlock(in, header);
                if (got == 0) break;
                if (got != 512) throw new EOFException("TAR başlığı eksik");

                boolean empty = true;
                for (byte b : header) if (b != 0) { empty = false; break; }
                if (empty) break;

                String name = new String(header, 0, 100, "UTF-8").trim();
                String prefix = new String(header, 345, 155, "UTF-8").trim();
                if (prefix.length() > 0) name = prefix + "/" + name;
                while (name.startsWith("./")) name = name.substring(2);

                long size = parseOctal(header, 124, 12);
                int type = header[156] & 255;
                boolean regular = type == 0 || type == '0';
                boolean allowed = name.startsWith("app_webview/")
                        || name.startsWith("shared_prefs/") || name.startsWith("files/");
                String base = name.substring(name.lastIndexOf('/') + 1);
                boolean lockFile = "LOCK".equals(base) || "webview_data.lock".equals(base);

                if (regular && allowed && !lockFile) {
                    File out = new File(data, name);
                    String dataRoot = data.getCanonicalPath() + File.separator;
                    if (!out.getCanonicalPath().startsWith(dataRoot))
                        throw new IOException("Güvensiz yedek yolu");
                    copyEntry(in, out, size);
                    restored++;
                } else {
                    skipFully(in, size);
                }

                long padding = (512 - (size % 512)) % 512;
                skipFully(in, padding);
            }

            if (restored == 0) throw new IOException("Yedekte geri yüklenecek dosya bulunamadı.");
            if (!marker.createNewFile() && !marker.exists())
                throw new IOException("Kurtarma işareti oluşturulamadı.");
            Log.i(TAG, "Ham zikir yedeği geri yüklendi. Dosya sayısı: " + restored);
        } catch (Exception e) {
            Log.e(TAG, "Ham yedek geri yüklenemedi; uygulama açılışı engellenmedi.", e);
        }
    }
}
`;
fs.writeFileSync(path.join(javaDir, "MainActivity.java"), java);
const gradle = path.join(root, "android", "app", "build.gradle");
if (fs.existsSync(gradle)) {
  let g = fs.readFileSync(gradle, "utf8");
  g = g.replace(/\\s*implementation ["']org\\.apache\\.commons:commons-compress:[^"']+["']\\s*/g, "\\n");
  fs.writeFileSync(gradle, g);
}
console.log("Eski Android sürümleriyle uyumlu, harici kütüphanesiz TAR kurtarma kodu eklendi.");
