package ir.kntu.madar.elec;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/**
 * Small bridge that lets the page save exported circuit images (SVG/PNG)
 * and netlist text files into the device's Downloads folder.
 * No network or unsafe methods are exposed.
 */
public class MadarBridge {

    private final Activity activity;

    MadarBridge(Activity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public void saveBase64(final String fileName, final String mimeType, final String base64) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    final String message = save(fileName, mimeType, base64);
                    toast(message, Toast.LENGTH_LONG);
                } catch (final Exception error) {
                    toast("ذخیرهٔ فایل ناموفق بود: " + safeMessage(error), Toast.LENGTH_LONG);
                }
            }
        }, "madar-save-file").start();
    }

    @JavascriptInterface
    public void notify(final String message) {
        toast(message, Toast.LENGTH_LONG);
    }

    private void toast(final String message, final int duration) {
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (!activity.isFinishing()) {
                    Toast.makeText(activity.getApplicationContext(), message, duration).show();
                }
            }
        });
    }

    private static String safeMessage(Exception error) {
        String m = error.getMessage();
        return (m == null || m.trim().isEmpty()) ? "خطای ناشناخته" : m;
    }

    private static String cleanName(String rawName) {
        String name = rawName == null ? "" : rawName;
        int slash = Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\'));
        if (slash >= 0) name = name.substring(slash + 1);
        name = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        if (name.isEmpty() || name.equals(".") || name.equals("..")) name = "madar-file";
        return name;
    }

    private static String cleanMime(String mime, String fileName) {
        String value = mime == null ? "" : mime;
        int semi = value.indexOf(';');
        if (semi >= 0) value = value.substring(0, semi);
        value = value.trim().toLowerCase();
        if (value.isEmpty() || value.equals("application/octet-stream")) {
            String lower = fileName.toLowerCase();
            if (lower.endsWith(".svg")) return "image/svg+xml";
            if (lower.endsWith(".png")) return "image/png";
            if (lower.endsWith(".txt")) return "text/plain";
            return "application/octet-stream";
        }
        return value;
    }

    private static String uniqueFileName(String name, String[] existing) {
        if (existing == null || existing.length == 0) return name;
        String stem = name;
        String extension = "";
        int dot = name.lastIndexOf('.');
        if (dot > 0) {
            stem = name.substring(0, dot);
            extension = name.substring(dot);
        }
        for (int i = 1; i < 500; i++) {
            String candidate = stem + " (" + i + ")" + extension;
            boolean exists = false;
            for (String old : existing) {
                if (candidate.equals(old)) { exists = true; break; }
            }
            if (!exists) return candidate;
        }
        return System.currentTimeMillis() + "-" + name;
    }

    private String save(String rawName, String rawMime, String base64) throws Exception {
        final String name = cleanName(rawName);
        final String mime = cleanMime(rawMime, name);
        final byte[] bytes = Base64.decode(base64 == null ? "" : base64, Base64.DEFAULT);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            return Api29.save(activity, name, mime, bytes);
        }
        return saveToAppDownloads(name, bytes);
    }

    /** API 29+ code is isolated so older Android versions never load MediaStore.Downloads. */
    private static final class Api29 {
        static String save(Activity activity, String name, String mime, byte[] bytes) throws Exception {
            final ContentResolver resolver = activity.getContentResolver();
            final String relativePath = Environment.DIRECTORY_DOWNLOADS + "/Madar";
            final String finalName = uniqueFileName(name, existingNames(resolver, relativePath));

            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, finalName);
            values.put(MediaStore.Downloads.MIME_TYPE, mime);
            values.put(MediaStore.Downloads.RELATIVE_PATH, relativePath);
            values.put(MediaStore.Downloads.IS_PENDING, 1);

            Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new IOException("ساخت فایل در پوشهٔ دانلود ممکن نشد");

            OutputStream out = null;
            try {
                out = resolver.openOutputStream(uri);
                if (out == null) throw new IOException("باز کردن فایل برای نوشتن ممکن نشد");
                out.write(bytes);
                out.flush();
            } catch (Exception error) {
                try { resolver.delete(uri, null, null); } catch (Exception ignored) { /* noop */ }
                throw error;
            } finally {
                if (out != null) {
                    try { out.close(); } catch (IOException ignored) { /* noop */ }
                }
            }

            values.clear();
            values.put(MediaStore.Downloads.IS_PENDING, 0);
            resolver.update(uri, values, null, null);
            return "فایل ذخیره شد: Download/Madar/" + finalName;
        }

        private static String[] existingNames(ContentResolver resolver, String relativePath) {
            Cursor cursor = null;
            try {
                String[] projection = new String[]{MediaStore.Downloads.DISPLAY_NAME};
                String selection = MediaStore.Downloads.RELATIVE_PATH + "=? OR " + MediaStore.Downloads.RELATIVE_PATH + "=?";
                String[] args = new String[]{relativePath, relativePath + "/"};
                cursor = resolver.query(MediaStore.Downloads.EXTERNAL_CONTENT_URI, projection, selection, args, null);
                if (cursor == null) return new String[0];
                String[] result = new String[cursor.getCount()];
                int i = 0;
                while (cursor.moveToNext()) {
                    result[i++] = cursor.getString(0);
                }
                return result;
            } catch (Exception ignored) {
                return new String[0];
            } finally {
                if (cursor != null) cursor.close();
            }
        }
    }

    private String saveToAppDownloads(String name, byte[] bytes) throws Exception {
        File base = activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (base == null) base = activity.getFilesDir();
        File dir = new File(base, "Madar");
        if (!dir.exists() && !dir.mkdirs()) throw new IOException("ساخت پوشهٔ ذخیره ممکن نشد");
        File target = new File(dir, name);
        String stem = name;
        String extension = "";
        int dot = name.lastIndexOf('.');
        if (dot > 0) {
            stem = name.substring(0, dot);
            extension = name.substring(dot);
        }
        for (int i = 1; target.exists() && i < 500; i++) {
            target = new File(dir, stem + " (" + i + ")" + extension);
        }
        FileOutputStream out = new FileOutputStream(target);
        try {
            out.write(bytes);
            out.flush();
        } finally {
            out.close();
        }
        return "فایل ذخیره شد: " + target.getAbsolutePath();
    }
}
