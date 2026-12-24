package com.fileforge.mobile;

import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.StatFs;
import java.io.File;

/**
 * Downloads verified GitHub Release APKs via Android DownloadManager,
 * checks available storage, reports live progress, and locates completed APK files.
 */
public final class UpdateDownloader {
    public interface Listener {
        void onProgress(int percent, long downloadedBytes, long totalBytes);
        void onCompleted(File apkFile);
        void onFailed(String reason);
        void onCancelled();
    }

    private final Context appContext;
    private final DownloadManager downloadManager;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private BroadcastReceiver completeReceiver = null;
    private long activeDownloadId = -1L;
    private File expectedDestFile = null;
    private Listener activeListener = null;
    private boolean receiverRegistered = false;

    private final Runnable progressPollTask = new Runnable() {
        @Override
        public void run() {
            pollDownloadStatus();
        }
    };

    public UpdateDownloader(Context context) {
        this.appContext = context.getApplicationContext();
        this.downloadManager = (DownloadManager) appContext.getSystemService(Context.DOWNLOAD_SERVICE);
    }

    public boolean isDownloading() {
        return activeDownloadId != -1L;
    }

    public void startDownload(UpdateCheckResult.UpdateInfo info, Listener listener) {
        if (info == null || !UpdateSecurityValidator.isTrustedReleaseDownloadUrl(info.apkDownloadUrl)) {
            if (listener != null) listener.onFailed("Blocked untrusted APK download URL.");
            return;
        }
        if (downloadManager == null) {
            if (listener != null) listener.onFailed("Android Download Manager service is unavailable.");
            return;
        }

        File downloadDir = appContext.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (downloadDir == null) {
            if (listener != null) listener.onFailed("App download storage directory is unavailable.");
            return;
        }
        if (!downloadDir.exists()) {
            downloadDir.mkdirs();
        }

        long requiredBytes = Math.max(info.apkSizeBytes, 5L * 1024L * 1024L) + (10L * 1024L * 1024L);
        if (!hasEnoughStorage(downloadDir, requiredBytes)) {
            if (listener != null) {
                listener.onFailed("Insufficient storage space to download this update.");
            }
            return;
        }

        cancelDownload();
        cleanupOldApkFiles(downloadDir);

        String safeVer = SemVer.normalize(info.versionName);
        if (safeVer.isEmpty()) safeVer = "latest";
        String targetFileName = "Veltora-" + safeVer.replaceAll("[^a-zA-Z0-9._-]", "_") + ".apk";
        expectedDestFile = new File(downloadDir, targetFileName);
        if (expectedDestFile.exists()) {
            try { expectedDestFile.delete(); } catch (Exception ignored) {}
        }

        this.activeListener = listener;

        try {
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(info.apkDownloadUrl));
            request.setTitle("Veltora Update");
            request.setDescription("Downloading Veltora v" + safeVer);
            request.setMimeType("application/vnd.android.package-archive");
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setAllowedOverMetered(true);
            request.setAllowedOverRoaming(true);
            request.setDestinationInExternalFilesDir(appContext, Environment.DIRECTORY_DOWNLOADS, targetFileName);

            registerCompletionReceiver();
            activeDownloadId = downloadManager.enqueue(request);
            handler.postDelayed(progressPollTask, 350L);
        } catch (Exception e) {
            cleanupTracking();
            if (listener != null) {
                listener.onFailed("Could not start update download: " + e.getMessage());
            }
        }
    }

    public void cancelDownload() {
        handler.removeCallbacks(progressPollTask);
        long idToRemove = activeDownloadId;
        Listener prevListener = activeListener;
        cleanupTracking();
        if (idToRemove != -1L && downloadManager != null) {
            try { downloadManager.remove(idToRemove); } catch (Exception ignored) {}
            if (prevListener != null) prevListener.onCancelled();
        }
    }

    public void destroy() {
        handler.removeCallbacks(progressPollTask);
        unregisterCompletionReceiver();
    }

    private void registerCompletionReceiver() {
        if (receiverRegistered) return;
        completeReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null) return;
                long finishedId = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L);
                if (finishedId == activeDownloadId) {
                    pollDownloadStatus();
                }
            }
        };
        IntentFilter filter = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            appContext.registerReceiver(completeReceiver, filter, Context.RECEIVER_EXPORTED);
        } else {
            appContext.registerReceiver(completeReceiver, filter);
        }
        receiverRegistered = true;
    }

    private void unregisterCompletionReceiver() {
        if (receiverRegistered && completeReceiver != null) {
            try { appContext.unregisterReceiver(completeReceiver); } catch (Exception ignored) {}
        }
        receiverRegistered = false;
        completeReceiver = null;
    }

    private void cleanupTracking() {
        handler.removeCallbacks(progressPollTask);
        unregisterCompletionReceiver();
        activeDownloadId = -1L;
        activeListener = null;
    }

    private void pollDownloadStatus() {
        if (activeDownloadId == -1L || downloadManager == null) return;

        DownloadManager.Query query = new DownloadManager.Query().setFilterById(activeDownloadId);
        try (Cursor cursor = downloadManager.query(query)) {
            if (cursor == null || !cursor.moveToFirst()) {
                Listener listener = activeListener;
                cleanupTracking();
                if (listener != null) listener.onCancelled();
                return;
            }

            int statusIdx = cursor.getColumnIndex(DownloadManager.COLUMN_STATUS);
            int dlIdx = cursor.getColumnIndex(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR);
            int totalIdx = cursor.getColumnIndex(DownloadManager.COLUMN_TOTAL_SIZE_BYTES);
            int reasonIdx = cursor.getColumnIndex(DownloadManager.COLUMN_REASON);

            int status = statusIdx >= 0 ? cursor.getInt(statusIdx) : DownloadManager.STATUS_RUNNING;
            long downloaded = dlIdx >= 0 ? Math.max(0L, cursor.getLong(dlIdx)) : 0L;
            long total = totalIdx >= 0 ? cursor.getLong(totalIdx) : -1L;

            if (status == DownloadManager.STATUS_SUCCESSFUL) {
                File completedFile = expectedDestFile;
                Listener listener = activeListener;
                cleanupTracking();
                if (completedFile != null && completedFile.exists() && completedFile.length() > 0) {
                    if (listener != null) listener.onCompleted(completedFile);
                } else if (listener != null) {
                    listener.onFailed("Downloaded update file could not be located.");
                }
                return;
            }

            if (status == DownloadManager.STATUS_FAILED) {
                int reason = reasonIdx >= 0 ? cursor.getInt(reasonIdx) : 0;
                Listener listener = activeListener;
                cleanupTracking();
                if (listener != null) listener.onFailed(mapFailureReason(reason));
                return;
            }

            int percent = (total > 0) ? (int) Math.min(99L, (downloaded * 100L) / total) : -1;
            if (activeListener != null) {
                activeListener.onProgress(percent, downloaded, total);
            }
            handler.postDelayed(progressPollTask, 400L);
        } catch (Exception e) {
            Listener listener = activeListener;
            cleanupTracking();
            if (listener != null) listener.onFailed("Download interrupted: " + e.getMessage());
        }
    }

    private String mapFailureReason(int reason) {
        switch (reason) {
            case DownloadManager.ERROR_INSUFFICIENT_SPACE:
                return "Not enough storage space to save the update APK.";
            case DownloadManager.ERROR_CANNOT_RESUME:
                return "Download could not resume cleanly. Please retry.";
            case DownloadManager.ERROR_HTTP_DATA_ERROR:
            case DownloadManager.ERROR_TOO_MANY_REDIRECTS:
                return "Network error while downloading APK from GitHub.";
            default:
                return "Update download failed (code " + reason + ").";
        }
    }

    private boolean hasEnoughStorage(File dir, long neededBytes) {
        try {
            StatFs statFs = new StatFs(dir.getAbsolutePath());
            long available = statFs.getAvailableBytes();
            return available >= neededBytes;
        } catch (Exception ignored) {
            return true;
        }
    }

    private void cleanupOldApkFiles(File dir) {
        try {
            File[] files = dir.listFiles();
            if (files == null) return;
            for (File f : files) {
                if (f != null && f.isFile() && f.getName().toLowerCase().endsWith(".apk")) {
                    try { f.delete(); } catch (Exception ignored) {}
                }
            }
        } catch (Exception ignored) {}
    }
}
