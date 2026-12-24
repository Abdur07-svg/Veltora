package com.fileforge.mobile;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkInfo;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.net.ssl.HttpsURLConnection;

/**
 * Persistent GitHub Release update checker with:
 *  - Independent 12-hour user snooze ("Remind Me Later") stored in SharedPreferences
 *  - App-launch GitHub checks + 15-minute foreground network cooldown
 *  - Local cached release evaluation when snooze expires while app is already open
 */
public final class UpdateChecker {
    public static final String LATEST_RELEASE_API_URL =
        "https://api.github.com/repos/abdur07-svg/Veltora/releases/latest";

    public static final long SNOOZE_DURATION_MS = 12L * 60L * 60L * 1000L; // 12 hours
    public static final long FOREGROUND_API_COOLDOWN_MS = 15L * 60L * 1000L; // 15 minutes

    private static final String PREFS_NAME = "veltora_update_prefs";
    private static final String KEY_LAST_API_CHECK_MS = "last_api_check_ms";
    private static final String KEY_CACHED_RELEASE_JSON = "cached_release_json";
    private static final String KEY_SNOOZE_UNTIL_MS = "snooze_until_ms";
    private static final String KEY_SNOOZE_VERSION = "snooze_version";

    public interface Callback {
        void onResult(UpdateCheckResult result, boolean isManual, boolean snoozed, long snoozeRemainingMs);
    }

    private final Context appContext;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final AtomicBoolean checkInFlight = new AtomicBoolean(false);

    public UpdateChecker(Context context) {
        this.appContext = context.getApplicationContext();
    }

    public String getInstalledVersionName() {
        try {
            PackageInfo pi = appContext.getPackageManager().getPackageInfo(appContext.getPackageName(), 0);
            if (pi != null && pi.versionName != null && !pi.versionName.trim().isEmpty()) {
                return SemVer.normalize(pi.versionName);
            }
        } catch (Exception ignored) {}
        return "0.0.0";
    }

    /**
     * Records a 12-hour snooze from now without resetting an active non-expired snooze unless called explicitly.
     */
    public void snoozeFor12Hours(String remoteVersion) {
        long now = System.currentTimeMillis();
        String normVer = SemVer.normalize(remoteVersion);
        appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putLong(KEY_SNOOZE_UNTIL_MS, now + SNOOZE_DURATION_MS)
            .putString(KEY_SNOOZE_VERSION, normVer)
            .apply();
    }

