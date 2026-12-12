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
import java.util.Locale;
import org.apache.commons.compress.archivers.tar.*;

public class MainActivity extends BridgeActivity {
    private static final String TAG = "ZikirRestore";
    @Override
    public void onCreate(Bundle savedInstanceState) {
        restoreOriginalWebViewDataOnce();
        super.onCreate(savedInstanceState);
    }

    private void restoreOriginalWebViewDataOnce() {
        File marker = new File(getFilesDir(), ".zikir_raw_backup_restored");
        if (marker.exists()) return;

        File profile = new File(getDataDir(), "app_webview/Default/IndexedDB");
        File local = new File(getDataDir(), "app_webview/Default/Local Storage/leveldb");
        if ((profile.exists() && profile.list() != null && profile.list().length > 0)
                || (local.exists() && local.list() != null && local.list().length > 0)) {
            Log.i(TAG, "Mevcut WebView verisi bulundu; ham yedek üzerine yazılmadı.");
            return;
        }

        int restored = 0;
        try (InputStream raw = getAssets().open("public/zikir-kurtarma.tar");
             TarArchiveInputStream tar = new TarArchiveInputStream(new BufferedInputStream(raw))) {
            TarArchiveEntry entry;
            while ((entry = tar.getNextTarEntry()) != null) {
                String name = entry.getName().replace('\\\\', '/');
                while (name.startsWith("./")) name = name.substring(2);
                if (entry.isDirectory() || !(name.startsWith("app_webview/")
                        || name.startsWith("shared_prefs/") || name.startsWith("files/"))) continue;
                File out = new File(getDataDir(), name);
                String root = getDataDir().getCanonicalPath() + File.separator;
                if (!out.getCanonicalPath().startsWith(root)) throw new IOException("Güvensiz yedek yolu");
                File parent = out.getParentFile();
                if (parent != null) parent.mkdirs();
                try (OutputStream os = new BufferedOutputStream(new FileOutputStream(out))) {
                    byte[] buf = new byte[32768];
                    int n;
                    while ((n = tar.read(buf)) != -1) os.write(buf, 0, n);
                }
                restored++;
            }
            if (restored == 0) throw new IOException("Yedekte geri yüklenecek WebView dosyası bulunamadı.");
            marker.createNewFile();
            Log.i(TAG, "Ham zikir yedeği geri yüklendi. Dosya sayısı: " + restored);
        } catch (Exception e) {
            Log.e(TAG, "Ham yedek geri yüklenemedi; mevcut veriler korunuyor.", e);
        }
    }
}
`;
fs.writeFileSync(path.join(javaDir, "MainActivity.java"), java);
const gradle = path.join(root, "android", "app", "build.gradle");
let g = fs.readFileSync(gradle, "utf8");
if (!g.includes("commons-compress")) {
  const marker = "dependencies {";
  if (!g.includes(marker)) throw new Error("Gradle dependencies bölümü bulunamadı.");
  g = g.replace(marker, marker + '\n    implementation "org.apache.commons:commons-compress:1.27.1"');
  fs.writeFileSync(gradle, g);
}
console.log("Ham TAR yedeği Android ilk açılış kurtarma mekanizmasına eklendi.");
