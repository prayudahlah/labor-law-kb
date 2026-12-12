package ac.id.uns.kbr.dokumen;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Component;

import ac.id.uns.kbr.api.error.ValidationError;
import ac.id.uns.kbr.api.error.ValidationException;
import ac.id.uns.kbr.dokumen.DokumenTemplate.FieldSpec;

/**
 * Validasi input pengguna terhadap kontrak typed template.
 *
 * <p>Semua nilai dikembalikan sebagai tipe Java yang aman untuk inferensi:
 * integer, decimal, boolean, tanggal/jam ISO, dan teks. Nilai turunan tidak
 * pernah diterima dari {@code fakta}.
 */
@Component
public class DokumenValidator {

    private final ReferensiService referensi;

    public DokumenValidator(ReferensiService referensi) {
        this.referensi = referensi;
    }

    public record Hasil(
            Map<String, Object> nilai,
            List<String> peringatan) {
    }

    public Hasil validasi(DokumenTemplate template, Map<String, Object> fakta) {
        List<ValidationError> errors = new ArrayList<>();
        List<String> peringatan = new ArrayList<>();
        Map<String, Object> nilai = new LinkedHashMap<>();

        Set<String> namaField = new LinkedHashSet<>();
        template.fields().forEach(field -> namaField.add(field.nama()));
        Set<String> namaValue = new LinkedHashSet<>();
        template.values().forEach(value -> namaValue.add(value.nama()));

        for (String kunci : fakta.keySet()) {
            if (namaField.contains(kunci)) {
                continue;
            }
            if (namaValue.contains(kunci)) {
                errors.add(error(kunci,
                        "Nilai " + kunci + " dihitung server dan tidak boleh diisi", fakta.get(kunci)));
            } else {
                errors.add(error(kunci, "Field tidak dikenal: " + kunci, fakta.get(kunci)));
            }
        }

        for (FieldSpec field : template.fields()) {
            Object mentah = fakta.get(field.nama());
            boolean wajib = field.wajib()
                    || (!field.wajibSaat().isEmpty()
                            && Kondisi.penuh(field.wajibSaat(), nilai, List.of()));
            if (mentah == null) {
                if (wajib) {
                    errors.add(missing(field.nama()));
                }
                continue;
            }
            if (mentah instanceof String teks && teks.isBlank()) {
                if (wajib) {
                    errors.add(missing(field.nama()));
                }
                continue;
            }
            Object hasil = koersi(field, mentah, errors);
            if (hasil == null) {
                continue;
            }
            nilai.put(field.nama(), hasil);
            batas(field, hasil, errors);
            if (field.harusSama() != null
                    && !Kondisi.sama(hasil, field.harusSama())) {
                errors.add(error(field.nama(),
                        "Nilai " + field.nama() + " harus " + field.harusSama(),
                        hasil));
            }
        }

        validasiTambahan(template, nilai, errors, peringatan);
        if (!errors.isEmpty()) {
            throw new ValidationException(errors);
        }
        return new Hasil(nilai, peringatan);
    }

    private Object koersi(FieldSpec field, Object mentah, List<ValidationError> errors) {
        try {
            return switch (field.tipe()) {
                case "text", "textarea" -> teks(field, mentah, errors);
                case "date" -> tanggal(field, mentah, errors);
                case "time" -> jam(field, mentah, errors);
                case "integer" -> bilanganBulat(field, mentah, errors);
                case "decimal" -> desimal(field, mentah, errors);
                case "boolean" -> booleanNilai(field, mentah, errors);
                case "select" -> pilihan(field, mentah, errors);
                default -> null;
            };
        } catch (RuntimeException exc) {
            errors.add(error(field.nama(), "Nilai tidak valid: " + mentah, mentah));
            return null;
        }
    }

    private String teks(FieldSpec field, Object mentah, List<ValidationError> errors) {
        if (!(mentah instanceof String)) {
            errors.add(error(field.nama(), "Field harus berupa teks", mentah));
            return null;
        }
        return (String) mentah;
    }

    private String tanggal(FieldSpec field, Object mentah, List<ValidationError> errors) {
        if (!(mentah instanceof String teks)) {
            errors.add(error(field.nama(), "Tanggal harus berupa string ISO", mentah));
            return null;
        }
        try {
            LocalDate.parse(teks);
            return teks;
        } catch (DateTimeParseException exc) {
            errors.add(error(field.nama(), "Tanggal harus berformat YYYY-MM-DD", mentah));
            return null;
        }
    }

