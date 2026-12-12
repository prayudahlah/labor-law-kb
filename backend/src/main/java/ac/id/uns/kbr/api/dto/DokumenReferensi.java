package ac.id.uns.kbr.api.dto;

import java.util.List;

/** Referensi yang berhasil atau gagal diresolusi dari KB. */
public record DokumenReferensi(
        String iri,
        String pasal,
        String tautan,
        List<String> topik,
        boolean ditemukan) {
}
