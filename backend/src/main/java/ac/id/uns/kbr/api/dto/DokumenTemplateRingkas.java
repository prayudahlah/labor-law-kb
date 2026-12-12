package ac.id.uns.kbr.api.dto;

import java.util.List;
import java.util.Map;

/** Ringkasan template untuk pemilih dokumen. */
public record DokumenTemplateRingkas(
        String kode,
        String preset,
        String judul,
        String status,
        boolean butuhInferensi,
        int jumlahField,
        int jumlahBagian) {
}
