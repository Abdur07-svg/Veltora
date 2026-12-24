package com.fileforge.mobile;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.Locale;

/**
 * Renders branded Veltora update prompt, download progress,
 * Android unknown-apps permission prompt, and friendly error dialogs.
 */
public final class UpdateDialogUi {
    public interface UpdatePromptActions {
        void onUpdateNow();
        void onLater();
    }

    public interface CancelAction {
        void onCancel();
    }

    public interface PermissionActions {
        void onOpenSettings();
        void onDismiss();
    }

    private final Activity activity;
    private volatile boolean isDarkTheme = true;
    private AlertDialog currentDialog = null;
    private ProgressBar downloadBar = null;
    private TextView downloadStatusTv = null;

    public UpdateDialogUi(Activity activity) {
        this.activity = activity;
    }

    public void setDarkTheme(boolean dark) {
        this.isDarkTheme = dark;
    }

    public void dismissActiveDialog() {
        if (currentDialog != null) {
            try {
                if (currentDialog.isShowing()) {
                    currentDialog.dismiss();
                }
            } catch (Exception ignored) {}
            currentDialog = null;
        }
        downloadBar = null;
        downloadStatusTv = null;
    }

    public boolean isShowing() {
        return currentDialog != null && currentDialog.isShowing();
    }

    public void showUpdateAvailable(final UpdateCheckResult result, final UpdatePromptActions actions) {
        if (activity == null || activity.isFinishing() || result == null || result.info == null) return;
        if (isShowing()) return;

        final UpdateCheckResult.UpdateInfo info = result.info;
        final Palette pal = Palette.of(isDarkTheme);

        LinearLayout card = buildCardContainer(pal);

        // Top Header with Veltora App Icon
        LinearLayout headerRow = new LinearLayout(activity);
        headerRow.setOrientation(LinearLayout.HORIZONTAL);
        headerRow.setGravity(Gravity.CENTER_VERTICAL);

        ImageView iconView = new ImageView(activity);
        int iconPx = dp(44);
        LinearLayout.LayoutParams iconLp = new LinearLayout.LayoutParams(iconPx, iconPx);
        iconLp.setMarginEnd(dp(12));
        iconView.setLayoutParams(iconLp);
        iconView.setImageResource(R.mipmap.ic_launcher);
        headerRow.addView(iconView);

        LinearLayout titleCol = new LinearLayout(activity);
        titleCol.setOrientation(LinearLayout.VERTICAL);

        TextView titleTv = new TextView(activity);
        titleTv.setText("A New Update is Available!");
        titleTv.setTextColor(pal.textPrimary);
        titleTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17.5f);
        titleTv.setTypeface(null, Typeface.BOLD);
        titleCol.addView(titleTv);

        TextView subtitleTv = new TextView(activity);
        subtitleTv.setText("Veltora Update Ready");
        subtitleTv.setTextColor(pal.coral);
        subtitleTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        subtitleTv.setTypeface(null, Typeface.BOLD);
        titleCol.addView(subtitleTv);

        headerRow.addView(titleCol);
        card.addView(headerRow);

        TextView descTv = new TextView(activity);
        descTv.setText("A new version of Veltora is ready to install.");
        descTv.setTextColor(pal.textSecondary);
        descTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        descTv.setPadding(0, dp(12), 0, dp(10));
        card.addView(descTv);

        // Version Comparison Box
        LinearLayout verBox = new LinearLayout(activity);
        verBox.setOrientation(LinearLayout.VERTICAL);
        verBox.setBackground(roundedRect(pal.surfaceElevated, pal.border, dp(12), dp(1)));
        verBox.setPadding(dp(12), dp(10), dp(12), dp(10));

        TextView curVerTv = new TextView(activity);
        curVerTv.setText("Current Version: " + SemVer.normalize(result.installedVersion));
        curVerTv.setTextColor(pal.textSecondary);
        curVerTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        verBox.addView(curVerTv);

        TextView latestVerTv = new TextView(activity);
        String sizeLabel = info.apkSizeBytes > 0 ? (" (" + formatMb(info.apkSizeBytes) + ")") : "";
        latestVerTv.setText("Latest Version: " + SemVer.normalize(info.versionName) + sizeLabel);
        latestVerTv.setTextColor(pal.textPrimary);
        latestVerTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        latestVerTv.setTypeface(null, Typeface.BOLD);
        latestVerTv.setPadding(0, dp(3), 0, 0);
        verBox.addView(latestVerTv);

