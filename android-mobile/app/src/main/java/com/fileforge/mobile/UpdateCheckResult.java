package com.fileforge.mobile;

/**
 * Typed result and metadata model returned by GitHub release update checks.
 */
public final class UpdateCheckResult {
    public enum Status {
        UPDATE_AVAILABLE,
        UP_TO_DATE,
        NO_INTERNET,
        RATE_LIMITED,
        NO_APK_ASSET,
        INVALID_RESPONSE,
        API_ERROR
    }

    public static final class UpdateInfo {
        public final String tagName;
        public final String versionName;
        public final String releaseName;
        public final String releaseNotes;
        public final String apkDownloadUrl;
        public final String apkFileName;
        public final long apkSizeBytes;
        public final String publishedAt;

        public UpdateInfo(
            String tagName,
            String versionName,
            String releaseName,
            String releaseNotes,
            String apkDownloadUrl,
            String apkFileName,
            long apkSizeBytes,
            String publishedAt
        ) {
            this.tagName = tagName;
            this.versionName = versionName;
            this.releaseName = releaseName;
            this.releaseNotes = releaseNotes;
            this.apkDownloadUrl = apkDownloadUrl;
            this.apkFileName = apkFileName;
            this.apkSizeBytes = apkSizeBytes;
            this.publishedAt = publishedAt;
        }
    }

    public final Status status;
    public final String installedVersion;
    public final String message;
    public final UpdateInfo info;

    private UpdateCheckResult(Status status, String installedVersion, String message, UpdateInfo info) {
        this.status = status;
        this.installedVersion = installedVersion;
        this.message = message;
        this.info = info;
    }

    public static UpdateCheckResult updateAvailable(String installedVersion, UpdateInfo info) {
        return new UpdateCheckResult(Status.UPDATE_AVAILABLE, installedVersion, "A newer version is available.", info);
    }

    public static UpdateCheckResult upToDate(String installedVersion, String message) {
        return new UpdateCheckResult(Status.UP_TO_DATE, installedVersion, message, null);
    }

    public static UpdateCheckResult error(Status status, String installedVersion, String message) {
        return new UpdateCheckResult(status, installedVersion, message, null);
    }
}
