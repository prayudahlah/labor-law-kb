package ac.id.uns.kbr.kb;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import ac.id.uns.kbr.api.dto.ButirKetentuan;

@Service
public class NarasiService {

    private final LlmClient client;
    private final ObjectMapper mapper;

    public NarasiService(LlmClient client, ObjectMapper mapper) {
        this.client = client;
        this.mapper = mapper;
    }

    public String inferensi(
            String topik,
            List<String> hak,
            CalculationResult hasil,
            List<String> pasal,
            Map<String, Object> fakta) {
        List<String> utama = hakUtama(topik, hak);
        List<String> tambahan = hak.stream()
                .filter(item -> !utama.contains(item))
                .toList();
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("mode", "inferensi");
        payload.put("topik", topik);
        payload.put("hakUtama", labelHak(utama));
        payload.put("informasiTambahan", labelHak(tambahan));
        payload.put("rincian", rincianTampil(hasil.rincian()));
        payload.put("nominal", hasil.nominal() == null ? null : rupiah(hasil.nominal()));
        payload.put("hakBelumDihitung", labelHak(utama.stream()
                .filter(item -> "UPH".equals(item) || "UangPisah".equals(item))
                .toList()));
        payload.put("pasal", pasal);
        payload.put("catatan", "Bukan nasihat hukum.");
        if ("PHK".equals(topik)) {
            Double upah = angka(fakta == null ? null : fakta.get("upahBulanan"));
            Map<String, Object> rincian = hasil.rincian() == null ? Map.of() : hasil.rincian();
            Double bulanUp = angka(rincian.get("pesangon_bulan"));
            Double bulanUpmk = angka(rincian.get("upmk_bulan"));
            if (upah != null && bulanUp != null) {
                payload.put("nominalPesangon", rupiah(bulanUp * upah));
            }
            if (upah != null && bulanUpmk != null) {
                payload.put("nominalUpmk", rupiah(bulanUpmk * upah));
            }
        }
        String llm = llmRapikan(payload);
        if (llm != null) {
            return llm;
        }
        return deterministic(topik, utama, tambahan, hasil, pasal, fakta);
    }

    private String deterministic(
            String topik,
            List<String> utama,
            List<String> tambahan,
            CalculationResult hasil,
            List<String> pasal,
            Map<String, Object> fakta) {
        if ("PHK".equals(topik)) {
            return narasiPhk(utama, tambahan, hasil, pasal, fakta);
        }
        StringBuilder teks = new StringBuilder("Hasil pemeriksaan: ");
        teks.append(utama.isEmpty() ? "tidak ada hak utama yang terdeteksi" : String.join(", ", labelHak(utama)));
        if (hasil.nominal() != null) {
            teks.append(". Perkiraan nominal: ").append(rupiah(hasil.nominal()));
        } else if (hasil.rincian() != null && !hasil.rincian().isEmpty()) {
            teks.append(". Rincian: ").append(rincianTampil(hasil.rincian()).entrySet().stream()
                    .map(entry -> entry.getKey() + " " + entry.getValue())
                    .collect(Collectors.joining(", ")));
        }
        if (!tambahan.isEmpty()) {
            teks.append(". Informasi tambahan dari pemeriksaan: ")
                    .append(String.join(", ", labelHak(tambahan)))
                    .append("; tidak dihitung dalam hasil utama");
        }
        if (!pasal.isEmpty()) {
            teks.append(". Dasar hukum: ").append(String.join("; ", pasal));
        }
        return teks.append(". Bukan nasihat hukum.").toString();
    }

