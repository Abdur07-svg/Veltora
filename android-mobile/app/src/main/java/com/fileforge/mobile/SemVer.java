package com.fileforge.mobile;

/**
 * Strict semantic version parser and comparator (major.minor.patch).
 * Handles tags such as "v1.2.0", "1.2.0", "v1.14.0", or "1.2".
 */
public final class SemVer {
    private SemVer() {}

    public static String normalize(String raw) {
        if (raw == null) return "";
        String s = raw.trim();
        if (s.startsWith("v") || s.startsWith("V")) {
            s = s.substring(1).trim();
        }
        int plus = s.indexOf('+');
        if (plus >= 0) s = s.substring(0, plus).trim();
        int dash = s.indexOf('-');
        if (dash >= 0) s = s.substring(0, dash).trim();
        return s;
    }

    public static int[] parse(String raw) {
        String clean = normalize(raw);
        if (clean.isEmpty()) return null;
        String[] parts = clean.split("\\.");
        if (parts.length == 0 || parts.length > 4) return null;

        int[] nums = new int[]{0, 0, 0};
        try {
            for (int i = 0; i < Math.min(3, parts.length); i++) {
                String p = parts[i].trim();
                if (p.isEmpty()) return null;
                int val = Integer.parseInt(p);
                if (val < 0) return null;
                nums[i] = val;
            }
            return nums;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /**
     * Compares remoteVersion against currentVersion.
     * Returns > 0 if remote > current, 0 if equal or unparseable, < 0 if remote < current.
     */
    public static int compare(String currentVersion, String remoteVersion) {
        int[] cur = parse(currentVersion);
        int[] rem = parse(remoteVersion);
        if (cur == null || rem == null) {
            return 0;
        }
        for (int i = 0; i < 3; i++) {
            if (rem[i] != cur[i]) {
                return Integer.compare(rem[i], cur[i]);
            }
        }
        return 0;
    }

    public static boolean isUpdateAvailable(String currentVersion, String remoteVersion) {
        return compare(currentVersion, remoteVersion) > 0;
    }
}