    public void clearSnooze() {
        appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_SNOOZE_UNTIL_MS)
            .remove(KEY_SNOOZE_VERSION)
            .apply();
    }

    /**
     * Evaluates whether a 12-hour snooze currently suppresses popup for remoteVersion at given time.
     * Pure helper usable both at runtime and in unit tests.
     */
    public static long computeRemainingSnoozeMs(
        long snoozeUntilMs,
        String snoozedVersion,
        String remoteVersion,
        long nowMs
    ) {
        if (snoozeUntilMs <= 0L) return 0L;
        if (nowMs >= snoozeUntilMs) return 0L;
        String cleanSnoozed = SemVer.normalize(snoozedVersion);
        String cleanRemote = SemVer.normalize(remoteVersion);
        if (!cleanSnoozed.isEmpty() && !cleanRemote.isEmpty() && SemVer.isUpdateAvailable(cleanSnoozed, cleanRemote)) {
            return 0L;
        }
        return snoozeUntilMs - nowMs;
    }

    public long getRemainingSnoozeMs(String remoteVersion) {
        SharedPreferences prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        long snoozeUntilMs = prefs.getLong(KEY_SNOOZE_UNTIL_MS, 0L);
        String snoozedVersion = prefs.getString(KEY_SNOOZE_VERSION, "");
        long rem = computeRemainingSnoozeMs(snoozeUntilMs, snoozedVersion, remoteVersion, System.currentTimeMillis());
        if (rem <= 0L && snoozeUntilMs > 0L) {
            clearSnooze();
        }
        return rem;
    }

    public static String formatRemainingTime(long remainingMs) {
        if (remainingMs <= 0L) return "0m";
        long totalMins = Math.max(1L, remainingMs / 60000L);
        long hrs = totalMins / 60L;
        long mins = totalMins % 60L;
        if (hrs > 0L && mins > 0L) {
            return String.format(Locale.US, "%dh %dm", hrs, mins);
        }
        if (hrs > 0L) {
            return String.format(Locale.US, "%dh", hrs);
        }
        return String.format(Locale.US, "%dm", mins);
    }

    /**
     * Always fetches latest GitHub Release on fresh app launch.
     */
    public void checkOnLaunch(Callback callback) {
        runCheck(false, false, callback);
    }

    /**
     * Called when app returns to foreground.
     * Enforces 15-minute API network cooldown, while still checking the 12-hour local snooze
     * against cached release info when inside cooldown.
     */
    public void checkOnForeground(Callback callback) {
        if (checkInFlight.get()) return;
        SharedPreferences prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        long lastApiCheckMs = prefs.getLong(KEY_LAST_API_CHECK_MS, 0L);
        long now = System.currentTimeMillis();
        if ((now - lastApiCheckMs) >= FOREGROUND_API_COOLDOWN_MS) {
            runCheck(false, false, callback);
            return;
        }

        String cachedJson = prefs.getString(KEY_CACHED_RELEASE_JSON, "");
        if (cachedJson == null || cachedJson.trim().isEmpty()) return;

        final String installedVer = getInstalledVersionName();
        UpdateCheckResult cachedResult = UpdateSecurityValidator.parseLatestReleaseJson(cachedJson, installedVer);
        dispatchEvaluatedResult(cachedResult, false, false, callback);
    }

    public void checkManually(boolean forceShowSnoozed, Callback callback) {
        runCheck(true, forceShowSnoozed, callback);
    }

    private void runCheck(final boolean isManual, final boolean forceShowSnoozed, final Callback callback) {
        if (!checkInFlight.compareAndSet(false, true)) {
            if (isManual && callback != null) {
                mainHandler.post(new Runnable() {
                    @Override
                    public void run() {
                        callback.onResult(
                            UpdateCheckResult.error(UpdateCheckResult.Status.API_ERROR, getInstalledVersionName(), "Update check already in progress."),
                            true,
                            false,
                            0L
                        );
                    }
                });
            }
            return;
        }

        final String installedVer = getInstalledVersionName();
        executor.execute(new Runnable() {
            @Override
            public void run() {
                UpdateCheckResult result;
                try {
                    result = performGitHubCheckSync(installedVer);
                } catch (Exception e) {
                    result = UpdateCheckResult.error(
                        UpdateCheckResult.Status.API_ERROR,
                        installedVer,
                        "Unable to check for updates right now."
                    );
                } finally {
                    checkInFlight.set(false);
                }

                dispatchEvaluatedResult(result, isManual, forceShowSnoozed, callback);
            }
        });
    }

    private void dispatchEvaluatedResult(
        final UpdateCheckResult result,
        final boolean isManual,
        final boolean forceShowSnoozed,
        final Callback callback
    ) {
        if (result == null) return;

        if (result.status == UpdateCheckResult.Status.UP_TO_DATE) {
            clearSnooze();
        }

        boolean isSnoozed = false;
        long snoozeRemMs = 0L;
        if (result.status == UpdateCheckResult.Status.UPDATE_AVAILABLE && result.info != null) {
            snoozeRemMs = getRemainingSnoozeMs(result.info.versionName);
            isSnoozed = (!forceShowSnoozed) && (snoozeRemMs > 0L);
        }

        if (callback == null) return;
        final boolean finalSnoozed = isSnoozed;
        final long finalRemMs = snoozeRemMs;
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                callback.onResult(result, isManual, finalSnoozed, finalRemMs);
            }
        });
    }

    private UpdateCheckResult performGitHubCheckSync(String installedVer) {
        if (!isNetworkConnected()) {
            return UpdateCheckResult.error(
                UpdateCheckResult.Status.NO_INTERNET,
                installedVer,
                "No internet connection. Please connect and try again."
            );
        }

        if (!UpdateSecurityValidator.isTrustedGitHubApiUrl(LATEST_RELEASE_API_URL)) {
            return UpdateCheckResult.error(
                UpdateCheckResult.Status.INVALID_RESPONSE,
                installedVer,
                "Untrusted update endpoint."
            );
        }

        HttpsURLConnection conn = null;
        try {
            URL url = new URL(LATEST_RELEASE_API_URL);
            conn = (HttpsURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(12000);
            conn.setInstanceFollowRedirects(false);
            conn.setRequestProperty("Accept", "application/vnd.github+json");
            conn.setRequestProperty("User-Agent", "Veltora-Android/" + installedVer);

            int code = conn.getResponseCode();
            if (code == 403 || code == 429) {
                String rem = conn.getHeaderField("X-RateLimit-Remaining");
                if (code == 429 || "0".equals(rem)) {
                    return UpdateCheckResult.error(
                        UpdateCheckResult.Status.RATE_LIMITED,
                        installedVer,
                        "GitHub API rate limit reached. Please try again later."
                    );
                }
                return UpdateCheckResult.error(
                    UpdateCheckResult.Status.API_ERROR,
                    installedVer,
                    "GitHub service temporarily declined request (HTTP " + code + ")."
                );
            }

            if (code == 404) {
                return UpdateCheckResult.error(
                    UpdateCheckResult.Status.API_ERROR,
                    installedVer,
                    "No published release found on GitHub yet."
                );
            }

            if (code < 200 || code >= 300) {
                return UpdateCheckResult.error(
                    UpdateCheckResult.Status.API_ERROR,
                    installedVer,
                    "GitHub update server returned HTTP " + code + "."
                );
            }

            StringBuilder sb = new StringBuilder();
            try (InputStream is = conn.getInputStream();
                 BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) {
                    sb.append(line).append('\n');
                }
            }
            String jsonBody = sb.toString();
            UpdateCheckResult parsed = UpdateSecurityValidator.parseLatestReleaseJson(jsonBody, installedVer);
            if (parsed.status == UpdateCheckResult.Status.UPDATE_AVAILABLE
                || parsed.status == UpdateCheckResult.Status.UP_TO_DATE) {
                appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putLong(KEY_LAST_API_CHECK_MS, System.currentTimeMillis())
                    .putString(KEY_CACHED_RELEASE_JSON, jsonBody)
                    .apply();
            }
            return parsed;
        } catch (Exception e) {
            return UpdateCheckResult.error(
                UpdateCheckResult.Status.API_ERROR,
                installedVer,
                "Could not reach GitHub Releases."
            );
        } finally {
            if (conn != null) {
                try { conn.disconnect(); } catch (Exception ignored) {}
            }
        }
    }

    @SuppressWarnings("deprecation")
    private boolean isNetworkConnected() {
        try {
            ConnectivityManager cm = (ConnectivityManager) appContext.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return false;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                Network network = cm.getActiveNetwork();
                if (network == null) return false;
                NetworkCapabilities caps = cm.getNetworkCapabilities(network);
                return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
            }
            NetworkInfo active = cm.getActiveNetworkInfo();
            return active != null && active.isConnected();
        } catch (Exception e) {
            return false;
        }
    }
}
