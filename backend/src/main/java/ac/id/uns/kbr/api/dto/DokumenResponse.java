package ac.id.uns.kbr.api.dto;

import java.util.List;
import java.util.Map;

/**
 * Respons POST /dokumen.
 *
 * <p>{@code wajib}, {@code opsional}, {@code template}, dan {@code pasal}
 * dipertahankan agar klien lama tetap membaca draf. Field baru menjelaskan
 * template, nilai turunan, referensi, dan hasil inferensi.
 */
public record DokumenResponse(
        String mode,
        String dokumen,
        String judul,
        List<DokumenButir> wajib,
        List<DokumenButir> opsional,
        String template,
        List<String> pasal,
        String catatan,
        String preset,
        String status,
        boolean lengkap,
        List<DokumenBagian> bagian,
        Map<String, Object> nilai,
        List<DokumenReferensi> referensi,
        List<String> peringatan,
        DokumenInferensi inferensi) {
}
