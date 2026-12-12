package ac.id.uns.kbr.dokumen;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.stereotype.Component;

import ac.id.uns.kbr.api.dto.DokumenBagian;
import ac.id.uns.kbr.api.dto.DokumenReferensi;

/** Pengganti placeholder dan pemformatan tampilan dokumen. */
@Component
public class DokumenRenderer {

    private static final Pattern PLACEHOLDER = Pattern.compile("\\{([a-zA-Z0-9_]+)}");
    private static final String[] BULAN = {
        "Januari", "Februari", "Maret", "April", "Mei", "Juni",
        "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    };

    public String isi(String template, Map<String, String> nilai) {
        if (template == null || template.isBlank()) {
            return "";
        }
        List<String> hasil = new ArrayList<>();
        for (String baris : template.split("\n", -1)) {
            Matcher awal = PLACEHOLDER.matcher(baris);
            boolean ada = false;
            boolean hilang = false;
            while (awal.find()) {
                ada = true;
                if (!Kondisi.ada(nilai.get(awal.group(1)))) {
                    hilang = true;
                }
            }
            if (!ada) {
                hasil.add(baris);
                continue;
            }
            if (hilang) {
                String sisa = PLACEHOLDER.matcher(baris).replaceAll("").trim();
                if (sisa.isEmpty()
                        || (sisa.length() <= 90
                                && sisa.matches(
                                        "^[\\p{L}\\p{N} .,()/\\-]{0,90}:\\s*[.,;]?\\s*$"))) {
                    continue;
                }
            }
            Matcher isi = PLACEHOLDER.matcher(baris);
            StringBuffer buffer = new StringBuffer();
            while (isi.find()) {
                String value = nilai.get(isi.group(1));
                isi.appendReplacement(buffer,
                        Matcher.quoteReplacement(Kondisi.ada(value) ? value : "tidak diisi"));
            }
            isi.appendTail(buffer);
            hasil.add(buffer.toString().replaceAll("\\s+$", ""));
        }
        return String.join("\n", hasil)
                .replaceAll("\n{3,}", "\n\n")
                .strip();
    }

    public String susunDraf(String judul, List<DokumenBagian> bagian) {
        StringBuilder draf = new StringBuilder("# ").append(judul).append("\n\n");
        for (DokumenBagian item : bagian) {
            if (!"header".equals(item.tipe()) && !"signature".equals(item.tipe())) {
                draf.append("## ").append(item.judul()).append("\n\n");
            }
            draf.append(item.teks()).append("\n\n");
            List<String> pasal = item.referensi().stream()
                    .filter(DokumenReferensi::ditemukan)
                    .map(DokumenReferensi::pasal)
                    .filter(Kondisi::ada)
                    .distinct()
                    .toList();
            if (!pasal.isEmpty() && !sudahMemuat(item.teks(), pasal)) {
                draf.append("Rujukan: ").append(String.join("; ", pasal)).append("\n\n");
            }
        }
        draf.append("Draf, bukan nasihat hukum.");
        return draf.toString();
    }

    public String tampil(Object value, String tipe, String format) {
        if (value == null) {
            return null;
        }
        if (value instanceof List<?> list) {
            return list.stream().map(String::valueOf).reduce((a, b) -> a + ", " + b).orElse("");
        }
        if ("idr".equals(format)) {
            return idr(value);
        }
        if ("boolean".equals(tipe) || value instanceof Boolean) {
            return Boolean.parseBoolean(String.valueOf(value)) ? "ya" : "tidak";
        }
        if ("date".equals(tipe)) {
            return tanggal(String.valueOf(value));
        }
        if (value instanceof BigDecimal desimal) {
            return desimal(desimal);
        }
        if (value instanceof Number angka) {
            BigDecimal desimal = new BigDecimal(angka.toString());
            return desimal.stripTrailingZeros().scale() > 0
                    ? desimal(desimal)
                    : desimal.toBigInteger().toString();
        }
        return String.valueOf(value);
    }

    public String idr(Object value) {
        BigDecimal angka = Kondisi.angka(value);
        if (angka == null) {
            return String.valueOf(value);
        }
        BigDecimal bulat = angka.setScale(0, RoundingMode.HALF_UP);
        boolean negatif = bulat.signum() < 0;
        String digit = bulat.abs().toBigInteger().toString();
        StringBuilder hasil = new StringBuilder();
        for (int i = 0; i < digit.length(); i++) {
            if (i > 0 && (digit.length() - i) % 3 == 0) {
                hasil.append('.');
            }
            hasil.append(digit.charAt(i));
        }
        return (negatif ? "-Rp " : "Rp ") + hasil;
    }

    public String tanggal(String iso) {
        try {
            LocalDate tanggal = LocalDate.parse(iso);
            return tanggal.getDayOfMonth() + " "
                    + BULAN[tanggal.getMonthValue() - 1] + " "
                    + tanggal.getYear();
        } catch (DateTimeParseException exc) {
            return iso;
        }
    }

    public String hari(String iso) {
        try {
            LocalDate tanggal = LocalDate.parse(iso);
            return switch (tanggal.getDayOfWeek()) {
                case MONDAY -> "Senin";
                case TUESDAY -> "Selasa";
                case WEDNESDAY -> "Rabu";
                case THURSDAY -> "Kamis";
                case FRIDAY -> "Jumat";
                case SATURDAY -> "Sabtu";
                case SUNDAY -> "Minggu";
            };
        } catch (DateTimeParseException exc) {
            return iso;
        }
    }

    private static String desimal(BigDecimal value) {
        return value.stripTrailingZeros().toPlainString().replace('.', ',');
    }

    private static boolean sudahMemuat(String teks, List<String> pasal) {
        for (String item : pasal) {
            if (teks.contains(item)) {
                return true;
            }
            int pertama = item.indexOf("Pasal");
            if (pertama > 0 && teks.contains(item.substring(pertama))) {
                return true;
            }
        }
        return false;
    }
}