    private String jam(FieldSpec field, Object mentah, List<ValidationError> errors) {
        if (!(mentah instanceof String teks)) {
            errors.add(error(field.nama(), "Jam harus berupa string HH:mm", mentah));
            return null;
        }
        try {
            LocalTime.parse(teks);
            return teks;
        } catch (DateTimeParseException exc) {
            errors.add(error(field.nama(), "Jam harus berformat HH:mm", mentah));
            return null;
        }
    }

    private Integer bilanganBulat(FieldSpec field, Object mentah, List<ValidationError> errors) {
        BigDecimal angka = Kondisi.angka(mentah);
        if (angka == null) {
            errors.add(error(field.nama(), "Field harus berupa angka bulat", mentah));
            return null;
        }
        if (angka.stripTrailingZeros().scale() > 0) {
            errors.add(error(field.nama(), "Field harus berupa bilangan bulat", mentah));
            return null;
        }
        return angka.intValue();
    }

    private BigDecimal desimal(FieldSpec field, Object mentah, List<ValidationError> errors) {
        BigDecimal angka = Kondisi.angka(mentah);
        if (angka == null) {
            errors.add(error(field.nama(), "Field harus berupa angka", mentah));
        }
        return angka;
    }

    private Boolean booleanNilai(FieldSpec field, Object mentah, List<ValidationError> errors) {
        if (mentah instanceof Boolean nilai) {
            return nilai;
        }
        if (mentah instanceof String teks
                && (teks.equalsIgnoreCase("true") || teks.equalsIgnoreCase("false"))) {
            return Boolean.parseBoolean(teks);
        }
        errors.add(error(field.nama(), "Field harus berupa boolean", mentah));
        return null;
    }

    private String pilihan(FieldSpec field, Object mentah, List<ValidationError> errors) {
        if (!(mentah instanceof String teks)) {
            errors.add(error(field.nama(), "Field harus berupa teks pilihan", mentah));
            return null;
        }
        List<String> opsi = opsi(field);
        if (!opsi.isEmpty() && !opsi.contains(teks)) {
            errors.add(error(field.nama(),
                    "Nilai harus salah satu dari: " + String.join(", ", opsi), mentah));
            return null;
        }
        return teks;
    }

    private List<String> opsi(FieldSpec field) {
        if (!field.pilihan().isEmpty()) {
            return field.pilihan();
        }
        if ("ontology:AlasanPHK".equals(field.sumberPilihan())) {
            return referensi.alasanPhk();
        }
        return List.of();
    }

    private void batas(FieldSpec field, Object nilai, List<ValidationError> errors) {
        BigDecimal angka = Kondisi.angka(nilai);
        if (angka == null) {
            return;
        }
        if (field.minimum() != null && angka.compareTo(field.minimum()) < 0) {
            errors.add(error(field.nama(),
                    "Nilai minimal " + field.minimum().toPlainString(), nilai));
        }
        if (field.maximum() != null && angka.compareTo(field.maximum()) > 0) {
            errors.add(error(field.nama(),
                    "Nilai maksimal " + field.maximum().toPlainString(), nilai));
        }
        if (field.minimumEksklusif() != null
                && angka.compareTo(field.minimumEksklusif()) <= 0) {
            errors.add(error(field.nama(),
                    "Nilai harus lebih dari " + field.minimumEksklusif().toPlainString(), nilai));
        }
    }

