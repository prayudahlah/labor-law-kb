package ac.id.uns.kbr.api.dto;

import java.util.List;

/** Satu bagian yang benar-benar dirender. */
public record DokumenBagian(
        String id,
        String judul,
        String tipe,
        String teks,
        List<DokumenReferensi> referensi,
        boolean terkunci,
        String alasanKunci) {
}
