package ac.id.uns.kbr.dokumen;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/** Evaluator kondisi terbatas untuk template, tanpa ekspresi bebas. */
public final class Kondisi {

    private Kondisi() {
    }

    public static boolean penuh(Map<String, Object> kondisi, Map<String, Object> nilai) {
        return penuh(kondisi, nilai, List.of());
    }

    public static boolean penuh(
            Map<String, Object> kondisi, Map<String, Object> nilai, List<String> hak) {
        if (kondisi == null || kondisi.isEmpty()) {
            return true;
        }
        if (kondisi.containsKey("inferred_right")) {
            String hakDiminta = teks(kondisi.get("inferred_right"));
            return hak != null && hak.contains(hakDiminta);
        }
        if (kondisi.containsKey("all_values_present")) {
            for (String nama : daftar(kondisi.get("all_values_present"))) {
                if (!ada(nilai.get(nama))) {
                    return false;
                }
            }
            return true;
        }
        if (kondisi.containsKey("field")) {
            Object value = nilai.get(teks(kondisi.get("field")));
            if (kondisi.containsKey("equals")) {
                return sama(value, kondisi.get("equals"));
            }
            if (kondisi.containsKey("in")) {
                return daftar(kondisi.get("in")).contains(teks(value));
            }
            if (kondisi.containsKey("gt")) {
                BigDecimal kiri = angka(value);
                BigDecimal kanan = angka(kondisi.get("gt"));
                return kiri != null && kanan != null && kiri.compareTo(kanan) > 0;
            }
        }
        return false;
    }

    public static boolean ada(Object value) {
        if (value == null) {
            return false;
        }
        if (value instanceof String teks) {
            return !teks.isBlank();
        }
        if (value instanceof List<?> list) {
            return !list.isEmpty();
        }
        return true;
    }

    public static boolean sama(Object kiri, Object kanan) {
        if (kiri == null || kanan == null) {
            return kiri == kanan;
        }
        if (kiri instanceof Boolean || kanan instanceof Boolean) {
            return String.valueOf(kiri).equalsIgnoreCase(String.valueOf(kanan));
        }
        BigDecimal a = angka(kiri);
        BigDecimal b = angka(kanan);
        if (a != null && b != null) {
            return a.compareTo(b) == 0;
        }
        return String.valueOf(kiri).equals(String.valueOf(kanan));
    }

    public static BigDecimal angka(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof BigDecimal desimal) {
            return desimal;
        }
        if (value instanceof Number number) {
            return new BigDecimal(number.toString());
        }
        try {
            return new BigDecimal(String.valueOf(value));
        } catch (NumberFormatException exc) {
            return null;
        }
    }

    private static List<String> daftar(Object value) {
        if (value instanceof List<?> list) {
            return list.stream().map(String::valueOf).toList();
        }
        return List.of();
    }

    private static String teks(Object value) {
        return value == null ? "" : String.valueOf(value);
    }
}
