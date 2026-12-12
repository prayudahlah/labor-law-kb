package ac.id.uns.kbr.api.dto;

import java.util.List;
import java.util.Map;

/** Satu bagian template pada metadata. */
public record DokumenBagianInfo(
        String id,
        String judul,
        String tipe,
        Map<String, Object> kondisi,
        List<String> referensi,
        String statusReview,
        boolean terkunci,
        String alasanKunci) {
}