    private void validasiTambahan(
            DokumenTemplate template,
            Map<String, Object> nilai,
            List<ValidationError> errors,
            List<String> peringatan) {
        List<String> aturan = template.validation();

        if (aturan.contains("supported_pkwtt_case_only")) {
            Object kontrak = nilai.get("bentuk_hubungan_kerja");
            if (kontrak != null && !"PKWTT".equals(kontrak)) {
                errors.add(error("bentuk_hubungan_kerja",
                        "Dokumen PHK baru mendukung PKWTT; PKWT belum divalidasi", kontrak));
            }
        }

        if (aturan.contains("reason_supported_by_calculation_provider")) {
            Object alasan = nilai.get("alasan_phk");
            if (alasan != null && !referensi.alasanPhk().contains(alasan)) {
                errors.add(error("alasan_phk",
                        "Alasan PHK tidak didukung calculation provider: " + alasan, alasan));
            }
        }

        if (aturan.contains("annual_balance_only_for_annual_leave")) {
            if (!"tahunan".equals(nilai.get("jenis_cuti"))
                    && nilai.get("sisa_cuti_sebelum") != null) {
                errors.add(error("sisa_cuti_sebelum",
                        "Saldo cuti tahunan hanya diisi untuk cuti tahunan",
                        nilai.get("sisa_cuti_sebelum")));
            }
        }

        if (aturan.contains("date_order")) {
            LocalDate mulai = tanggalAtauNull(nilai.get("tanggal_mulai"));
            LocalDate selesai = tanggalAtauNull(nilai.get("tanggal_selesai"));
            if (mulai != null && selesai != null && selesai.isBefore(mulai)) {
                errors.add(error("tanggal_selesai",
                        "Tanggal selesai tidak boleh sebelum tanggal mulai",
                        nilai.get("tanggal_selesai")));
            }
        }

        if (aturan.contains("return_date_after_leave")) {
            LocalDate selesai = tanggalAtauNull(nilai.get("tanggal_selesai"));
            LocalDate kembali = tanggalAtauNull(nilai.get("tanggal_masuk_kembali"));
            if (selesai != null && kembali != null && !kembali.isAfter(selesai)) {
                errors.add(error("tanggal_masuk_kembali",
                        "Tanggal kembali harus setelah tanggal selesai cuti",
                        nilai.get("tanggal_masuk_kembali")));
            }
        }

        if (aturan.contains("contract_date_and_time_order")) {
            LocalDate perjanjian = tanggalAtauNull(nilai.get("tanggal_perjanjian"));
            LocalDate mulaiKerja = tanggalAtauNull(nilai.get("tanggal_mulai_kerja"));
            LocalDate mulaiKontrak = tanggalAtauNull(nilai.get("tanggal_mulai_kontrak"));
            LocalDate mulai = mulaiKerja != null ? mulaiKerja : mulaiKontrak;
            if (perjanjian != null && mulai != null && mulai.isBefore(perjanjian)) {
                errors.add(error("tanggal_perjanjian",
                        "Tanggal mulai kerja tidak boleh sebelum tanggal perjanjian",
                        nilai.get("tanggal_perjanjian")));
            }
            LocalTime jamMulai = jamAtauNull(nilai.get("jam_mulai"));
            LocalTime jamSelesai = jamAtauNull(nilai.get("jam_selesai"));
            if (jamMulai != null && jamSelesai != null && !jamSelesai.isAfter(jamMulai)) {
                errors.add(error("jam_selesai",
                        "Jam selesai harus setelah jam mulai",
                        nilai.get("jam_selesai")));
            }
        }

        if (aturan.contains("pkwt_end_after_start")) {
            LocalDate mulai = tanggalAtauNull(nilai.get("tanggal_mulai_kontrak"));
            LocalDate akhir = tanggalAtauNull(nilai.get("tanggal_akhir_kontrak"));
            if (mulai != null && akhir != null && !akhir.isAfter(mulai)) {
                errors.add(error("tanggal_akhir_kontrak",
                        "Tanggal akhir kontrak harus setelah tanggal mulai",
                        nilai.get("tanggal_akhir_kontrak")));
            }
        }

        if (aturan.contains("prior_notice_date_order")) {
            LocalDate beritahu = tanggalAtauNull(nilai.get("tanggal_pemberitahuan"));
            LocalDate efektif = tanggalAtauNull(nilai.get("tanggal_efektif"));
            if (beritahu != null && efektif != null && beritahu.isAfter(efektif)) {
                errors.add(error("tanggal_pemberitahuan",
                        "Tanggal pemberitahuan tidak boleh setelah tanggal efektif",
                        nilai.get("tanggal_pemberitahuan")));
            }
        }

        if (aturan.contains("review_probation_limit_from_kb")) {
            BigDecimal bulan = Kondisi.angka(nilai.get("masa_percobaan_bulan"));
            if (bulan != null && bulan.compareTo(BigDecimal.valueOf(3)) > 0) {
                peringatan.add("Masa percobaan melebihi 3 bulan; cocokkan dengan ketentuan KB sebelum dipakai.");
            }
        }

        if (aturan.contains("review_minimum_wage_and_work_schedule")) {
            peringatan.add("Upah minimum dan jadwal kerja perlu dicek manual terhadap ketentuan yang berlaku.");
        }
        if (aturan.contains("review_contract_term_and_actual_extensions")) {
            peringatan.add("Batas jangka waktu dan riwayat perpanjangan kontrak perlu dicek manual.");
        }
        if (aturan.contains("review_work_schedule")) {
            peringatan.add("Jadwal kerja pada peraturan perusahaan perlu dicek manual.");
        }
        if (aturan.contains("review_company_policy")) {
            peringatan.add("Kebijakan perusahaan pada peraturan perusahaan perlu dicek manual.");
        }
        if (aturan.contains("effective_date_order_review")) {
            LocalDate surat = tanggalAtauNull(nilai.get("tanggal_surat"));
            LocalDate berlaku = tanggalAtauNull(nilai.get("tanggal_berlaku"));
            if (surat != null && berlaku != null && berlaku.isBefore(surat)) {
                peringatan.add("Tanggal berlaku mendahului tanggal surat. "
                        + "Periksa dasar dan prosedur penerapan surut sebelum dokumen dipakai.");
            }
        }
        if (aturan.contains("effective_date_review")) {
            peringatan.add("Tanggal efektif PHK perlu dicek manual terhadap prosedur yang berlaku.");
        }
        if (aturan.contains("no_calendar_day_subtraction")) {
            // Sengaja tidak menghitung tanggal: durasi cuti adalah input pengguna.
        }

        if (aturan.contains("positive_wage_total")) {
            BigDecimal pokok = Kondisi.angka(nilai.get("gaji_pokok"));
            BigDecimal tetap = Kondisi.angka(nilai.get("tunjangan_tetap"));
            BigDecimal tidakTetap = Kondisi.angka(nilai.get("tunjangan_tidak_tetap"));
            if (pokok != null && tetap != null && tidakTetap != null) {
                BigDecimal total = pokok.add(tetap).add(tidakTetap);
                if (total.signum() <= 0) {
                    errors.add(error("gaji_pokok",
                            "Total upah harus lebih dari 0", nilai.get("gaji_pokok")));
                }
            }
        }

        if (aturan.contains("wage_composition_review")) {
            BigDecimal pokok = Kondisi.angka(nilai.get("gaji_pokok"));
            BigDecimal tetap = Kondisi.angka(nilai.get("tunjangan_tetap"));
            if (pokok != null && tetap != null) {
                BigDecimal dasar = pokok.add(tetap);
                if (dasar.signum() > 0) {
                    BigDecimal batas = dasar.multiply(BigDecimal.valueOf(0.75));
                    if (pokok.compareTo(batas) < 0) {
                        peringatan.add("Upah pokok kurang dari 75% dari upah pokok + tunjangan tetap; "
                                + "periksa komposisi upah terhadap ketentuan yang berlaku.");
                    }
                }
            }
        }

        if (aturan.contains("minimum_wage_review")) {
            BigDecimal minimum = Kondisi.angka(nilai.get("upah_minimum"));
            if (minimum == null) {
                peringatan.add("UMP/UMK tidak diisi; kesesuaian upah minimum belum diperiksa.");
            } else {
                peringatan.add("UMP/UMK yang diisi tidak diverifikasi sistem; "
                        + "kesesuaian upah minimum perlu dicek manual.");
            }
        }

        if (aturan.contains("nonnegative_wage_components")) {
            for (String nama : List.of("upah_pokok", "tunjangan_tetap", "tunjangan_tidak_tetap")) {
                BigDecimal angka = Kondisi.angka(nilai.get(nama));
                if (angka != null && angka.signum() < 0) {
                    errors.add(error(nama, "Komponen upah tidak boleh negatif", nilai.get(nama)));
                }
            }
        }
    }

    private static LocalDate tanggalAtauNull(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return LocalDate.parse(String.valueOf(value));
        } catch (DateTimeParseException exc) {
            return null;
        }
    }

    private static LocalTime jamAtauNull(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return LocalTime.parse(String.valueOf(value));
        } catch (DateTimeParseException exc) {
            return null;
        }
    }

    private static ValidationError missing(String field) {
        return new ValidationError(
                "missing",
                List.of("body", "fakta", field),
                "Field required",
                null,
                null);
    }

    private static ValidationError error(String field, String pesan, Object input) {
        return new ValidationError(
                "value_error",
                List.of("body", "fakta", field),
                pesan,
                input,
                null);
    }
}
