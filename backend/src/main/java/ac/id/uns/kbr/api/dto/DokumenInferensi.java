package ac.id.uns.kbr.api.dto;

import java.util.List;
import java.util.Map;

/** Hasil inferensi yang dipakai untuk mengisi template. */
public record DokumenInferensi(
        String topik,
        List<String> hak,
        Map<String, Object> rincian,
        Double nominal,
        List<String> pasal) {
}
