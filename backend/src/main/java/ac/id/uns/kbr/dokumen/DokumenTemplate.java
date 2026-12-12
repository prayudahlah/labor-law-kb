package ac.id.uns.kbr.dokumen;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/**
 * Representasi typed dari satu template dokumen schema v1.
 *
 * <p>Semua nilai berasal dari YAML di {@code resources/dokumen/templates}.
 * Tidak ada ekspresi bebas: operasi dan kondisi dibatasi oleh registry.
 */
public record DokumenTemplate(
        String kode,
        String preset,
        String judul,
        String status,
        List<FieldSpec> fields,
        List<ValueSpec> values,
        List<String> validation,
        List<BagianSpec> bagian,
        List<String> reviewNotes,
        ReasoningSpec reasoning) {

    public record FieldSpec(
            String nama,
            String label,
            String tipe,
            boolean wajib,
            Map<String, Object> wajibSaat,
            Map<String, Object> tampilSaat,
            Object harusSama,
            BigDecimal minimum,
            BigDecimal maximum,
            BigDecimal minimumEksklusif,
            List<String> pilihan,
            String sumberPilihan,
            String format,
            String bantuan,
            String placeholder,
            String contoh,
            Map<String, String> labelPilihan,
            Map<String, String> deskripsiPilihan) {
    }

    public record ValueSpec(
            String nama,
            String sumber,
            String operasi,
            String input,
            List<String> inputs,
            String path,
            String format,
            Map<String, Object> kondisi,
            String saatNegatif) {
    }

    public record BagianSpec(
            String id,
            String judul,
            String tipe,
            String template,
            List<String> referensi,
            Map<String, List<String>> referensiCabang,
            List<String> sitasiSumber,
            String statusReview,
            Map<String, Object> kondisi,
            String pemilihanReferensi) {
    }

    public record ReasoningSpec(
            String strategi,
            String topik,
            String pemilih,
            Map<String, String> pemetaanInput,
            Map<String, String> pemetaanInputUmum,
            List<String> kontrakDiizinkan,
            Map<String, BranchSpec> cabang) {
    }

    public record BranchSpec(
            String topik,
            Map<String, Object> konstanta,
            Map<String, String> pemetaanInput,
            String hakWajib,
            String pathDurasi,
            String satuan,
            List<String> referensi,
            Map<String, Object> konfirmasiWajib,
            String catatanReview) {
    }
}