        card.addView(verBox);

        // What's New Scrollable Box
        TextView whatsNewLabel = new TextView(activity);
        whatsNewLabel.setText("What's New:");
        whatsNewLabel.setTextColor(pal.textPrimary);
        whatsNewLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        whatsNewLabel.setTypeface(null, Typeface.BOLD);
        whatsNewLabel.setPadding(0, dp(12), 0, dp(6));
        card.addView(whatsNewLabel);

        ScrollView notesScroll = new ScrollView(activity);
        LinearLayout.LayoutParams scrollLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        notesScroll.setLayoutParams(scrollLp);
        notesScroll.setBackground(roundedRect(pal.surfaceElevated, pal.border, dp(10), dp(1)));
        notesScroll.setPadding(dp(12), dp(10), dp(12), dp(10));

        TextView notesTv = new TextView(activity);
        notesTv.setText(formatReleaseNotes(info.releaseNotes));
        notesTv.setTextColor(pal.textSecondary);
        notesTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        notesTv.setLineSpacing(dp(2), 1.08f);
        notesTv.setMaxLines(12);
        notesTv.setEllipsize(TextUtils.TruncateAt.END);
        notesScroll.addView(notesTv);
        card.addView(notesScroll);

        // Buttons Row: Remind Me Later + Update Now
        LinearLayout btnRow = new LinearLayout(activity);
        btnRow.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams btnRowLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        btnRowLp.topMargin = dp(16);
        btnRow.setLayoutParams(btnRowLp);

        Button laterBtn = buildSecondaryButton("Remind Me Later", pal);
        LinearLayout.LayoutParams leftLp = new LinearLayout.LayoutParams(0, dp(44), 1.15f);
        leftLp.setMarginEnd(dp(8));
        laterBtn.setLayoutParams(leftLp);

        Button updateBtn = buildPrimaryButton("Update Now", pal);
        LinearLayout.LayoutParams rightLp = new LinearLayout.LayoutParams(0, dp(44), 1f);
        updateBtn.setLayoutParams(rightLp);

        btnRow.addView(laterBtn);
        btnRow.addView(updateBtn);
        card.addView(btnRow);

