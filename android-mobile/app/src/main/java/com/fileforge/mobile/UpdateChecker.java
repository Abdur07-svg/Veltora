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
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.net.ssl.HttpsURLConnection;

/**
 * Fetches Veltora's latest published GitHub Release over HTTPS,
 * manages 12-hour check cooldown in SharedPreferences, and handles offline/rate-limit states.
 */
public final class UpdateChecker {
    public static final String LATEST_RELEASE_API_URL =
        "https://api.github.com/repos/abdur07-svg/Veltora/releases/latest";

    private static final String PREFS_NAME = "veltora_update_prefs";
    private static final String KEY_LAST_SUCCESS_CHECK_MS = "last_success_check_ms";
    private static final long CHECK_COOLDOWN_MS = 12L * 60L * 60L * 1000L; // 12 hours

    public interface Callback {
        void onResult(UpdateCheckResult result, boolean isManual);
    }

    private final Context appContext;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final AtomicBoolean checkInFlight = new AtomicBoolean(false);
    private volatile boolean laterDismissedInSession = false;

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

    public void markLaterDismissedForSession() {
        this.laterDismissedInSession = true;
    }

    public boolean isAutoCheckAllowedNow() {
        if (laterDismissedInSession || checkInFlight.get()) {
            return false;
        }
        SharedPreferences prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        long lastCheckMs = prefs.getLong(KEY_LAST_SUCCESS_CHECK_MS, 0L);
        long now = System.currentTimeMillis();
        return (now - lastCheckMs) >= CHECK_COOLDOWN_MS;
    }

    public void checkAutoIfDue(Callback callback) {
        if (!isAutoCheckAllowedNow()) return;
        runCheck(false, callback);
    }

    public void checkManually(Callback callback) {
        runCheck(true, callback);
    }

    private void runCheck(final boolean isManual, final Callback callback) {
        if (!checkInFlight.compareAndSet(false, true)) {
            if (isManual && callback != null) {
                mainHandler.post(new Runnable() {
                    @Override
                    public void run() {
                        callback.onResult(
                            UpdateCheckResult.error(UpdateCheckResult.Status.API_ERROR, getInstalledVersionName(), "Update check already in progress."),
                            true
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
                    if (result.status == UpdateCheckResult.Status.UPDATE_AVAILABLE
                        || result.status == UpdateCheckResult.Status.UP_TO_DATE) {
                        appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                            .edit()
                            .putLong(KEY_LAST_SUCCESS_CHECK_MS, System.currentTimeMillis())
                            .apply();
                    }
                } catch (Exception e) {
                    result = UpdateCheckResult.error(
                        UpdateCheckResult.Status.API_ERROR,
                        installedVer,
                        "Unable to check for updates right now."
                    );
                } finally {
                    checkInFlight.set(false);
                }

                final UpdateCheckResult finalResult = result;
                if (callback != null) {
                    mainHandler.post(new Runnable() {
                        @Override
                        public void run() {
                            callback.onResult(finalResult, isManual);
                        }
                    });
                }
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
            return UpdateSecurityValidator.parseLatestReleaseJson(sb.toString(), installedVer);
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