    private String narasiPhk(
            List<String> utama,
            List<String> tambahan,
            CalculationResult hasil,
            List<String> pasal,
            Map<String, Object> fakta) {
        Double upah = angka(fakta == null ? null : fakta.get("upahBulanan"));
        Map<String, Object> rincian = hasil.rincian() == null ? Map.of() : hasil.rincian();
        Double bulanUp = angka(rincian.get("pesangon_bulan"));
        Double bulanUpmk = angka(rincian.get("upmk_bulan"));
        Double totalBulan = angka(rincian.get("total_bulan"));
        Double nominal = hasil.nominal();
        StringBuilder teks = new StringBuilder("Berdasarkan data yang Anda berikan:");
        if (upah != null && bulanUp != null) {
            teks.append(" Uang pesangon ").append(rupiah(bulanUp * upah))
                    .append(" (").append(angkaTeks(bulanUp)).append(" bulan upah).");
        }
        if (upah != null && bulanUpmk != null) {
            teks.append(" Uang penghargaan masa kerja ").append(rupiah(bulanUpmk * upah))
                    .append(" (").append(angkaTeks(bulanUpmk)).append(" bulan upah).");
        }
        if (nominal != null) {
            teks.append(" Total UP + UPMK yang dihitung ").append(rupiah(nominal));
            if (totalBulan != null) {
                teks.append(" (").append(angkaTeks(totalBulan)).append(" bulan upah)");
            }
            teks.append(". Total ini belum termasuk hak lain yang belum dihitung.");
        }
        if (utama.contains("UPH")) {
            teks.append(" UPH termasuk hak yang relevan, tetapi nominalnya belum dihitung sistem.");
        }
        if (utama.contains("UangPisah")) {
            teks.append(" Uang pisah termasuk hak yang relevan, tetapi nominalnya belum dihitung sistem.");
        }
        if (!tambahan.isEmpty()) {
            teks.append(" Informasi tambahan dari pemeriksaan: ")
                    .append(String.join(", ", labelHak(tambahan)))
                    .append(". Informasi ini tidak dihitung dalam total UP + UPMK.");
        }
        if (!pasal.isEmpty()) {
            teks.append(" Dasar hukum untuk perhitungan kompensasi: ")
                    .append(String.join("; ", pasal)).append(".");
        }
        return teks.append(" Bukan nasihat hukum.").toString();
    }

    private static List<String> hakUtama(String topik, List<String> hak) {
        if ("PHK".equals(topik)) {
            List<String> phk = List.of("Pesangon", "UPMK", "UPH", "UangPisah");
            return hak.stream().filter(phk::contains).toList();
        }
        return hak;
    }

    private static List<String> labelHak(List<String> hak) {
        return hak.stream().map(NarasiService::labelHakSatu).toList();
    }

    private static String labelHakSatu(String hak) {
        return switch (hak) {
            case "Pesangon" -> "uang pesangon";
            case "UPMK" -> "uang penghargaan masa kerja";
            case "UPH" -> "uang penggantian hak";
            case "UangPisah" -> "uang pisah";
            case "CutiTahunan" -> "cuti tahunan";
            case "CutiHaid" -> "cuti haid";
            case "CutiKhusus" -> "cuti khusus";
            case "CutiMelahirkan" -> "cuti melahirkan";
            case "CutiKeguguran" -> "cuti keguguran";
            case "UpahLembur" -> "upah lembur";
            case "KompensasiPKWT" -> "kompensasi PKWT";
            case "JaminanSosial" -> "jaminan sosial";
            case "Menyusui" -> "hak menyusui";
            case "CutiPendampinganSuami" -> "cuti pendampingan suami";
            default -> hak;
        };
    }

    private static Map<String, Object> rincianTampil(Map<String, Object> rincian) {
        Map<String, Object> hasil = new LinkedHashMap<>();
        if (rincian == null) return hasil;
        rincian.forEach((kunci, nilai) -> hasil.put(labelRincian(kunci), nilai));
        return hasil;
    }

    private static String labelRincian(String kunci) {
        return switch (kunci) {
            case "pesangon_bulan" -> "Uang pesangon (bulan upah)";
            case "upmk_bulan" -> "Uang penghargaan masa kerja (bulan upah)";
            case "total_bulan" -> "Total UP + UPMK (bulan upah)";
            case "cuti_tahunan_hari" -> "Cuti tahunan (hari)";
            case "cuti_khusus_hari" -> "Cuti khusus (hari)";
            case "cuti_haid_hari" -> "Cuti haid (hari)";
            case "cuti_keguguran_bulan" -> "Cuti keguguran (bulan)";
            case "upah_bulan" -> "Upah dibayar (bulan)";
            case "upah_sejam" -> "Upah sejam";
            case "jam" -> "Jam lembur";
            case "hari_dibayar" -> "Hari dibayar";
            default -> kunci.replace('_', ' ');
        };
    }

    private static Double angka(Object nilai) {
        if (nilai instanceof Number n) return n.doubleValue();
        if (nilai instanceof String s) {
            try { return Double.parseDouble(s); } catch (NumberFormatException exc) { return null; }
        }
        return null;
    }

