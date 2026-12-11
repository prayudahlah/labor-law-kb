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
        Object harusSama,
        Object minimum,
        Object maximum,
        Object minimumEksklusif,
        List<String> pilihan,
        String format) {
}
