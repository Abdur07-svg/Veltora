package com.fileforge.mobile;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.webkit.MimeTypeMap;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.util.List;

/**
 * Secure, dependency-free FileProvider supporting app-owned directories
 * for system Package Installer and file viewing intents across Android 5-15.
 */
public class GenericFileProvider extends ContentProvider {
    public static final String AUTHORITY = "com.fileforge.mobile.fileprovider";
    private static final String[] COLUMNS = {
        OpenableColumns.DISPLAY_NAME,
        OpenableColumns.SIZE
    };

    public static Uri getUriForFile(Context context, File file) throws IOException {
        if (context == null || file == null) {
            throw new IllegalArgumentException("Context and file must not be null");
        }
        String canonicalFile = file.getCanonicalPath();

        File externalFiles = context.getExternalFilesDir(null);
        if (externalFiles != null) {
            String base = externalFiles.getCanonicalPath();
            if (canonicalFile.startsWith(base + File.separator)) {
                String rel = canonicalFile.substring(base.length() + 1).replace(File.separatorChar, '/');
                return new Uri.Builder().scheme("content").authority(AUTHORITY)
                    .appendPath("external_app_files").appendEncodedPath(Uri.encode(rel, "/")).build();
            }
        }

        File filesDir = context.getFilesDir();
        if (filesDir != null) {
            String base = filesDir.getCanonicalPath();
            if (canonicalFile.startsWith(base + File.separator)) {
                String rel = canonicalFile.substring(base.length() + 1).replace(File.separatorChar, '/');
                return new Uri.Builder().scheme("content").authority(AUTHORITY)
                    .appendPath("files").appendEncodedPath(Uri.encode(rel, "/")).build();
            }
        }

        File cacheDir = context.getCacheDir();
        if (cacheDir != null) {
            String base = cacheDir.getCanonicalPath();
            if (canonicalFile.startsWith(base + File.separator)) {
                String rel = canonicalFile.substring(base.length() + 1).replace(File.separatorChar, '/');
                return new Uri.Builder().scheme("content").authority(AUTHORITY)
                    .appendPath("cache").appendEncodedPath(Uri.encode(rel, "/")).build();
            }
        }

        throw new IllegalArgumentException("File path is outside permitted app directories: " + canonicalFile);
    }

    private File resolveFile(Uri uri) throws FileNotFoundException {
        Context context = getContext();
        if (context == null || uri == null || !AUTHORITY.equals(uri.getAuthority())) {
            throw new FileNotFoundException("Invalid provider URI");
        }
        List<String> segments = uri.getPathSegments();
        if (segments == null || segments.size() < 2) {
            throw new FileNotFoundException("Missing root segment");
        }

        String rootKey = segments.get(0);
        File rootDir;
        if ("external_app_files".equals(rootKey)) {
            rootDir = context.getExternalFilesDir(null);
        } else if ("files".equals(rootKey)) {
            rootDir = context.getFilesDir();
        } else if ("cache".equals(rootKey)) {
            rootDir = context.getCacheDir();
        } else {
            throw new FileNotFoundException("Unsupported root segment: " + rootKey);
        }

        if (rootDir == null) {
            throw new FileNotFoundException("Storage directory unavailable");
        }

        StringBuilder relBuilder = new StringBuilder();
        for (int i = 1; i < segments.size(); i++) {
            String seg = segments.get(i);
            if ("..".equals(seg) || seg.contains("/") || seg.contains("\\")) {
                throw new SecurityException("Blocked invalid path segment");
            }
            if (relBuilder.length() > 0) relBuilder.append(File.separatorChar);
            relBuilder.append(seg);
        }

        try {
            File target = new File(rootDir, relBuilder.toString());
            String canonicalBase = rootDir.getCanonicalPath();
            String canonicalTarget = target.getCanonicalPath();
            if (!canonicalTarget.startsWith(canonicalBase + File.separator)) {
                throw new SecurityException("Blocked directory traversal attempt");
            }
            if (!target.exists() || !target.isFile()) {
                throw new FileNotFoundException("File not found: " + canonicalTarget);
            }
            return target;
        } catch (IOException e) {
            throw new FileNotFoundException("Unable to resolve file: " + e.getMessage());
        }
    }

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] selectionArgs, String sortOrder) {
        try {
            File file = resolveFile(uri);
            String[] cols = (projection != null && projection.length > 0) ? projection : COLUMNS;
            MatrixCursor cursor = new MatrixCursor(cols, 1);
            Object[] row = new Object[cols.length];
            for (int i = 0; i < cols.length; i++) {
                if (OpenableColumns.DISPLAY_NAME.equals(cols[i])) {
                    row[i] = file.getName();
                } else if (OpenableColumns.SIZE.equals(cols[i])) {
                    row[i] = file.length();
                }
            }
            cursor.addRow(row);
            return cursor;
        } catch (FileNotFoundException e) {
            return new MatrixCursor(COLUMNS, 0);
        }
    }

    @Override
    public String getType(Uri uri) {
        try {
            File file = resolveFile(uri);
            String name = file.getName().toLowerCase();
            if (name.endsWith(".apk")) {
                return "application/vnd.android.package-archive";
            }
            int dot = name.lastIndexOf('.');
            if (dot >= 0 && dot + 1 < name.length()) {
                String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substring(dot + 1));
                if (mime != null) return mime;
            }
        } catch (FileNotFoundException ignored) {}
        return "application/octet-stream";
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (mode == null || !"r".equals(mode)) {
            throw new SecurityException("GenericFileProvider allows read-only access");
        }
        File file = resolveFile(uri);
        return ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException("No external inserts"); }
    @Override public int delete(Uri uri, String selection, String[] selectionArgs) { throw new UnsupportedOperationException("No external deletes"); }
    @Override public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) { throw new UnsupportedOperationException("No external updates"); }
}
