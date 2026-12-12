package ac.id.uns.kbr.api.dto;

import java.util.List;
import java.util.Map;

/** Satu field input pada metadata template. */
public record DokumenFieldInfo(
        String nama,
        String label,
        String tipe,
        boolean wajib,
        Map<String, Object> wajibSaat,
        Map<String, Object> tampilSaat,
        Object harusSama,
        Object minimum,
        Object maximum,
        Object minimumEksklusif,
        List<String> pilihan,
        String format,
        String bantuan,
        String placeholder,
        String contoh,
        Map<String, String> labelPilihan,
        Map<String, String> deskripsiPilihan) {
}
