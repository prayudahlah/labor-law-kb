package ac.id.uns.kbr;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = "kb.calculation.mode=swrl")
@AutoConfigureMockMvc
class DokumenSwrlModeTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void dokumenPhkMemakaiNilaiSwrl() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dokumen":"keputusan_phk","fakta":{
                                  "nama_perusahaan":"PT Contoh","alamat_perusahaan":"Jl. Contoh",
                                  "nama_penandatangan":"Budi","jabatan_penandatangan":"Direktur",
                                  "nama_pekerja":"Ani","jabatan_pekerja":"Staf","alamat_pekerja":"Jl. Pekerja",
                                  "nomor_surat":"001/PHK/2026","tempat":"Surakarta","tanggal_surat":"2026-12-01",
                                  "masa_kerja_bulan":120,"upah_bulanan":5000000,
                                  "bentuk_hubungan_kerja":"PKWTT","alasan_phk":"EfisiensiRugi",
                                  "tanggal_efektif":"2026-12-31","tanggal_pemberitahuan":"2026-12-01",
                                  "uraian_dasar_final":"Perundingan bipartit selesai",
                                  "prosedur_terkonfirmasi":true}}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nilai.bulan_up").value(4.5))
                .andExpect(jsonPath("$.nilai.bulan_upmk").value(4.0))
                .andExpect(jsonPath("$.nilai.total_bulan").value(8.5))
                .andExpect(jsonPath("$.nilai.nominal_total").value(42500000.0));
    }
}