    private static String angkaTeks(double nilai) {
        if (nilai == Math.rint(nilai)) return String.valueOf((long) nilai);
        return String.valueOf(nilai).replace('.', ',');
    }

    public String retrieval(List<String> topik, List<ButirKetentuan> butir) {
        return retrieval(topik, butir, true);
    }

    public String retrieval(
            List<String> topik, List<ButirKetentuan> butir, boolean pakaiLlm) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("mode", "retrieval");
        payload.put("scope", Map.of("topik", topik));
        payload.put("butir", butir);
        payload.put("catatan", "Daftar ketentuan, bukan nasihat hukum.");
        String llm = pakaiLlm ? llmRapikan(payload) : null;
        if (llm != null) {
            return llm;
        }

        if (butir.isEmpty()) {
            return "Tidak ada ketentuan ditemukan untuk topik "
                    + String.join(", ", topik) + ".";
        }
        String contoh = butir.stream().limit(4)
                .map(ButirKetentuan::pasal)
                .collect(Collectors.joining("; "));
        return "Terdapat " + butir.size() + " ketentuan untuk topik "
                + String.join(", ", topik) + ". Contoh dasar: " + contoh
                + ". Daftar ketentuan, bukan nasihat hukum.";
    }

    public String retrievalDokumen(String dokumen, List<ButirKetentuan> butir) {
        return retrievalDokumen(dokumen, butir, true);
    }

    public String retrievalDokumen(
            String dokumen, List<ButirKetentuan> butir, boolean pakaiLlm) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("mode", "retrieval");
        payload.put("scope", Map.of("dokumen", dokumen));
        payload.put("butir", butir);
        payload.put("catatan", "Daftar ketentuan, bukan nasihat hukum.");
        String llm = pakaiLlm ? llmRapikan(payload) : null;
        if (llm != null) {
            return llm;
        }

        if (butir.isEmpty()) {
            return "Tidak ada ketentuan ditemukan untuk dokumen " + dokumen + ".";
        }
        String contoh = butir.stream().limit(4)
                .map(ButirKetentuan::pasal)
                .collect(Collectors.joining("; "));
        return "Terdapat " + butir.size() + " ketentuan untuk dokumen " + dokumen
                + ". Contoh dasar: " + contoh
                + ". Daftar ketentuan, bukan nasihat hukum.";
    }

    private String llmRapikan(Map<String, Object> payload) {
        if (!client.siap() || client.modelNarasi() == null || client.modelNarasi().isBlank()) {
            return null;
        }
        try {
            boolean phk = "PHK".equals(String.valueOf(payload.get("topik")));
            String sistem = "Kamu merapikan jawaban hukum ketenagakerjaan dalam Bahasa Indonesia. "
                    + "Gunakan HANYA fakta pada JSON yang diberikan. Dilarang menambah fakta, "
                    + "pasal, atau angka baru. Pisahkan hakUtama dari informasiTambahan. "
                    + "Jangan mengaitkan informasiTambahan dengan pasal utama. "
                    + "Jangan memakai nama identifier mentah. Sertakan sitasi pasal bila ada. "
                    + "Maksimal 4 kalimat.";
            if (phk) {
                sistem += " Sebut nominal sebagai total UP + UPMK yang dihitung, bukan seluruh hak. "
                        + "Sebut nominalPesangon dan nominalUpmk bila tersedia dengan format Rp, mis. Rp42.500.000. "
                        + "Sebut hakBelumDihitung sebagai hak relevan yang nominalnya belum dihitung.";
            } else {
                sistem += " Jangan menyebut total UP + UPMK atau nominalPesangon untuk topik ini.";
            }
            List<Map<String, String>> messages = List.of(
                    Map.of("role", "system", "content", sistem),
                    Map.of("role", "user", "content", mapper.writeValueAsString(payload)));
            JsonNode response = client.chat(client.modelNarasi(), messages, null, 600);
            JsonNode pilihan = response.path("choices").path(0);
            String finish = pilihan.path("finish_reason").asText("");
            if ("length".equals(finish)
                    || "content_filter".equals(finish)
                    || "tool_calls".equals(finish)
                    || "function_call".equals(finish)) {
                return null;
            }
            String teks = pilihan.path("message").path("content").asText("");
            return teks.isBlank() ? null : teks.strip();
        } catch (Exception exc) {
            return null;
        }
    }

    private static String rupiah(double nilai) {
        return "Rp" + String.format("%,.0f", nilai).replace(',', '.');
    }
}
