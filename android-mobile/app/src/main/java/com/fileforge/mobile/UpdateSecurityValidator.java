package com.fileforge.mobile;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.net.Uri;
import android.os.Build;
import java.io.File;
import java.io.RandomAccessFile;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Validates GitHub HTTPS endpoints, release JSON payloads, APK asset URLs,
 * and downloaded APK package & signing-certificate compatibility.
 */
public final class UpdateSecurityValidator {
    private UpdateSecurityValidator() {}

    public static final class ApkVerifyResult {
        public final boolean valid;
        public final String message;

        private ApkVerifyResult(boolean valid, String message) {
            this.valid = valid;
            this.message = message;
        }

        public static ApkVerifyResult ok() {
            return new ApkVerifyResult(true, "APK verified");
        }

        public static ApkVerifyResult fail(String message) {
            return new ApkVerifyResult(false, message);
        }
    }

    public static boolean isTrustedGitHubApiUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.trim().isEmpty()) return false;
        Uri uri = Uri.parse(rawUrl.trim());
        String scheme = uri.getScheme();
        String host = uri.getHost();
        return "https".equalsIgnoreCase(scheme) && "api.github.com".equalsIgnoreCase(host);
    }

    public static boolean isTrustedReleaseDownloadUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.trim().isEmpty()) return false;
        Uri uri = Uri.parse(rawUrl.trim());
        String scheme = uri.getScheme();
        String host = uri.getHost();
        if (!"https".equalsIgnoreCase(scheme) || host == null) return false;
        String lowerHost = host.toLowerCase(Locale.US);
        return "github.com".equals(lowerHost)
            || lowerHost.endsWith(".github.com")
            || "githubusercontent.com".equals(lowerHost)
            || lowerHost.endsWith(".githubusercontent.com");
    }

    public static UpdateCheckResult parseLatestReleaseJson(String jsonBody, String installedVersion) {
        if (jsonBody == null || jsonBody.trim().isEmpty()) {
            return UpdateCheckResult.error(UpdateCheckResult.Status.INVALID_RESPONSE, installedVersion, "Empty response from GitHub.");
        }
        try {
            JSONObject root = new JSONObject(jsonBody);
            if (root.optBoolean("draft", false) || root.optBoolean("prerelease", false)) {
                return UpdateCheckResult.upToDate(installedVersion, "You are on the latest stable release.");
            }

            String tagName = root.optString("tag_name", "").trim();
            if (SemVer.parse(tagName) == null) {
                return UpdateCheckResult.error(UpdateCheckResult.Status.INVALID_RESPONSE, installedVersion, "Invalid release version format.");
            }

            String versionName = SemVer.normalize(tagName);
            if (!SemVer.isUpdateAvailable(installedVersion, versionName)) {
                return UpdateCheckResult.upToDate(installedVersion, "Veltora is up to date (v" + SemVer.normalize(installedVersion) + ").");
            }

            JSONArray assets = root.optJSONArray("assets");
            if (assets == null || assets.length() == 0) {
                return UpdateCheckResult.error(UpdateCheckResult.Status.NO_APK_ASSET, installedVersion, "Latest release has no downloadable APK asset.");
            }

            String chosenUrl = null;
            String chosenName = null;
            long chosenSize = 0L;

            for (int i = 0; i < assets.length(); i++) {
                JSONObject asset = assets.optJSONObject(i);
                if (asset == null) continue;
                String name = asset.optString("name", "").trim();
                String dlUrl = asset.optString("browser_download_url", "").trim();
                if (!name.toLowerCase(Locale.US).endsWith(".apk")) continue;
                if (!isTrustedReleaseDownloadUrl(dlUrl)) continue;

                boolean preferred = "veltora-mobile.apk".equalsIgnoreCase(name);
                if (chosenUrl == null || preferred) {
                    chosenUrl = dlUrl;
                    chosenName = name;
                    chosenSize = Math.max(0L, asset.optLong("size", 0L));
                    if (preferred) break;
                }
            }

            if (chosenUrl == null) {
                return UpdateCheckResult.error(UpdateCheckResult.Status.NO_APK_ASSET, installedVersion, "No valid APK download link found in release.");
            }

            String releaseName = root.optString("name", "").trim();
            if (releaseName.isEmpty()) {
                releaseName = "Veltora " + tagName;
            }
            String releaseNotes = root.optString("body", "").trim();
            if (releaseNotes.isEmpty()) {
                releaseNotes = "• Improved performance\n• New tools and features\n• Bug fixes and improvements";
            }
            String publishedAt = root.optString("published_at", "").trim();

            UpdateCheckResult.UpdateInfo info = new UpdateCheckResult.UpdateInfo(
                tagName, versionName, releaseName, releaseNotes, chosenUrl, chosenName, chosenSize, publishedAt
            );
            return UpdateCheckResult.updateAvailable(installedVersion, info);
        } catch (Exception e) {
            return UpdateCheckResult.error(UpdateCheckResult.Status.INVALID_RESPONSE, installedVersion, "Invalid GitHub release payload.");
        }
    }

    public static ApkVerifyResult verifyDownloadedApkCompatibility(Context context, File apkFile) {
        if (context == null || apkFile == null || !apkFile.exists() || !apkFile.isFile()) {
            return ApkVerifyResult.fail("Downloaded APK file is missing.");
        }
        if (apkFile.length() < 16384L) {
            return ApkVerifyResult.fail("Downloaded APK is incomplete or corrupted.");
        }
        try (RandomAccessFile raf = new RandomAccessFile(apkFile, "r")) {
            byte b0 = raf.readByte();
            byte b1 = raf.readByte();
            if (b0 != 'P' || b1 != 'K') {
                return ApkVerifyResult.fail("Downloaded file is not a valid Android APK package.");
            }
        } catch (Exception e) {
            return ApkVerifyResult.fail("Unable to read downloaded APK file.");
        }

        try {
            PackageManager pm = context.getPackageManager();
            int flags = getSigningFlags();
            PackageInfo archiveInfo = pm.getPackageArchiveInfo(apkFile.getAbsolutePath(), flags);
            if (archiveInfo == null || archiveInfo.packageName == null) {
                return ApkVerifyResult.fail("Could not inspect downloaded APK package info.");
            }
            if (!context.getPackageName().equals(archiveInfo.packageName)) {
                return ApkVerifyResult.fail("Package ID mismatch (" + archiveInfo.packageName + "). Update aborted for safety.");
            }

            PackageInfo installedInfo = pm.getPackageInfo(context.getPackageName(), flags);
            long installedCode = getVersionCode(installedInfo);
            long archiveCode = getVersionCode(archiveInfo);
            if (archiveCode > 0 && installedCode > 0 && archiveCode < installedCode) {
                return ApkVerifyResult.fail("Downloaded APK version code is older than the installed version.");
            }

            Set<String> installedDigests = extractCertDigests(installedInfo);
            Set<String> archiveDigests = extractCertDigests(archiveInfo);
            if (!installedDigests.isEmpty() && !archiveDigests.isEmpty()) {
                boolean match = false;
                for (String digest : archiveDigests) {
                    if (installedDigests.contains(digest)) {
                        match = true;
                        break;
                    }
                }
                if (!match) {
                    return ApkVerifyResult.fail("Downloaded APK signing certificate does not match the installed Veltora certificate.");
                }
            }

            return ApkVerifyResult.ok();
        } catch (Exception e) {
            return ApkVerifyResult.fail("Failed to verify APK integrity: " + e.getMessage());
        }
    }

    @SuppressWarnings("deprecation")
    private static int getSigningFlags() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            return PackageManager.GET_SIGNING_CERTIFICATES;
        }
        return PackageManager.GET_SIGNATURES;
    }

    @SuppressWarnings("deprecation")
    private static long getVersionCode(PackageInfo info) {
        if (info == null) return 0L;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            return info.getLongVersionCode();
        }
        return info.versionCode;
    }

    @SuppressWarnings("deprecation")
    private static Set<String> extractCertDigests(PackageInfo info) {
        Set<String> out = new HashSet<>();
        if (info == null) return out;
        try {
            Signature[] sigs = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && info.signingInfo != null) {
                SigningInfo si = info.signingInfo;
                sigs = si.hasMultipleSigners() ? si.getApkContentsSigners() : si.getSigningCertificateHistory();
            }
            if ((sigs == null || sigs.length == 0) && info.signatures != null) {
                sigs = info.signatures;
            }
            if (sigs != null) {
                MessageDigest md = MessageDigest.getInstance("SHA-256");
                for (Signature sig : sigs) {
                    if (sig == null) continue;
                    byte[] hash = md.digest(sig.toByteArray());
                    StringBuilder hex = new StringBuilder();
                    for (byte b : hash) {
                        hex.append(String.format(Locale.US, "%02x", b & 0xff));
                    }
                    out.add(hex.toString());
                }
            }
        } catch (Exception ignored) {}
        return out;
    }
}
