package ac.id.uns.kbr.api.dto;

import java.util.List;
import java.util.Map;

/** Ringkasan jalur inferensi yang dipakai template. */
public record DokumenReasoningInfo(
        String strategi,
        String topik,
        String pemilih,
        Map<String, String> pemetaanInput,
        List<String> kontrakDiizinkan,
        List<String> cabang) {
}
