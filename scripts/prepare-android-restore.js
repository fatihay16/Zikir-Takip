const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const packageName = "com.fatihay16.zikirtakip.yeni";
const javaDir = path.join(root, "android", "app", "src", "main", "java", ...packageName.split("."));
fs.mkdirSync(javaDir, { recursive: true });

const mainActivity = `package ${packageName};

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(FolderBackupPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`;
fs.writeFileSync(path.join(javaDir, "MainActivity.java"), mainActivity);

const pluginJava = `package ${packageName};

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.ActivityCallback;
import androidx.activity.result.ActivityResult;
import java.io.*;

@CapacitorPlugin(name = "FolderBackup")
public class FolderBackupPlugin extends Plugin {
    private static final String PREF = "zikir_backup_settings";
    private static final String KEY = "last_folder_uri";

    @PluginMethod
    public void pickFolder(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call, i, "folderPicked");
    }

    @ActivityCallback
    private void folderPicked(PluginCall call, ActivityResult result) {
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            JSObject o = new JSObject(); o.put("cancelled", true); call.resolve(o); return;
        }
        Uri uri = result.getData().getData();
        int flags = result.getData().getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        try {
            getContext().getContentResolver().takePersistableUriPermission(uri, flags);
        } catch (Exception e) {
            call.reject("Klasör erişim izni alınamadı: " + e.getMessage()); return;
        }
        getContext().getSharedPreferences(PREF, 0).edit().putString(KEY, uri.toString()).apply();
        JSObject o = new JSObject(); o.put("cancelled", false); o.put("folder", uri.getLastPathSegment()); call.resolve(o);
    }

    @PluginMethod
    public void saveBackup(PluginCall call) {
        String content = call.getString("content");
        String filename = call.getString("filename");
        String saved = getContext().getSharedPreferences(PREF, 0).getString(KEY, null);
        if (content == null || filename == null || saved == null) {
            call.reject("Önce yedek klasörü seçilmelidir."); return;
        }
        try {
            Uri tree = Uri.parse(saved);
            Uri parent = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree));
            Uri file = DocumentsContract.createDocument(getContext().getContentResolver(), parent, "application/json", filename);
            if (file == null) throw new IOException("Dosya oluşturulamadı");
            try (OutputStream out = getContext().getContentResolver().openOutputStream(file, "w")) {
                if (out == null) throw new IOException("Dosya yazılamadı");
                out.write(content.getBytes("UTF-8")); out.flush();
            }
            JSObject o = new JSObject(); o.put("saved", true); o.put("filename", filename); call.resolve(o);
        } catch (Exception e) {
            call.reject("Yedek kaydedilemedi: " + e.getMessage());
        }
    }

    @PluginMethod
    public void pickBackup(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("application/json");
        String saved = getContext().getSharedPreferences(PREF, 0).getString(KEY, null);
        if (saved != null && android.os.Build.VERSION.SDK_INT >= 26) i.putExtra(DocumentsContract.EXTRA_INITIAL_URI, Uri.parse(saved));
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call, i, "backupPicked");
    }

    @ActivityCallback
    private void backupPicked(PluginCall call, ActivityResult result) {
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            JSObject o = new JSObject(); o.put("cancelled", true); call.resolve(o); return;
        }
        Uri uri = result.getData().getData();
        try {
            StringBuilder content = new StringBuilder();
            try (InputStream in = getContext().getContentResolver().openInputStream(uri);
                 InputStreamReader reader = new InputStreamReader(in, "UTF-8")) {
                char[] buffer = new char[8192]; int n;
                while ((n = reader.read(buffer)) != -1) content.append(buffer, 0, n);
            }
            String filename = "zikir-yedek.json";
            try (android.database.Cursor cursor = getContext().getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                if (cursor != null && cursor.moveToFirst()) filename = cursor.getString(0);
            }
            JSObject o = new JSObject(); o.put("cancelled", false); o.put("content", content.toString()); o.put("filename", filename); call.resolve(o);
        } catch (Exception e) {
            call.reject("Yedek okunamadı: " + e.getMessage());
        }
    }
}
`;
fs.writeFileSync(path.join(javaDir, "FolderBackupPlugin.java"), pluginJava);

console.log("Temiz Android projesi için yalnızca yerel klasör yedekleme/geri yükleme eklentisi hazırlandı.");