        AlertDialog dialog = createDialogFromView(card, false);
        laterBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                dismissActiveDialog();
                if (actions != null) actions.onLater();
            }
        });
        updateBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                dismissActiveDialog();
                if (actions != null) actions.onUpdateNow();
            }
        });
        dialog.setOnCancelListener(new DialogInterface.OnCancelListener() {
            @Override
            public void onCancel(DialogInterface d) {
                currentDialog = null;
                if (actions != null) actions.onLater();
            }
        });
        currentDialog = dialog;
        dialog.show();
    }

    public void showDownloadProgress(String versionName, final CancelAction onCancel) {
        if (activity == null || activity.isFinishing()) return;
        dismissActiveDialog();

        Palette pal = Palette.of(isDarkTheme);
        LinearLayout card = buildCardContainer(pal);

        TextView titleTv = new TextView(activity);
        titleTv.setText("Downloading Veltora v" + SemVer.normalize(versionName));
        titleTv.setTextColor(pal.textPrimary);
        titleTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        titleTv.setTypeface(null, Typeface.BOLD);
        card.addView(titleTv);

        downloadStatusTv = new TextView(activity);
        downloadStatusTv.setText("Starting download via Android Download Manager...");
        downloadStatusTv.setTextColor(pal.textSecondary);
        downloadStatusTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        downloadStatusTv.setPadding(0, dp(8), 0, dp(10));
        card.addView(downloadStatusTv);

        downloadBar = new ProgressBar(activity, null, android.R.attr.progressBarStyleHorizontal);
        downloadBar.setIndeterminate(true);
        downloadBar.setMax(100);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            downloadBar.setProgressTintList(ColorStateList.valueOf(pal.coral));
            downloadBar.setIndeterminateTintList(ColorStateList.valueOf(pal.coral));
        }
        card.addView(downloadBar);

        Button cancelBtn = buildSecondaryButton("Cancel Download", pal);
        LinearLayout.LayoutParams cancelLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(42)
        );
        cancelLp.topMargin = dp(14);
        cancelBtn.setLayoutParams(cancelLp);
        card.addView(cancelBtn);

        AlertDialog dialog = createDialogFromView(card, false);
        cancelBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                dismissActiveDialog();
                if (onCancel != null) onCancel.onCancel();
            }
        });
        currentDialog = dialog;
        dialog.show();
    }

    public void updateDownloadProgress(int percent, long downloadedBytes, long totalBytes) {
        if (downloadBar == null || downloadStatusTv == null) return;
        if (percent >= 0 && totalBytes > 0) {
            downloadBar.setIndeterminate(false);
            downloadBar.setProgress(percent);
            downloadStatusTv.setText(formatMb(downloadedBytes) + " / " + formatMb(totalBytes) + " (" + percent + "%)");
        } else {
            downloadBar.setIndeterminate(true);
            downloadStatusTv.setText("Downloaded " + formatMb(downloadedBytes) + "...");
        }
    }

    public void showInstallPermissionRequired(boolean wasDeniedBefore, final PermissionActions actions) {
        if (activity == null || activity.isFinishing()) return;
        dismissActiveDialog();

        Palette pal = Palette.of(isDarkTheme);
        LinearLayout card = buildCardContainer(pal);

        TextView titleTv = new TextView(activity);
        titleTv.setText(wasDeniedBefore ? "Installation Permission Needed" : "Allow App Updates");
        titleTv.setTextColor(pal.textPrimary);
        titleTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        titleTv.setTypeface(null, Typeface.BOLD);
        card.addView(titleTv);

        TextView bodyTv = new TextView(activity);
        bodyTv.setText(
            wasDeniedBefore
                ? "Android blocked opening the installer because 'Install unknown apps' is disabled for Veltora.\n\nTo install this update:\n1. Tap Open Settings below\n2. Enable 'Allow from this source'\n3. Press Back to launch the installer"
                : "Your Veltora update APK is downloaded and verified. Android requires enabling 'Install unknown apps' for Veltora before launching the system installer."
        );
        bodyTv.setTextColor(pal.textSecondary);
        bodyTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        bodyTv.setPadding(0, dp(10), 0, dp(14));
        card.addView(bodyTv);

        LinearLayout btnRow = new LinearLayout(activity);
        btnRow.setOrientation(LinearLayout.HORIZONTAL);

        Button dismissBtn = buildSecondaryButton("Cancel", pal);
        LinearLayout.LayoutParams leftLp = new LinearLayout.LayoutParams(0, dp(42), 1f);
        leftLp.setMarginEnd(dp(8));
        dismissBtn.setLayoutParams(leftLp);

        Button openBtn = buildPrimaryButton("Open Settings", pal);
        LinearLayout.LayoutParams rightLp = new LinearLayout.LayoutParams(0, dp(42), 1.3f);
        openBtn.setLayoutParams(rightLp);

        btnRow.addView(dismissBtn);
        btnRow.addView(openBtn);
        card.addView(btnRow);

        AlertDialog dialog = createDialogFromView(card, true);
        dismissBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                dismissActiveDialog();
                if (actions != null) actions.onDismiss();
            }
        });
        openBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                dismissActiveDialog();
                if (actions != null) actions.onOpenSettings();
            }
        });
        currentDialog = dialog;
        dialog.show();
    }

    public void showNoticeDialog(String title, String message) {
        if (activity == null || activity.isFinishing()) return;
        dismissActiveDialog();

        Palette pal = Palette.of(isDarkTheme);
        LinearLayout card = buildCardContainer(pal);

        TextView titleTv = new TextView(activity);
        titleTv.setText(title);
        titleTv.setTextColor(pal.textPrimary);
        titleTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16.5f);
        titleTv.setTypeface(null, Typeface.BOLD);
        card.addView(titleTv);

        TextView msgTv = new TextView(activity);
        msgTv.setText(message);
        msgTv.setTextColor(pal.textSecondary);
        msgTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        msgTv.setPadding(0, dp(8), 0, dp(14));
        card.addView(msgTv);

        Button okBtn = buildPrimaryButton("OK", pal);
        LinearLayout.LayoutParams okLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(42)
        );
        okBtn.setLayoutParams(okLp);
        card.addView(okBtn);

        AlertDialog dialog = createDialogFromView(card, true);
        okBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                dismissActiveDialog();
            }
        });
        currentDialog = dialog;
        dialog.show();
    }

    private AlertDialog createDialogFromView(View view, boolean cancelable) {
        AlertDialog.Builder builder = new AlertDialog.Builder(activity);
        builder.setView(view);
        builder.setCancelable(cancelable);
        AlertDialog dialog = builder.create();
        Window window = dialog.getWindow();
        if (window != null) {
            window.setBackgroundDrawableResource(android.R.color.transparent);
        }
        return dialog;
    }

    private LinearLayout buildCardContainer(Palette pal) {
        LinearLayout root = new LinearLayout(activity);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackground(roundedRect(pal.surface, pal.border, dp(18), dp(1)));
        root.setPadding(dp(20), dp(18), dp(20), dp(18));
        return root;
    }

    private Button buildPrimaryButton(String label, Palette pal) {
        Button b = new Button(activity);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        b.setTypeface(null, Typeface.BOLD);
        b.setBackground(roundedRect(pal.coral, pal.coral, dp(10), 0));
        return b;
    }

    private Button buildSecondaryButton(String label, Palette pal) {
        Button b = new Button(activity);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(pal.textPrimary);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        b.setTypeface(null, Typeface.BOLD);
        b.setBackground(roundedRect(pal.surfaceElevated, pal.border, dp(10), dp(1)));
        return b;
    }

    private GradientDrawable roundedRect(int fillColor, int strokeColor, int radiusPx, int strokePx) {
        GradientDrawable gd = new GradientDrawable();
        gd.setShape(GradientDrawable.RECTANGLE);
        gd.setColor(fillColor);
        gd.setCornerRadius(radiusPx);
        if (strokePx > 0) {
            gd.setStroke(strokePx, strokeColor);
        }
        return gd;
    }

    private static String formatReleaseNotes(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return "• Improved performance\n• New tools and features\n• Bug fixes and improvements";
        }
        String[] lines = raw.replace("\r", "").split("\n");
        StringBuilder out = new StringBuilder();
        for (String line : lines) {
            String trimmed = line.trim();
            if (trimmed.isEmpty()) continue;
            if (trimmed.startsWith("### ")) trimmed = trimmed.substring(4);
            else if (trimmed.startsWith("## ")) trimmed = trimmed.substring(3);
            else if (trimmed.startsWith("# ")) trimmed = trimmed.substring(2);
            trimmed = trimmed.replace("**", "");
            if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
                trimmed = "• " + trimmed.substring(2).trim();
            }
            if (out.length() > 0) out.append('\n');
            out.append(trimmed);
        }
        return out.toString();
    }

    private static String formatMb(long bytes) {
        double mb = Math.max(0L, bytes) / (1024.0 * 1024.0);
        return String.format(Locale.US, "%.1f MB", mb);
    }

    private int dp(int val) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP, val, activity.getResources().getDisplayMetrics()
        ));
    }

    private static final class Palette {
        final int surface;
        final int surfaceElevated;
        final int border;
        final int textPrimary;
        final int textSecondary;
        final int coral;

        private Palette(int surface, int surfaceElevated, int border, int textPrimary, int textSecondary, int coral) {
            this.surface = surface;
            this.surfaceElevated = surfaceElevated;
            this.border = border;
            this.textPrimary = textPrimary;
            this.textSecondary = textSecondary;
            this.coral = coral;
        }

        static Palette of(boolean dark) {
            if (dark) {
                return new Palette(
                    Color.parseColor("#1A1C23"),
                    Color.parseColor("#242732"),
                    Color.parseColor("#353948"),
                    Color.parseColor("#F8FAFC"),
                    Color.parseColor("#A1A7B8"),
                    Color.parseColor("#FF5733")
                );
            }
            return new Palette(
                Color.parseColor("#FFFFFF"),
                Color.parseColor("#F3EEE6"),
                Color.parseColor("#E5DED3"),
                Color.parseColor("#121214"),
                Color.parseColor("#58544E"),
                Color.parseColor("#FF5733")
            );
        }
    }
}
