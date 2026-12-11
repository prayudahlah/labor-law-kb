package ac.id.uns.kbr.api.dto;

import java.util.List;
import java.util.Map;

/** Metadata template yang cukup untuk membangun form di frontend. */
public record DokumenTemplateDetail(
        String kode,
        String preset,
        String judul,
        String status,
        List<DokumenFieldInfo> fields,
        List<String> validation,
        List<DokumenBagianInfo> bagian,
        DokumenReasoningInfo reasoning,
        List<String> catatanReview) {
}
