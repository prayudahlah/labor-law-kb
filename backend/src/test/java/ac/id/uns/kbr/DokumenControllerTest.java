package ac.id.uns.kbr;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import ac.id.uns.kbr.dokumen.ReferensiService;

@SpringBootTest
@AutoConfigureMockMvc
class DokumenControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ReferensiService referensi;

    @Test
    void peraturanPerusahaan() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "sesi": "d1",
                                  "dokumen": "peraturan_perusahaan",
                                  "topik": ["Cuti", "Upah"],
                                  "fakta": {
                                    "nama_perusahaan": "PT Contoh",
                                    "nama_penandatangan": "Budi Santoso",
                                    "jabatan_penandatangan": "Direktur",
                                    "nomor_peraturan": "001/PP/2026",
                                    "tanggal_berlaku": "2026-12-01",
                                    "jam_mulai": "08:00",
                                    "jam_selesai": "17:00",
                                    "ketentuan_hari_libur": "Hari libur resmi",
                                    "jabatan_dikecualikan_lembur": "Manajer",
                                    "masa_berlaku": "2 tahun",
                                    "tempat": "Surakarta",
                                    "tanggal_pengesahan": "2026-12-01"
                                  }
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mode").value("dokumen"))
                .andExpect(jsonPath("$.judul").value("Peraturan Perusahaan"))
                .andExpect(jsonPath("$.wajib", not(empty())))
                .andExpect(jsonPath("$.pasal", not(empty())))
                .andExpect(jsonPath("$.template", containsString("PT Contoh")))
                .andExpect(jsonPath("$.template", not(containsString("{"))));
    }

    @Test
    void peraturanPerusahaanLegacyTigaField() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dokumen":"peraturan_perusahaan","topik":["Lembur"],
                                 "fakta":{"nama_perusahaan":"PT Contoh"}}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mode").value("dokumen"))
                .andExpect(jsonPath("$.status").value("legacy"))
                .andExpect(jsonPath("$.template", containsString("PT Contoh")))
                .andExpect(jsonPath("$.pasal", not(empty())));
    }

    @Test
    void dokumenTidakDikenal() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dokumen": "kontrak_kerja"}
                                """))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.detail").exists());
    }

    @Test
    void faktaWajibKurang() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dokumen":"pkwt","fakta":{
                                  "nama_perusahaan":"PT Contoh"
                                }}
                                """))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.detail[0].type").value("missing"))
                .andExpect(jsonPath("$.detail[0].msg").value("Field required"));
    }

    @Test
    void daftarTemplate() throws Exception {
        mockMvc.perform(get("/dokumen/templates"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(9))
                .andExpect(jsonPath("$[0].kode").isString())
                .andExpect(jsonPath("$[0].preset").isString());
    }

    @Test
    void metadataPenyajianManusiawi() throws Exception {
        mockMvc.perform(get("/dokumen/templates/keputusan_phk"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fields[?(@.nama=='bentuk_hubungan_kerja')].label",
                        hasItem("Status hubungan kerja")))
                .andExpect(jsonPath("$.fields[?(@.nama=='bentuk_hubungan_kerja')].labelPilihan.PKWTT",
                        hasItem("Karyawan tetap (PKWTT)")))
                .andExpect(jsonPath("$.fields[?(@.nama=='bentuk_hubungan_kerja')].bantuan",
                        hasItem(containsString("hanya tersedia untuk karyawan tetap"))));

        mockMvc.perform(get("/dokumen/templates/permohonan_cuti"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fields[?(@.nama=='kondisi_khusus_kia_terkonfirmasi')].tampilSaat.equals",
                        hasItem("melahirkan")))
                .andExpect(jsonPath("$.fields[?(@.nama=='kondisi_khusus_kia_terkonfirmasi')].wajibSaat",
                        hasItem(java.util.Map.of())))
                .andExpect(jsonPath("$.fields[?(@.nama=='jenis_cuti')].labelPilihan.tahunan",
                        hasItem("Cuti tahunan")));
    }

    @Test
    void penetapanUpahMenghitungTotal() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(penetapanJson()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.judul").value("Surat Penetapan Upah"))
                .andExpect(jsonPath("$.nilai.total_upah").value(5500000.0))
                .andExpect(jsonPath("$.template", containsString("Nomor: 005/UPAH/2026")))
                .andExpect(jsonPath("$.template", containsString("hanya untuk upah bulanan")))
                .andExpect(jsonPath("$.template", containsString("Rp 5.500.000")))
                .andExpect(jsonPath("$.template", not(containsString("{"))))
                .andExpect(jsonPath("$.referensi[*].iri", hasItem("ktn:UpahPokokMinimal75Tetap")))
                .andExpect(jsonPath("$.bagian[?(@.id=='rincian')].terkunci", hasItem(true)));
    }

    @Test
    void penyesuaianUpahMenaikkanDanMenurunkan() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(penyesuaianJson(5000000, 5500000)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nilai.total_lama").value(5500000.0))
                .andExpect(jsonPath("$.nilai.total_baru").value(6000000.0))
                .andExpect(jsonPath("$.nilai.selisih_upah").value(500000.0))
                .andExpect(jsonPath("$.nilai.perubahan_arah").value("kenaikan"))
                .andExpect(jsonPath("$.nilai.persentase_upah").value(9.09))
                .andExpect(jsonPath("$.template", containsString("Nomor: 006/UPAH/2026")))
                .andExpect(jsonPath("$.template", containsString("hanya untuk upah bulanan")))
                .andExpect(jsonPath("$.template", containsString("Rp 500.000")));

        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(penyesuaianJson(5500000, 5000000)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nilai.selisih_upah").value(-500000.0))
                .andExpect(jsonPath("$.nilai.perubahan_arah").value("penurunan"))
                .andExpect(jsonPath("$.nilai.persentase_upah").value(-8.33));
    }

    @Test
    void penyesuaianTanpaPerubahanTidakMembagiNol() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(penyesuaianJson(5000000, 5000000)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nilai.selisih_upah").value(0.0))
                .andExpect(jsonPath("$.nilai.perubahan_arah").value("tidak ada perubahan"))
                .andExpect(jsonPath("$.nilai.persentase_upah").value(0.0));
    }

    @Test
    void penyesuaianDariTotalNolTidakMembagiNol() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(penyesuaianNolJson()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nilai.total_lama").value(0.0))
                .andExpect(jsonPath("$.nilai.total_baru").value(5500000.0))
                .andExpect(jsonPath("$.nilai.persentase_upah").doesNotExist());
    }

    @Test
    void upahMengingatkanTanggalBerlakuSebelumSurat() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(penetapanJson().replace("\"tanggal_berlaku\":\"2027-01-01\"",
                                "\"tanggal_berlaku\":\"2026-11-01\"")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.peringatan[*]", hasItem(containsString("mendahului tanggal surat"))));
    }

    @Test
    void upahMemperingatkanPokokNolDenganTunjanganTetap() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(penetapanJson().replace("\"gaji_pokok\":5000000", "\"gaji_pokok\":0")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nilai.total_upah").value(500000.0))
                .andExpect(jsonPath("$.peringatan[*]", hasItem(containsString("75%"))));
    }

    @Test
    void upahMenolakKomponenNegatif() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(penetapanJson().replace("\"gaji_pokok\":5000000", "\"gaji_pokok\":-5000000")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.detail[0].loc", hasItem("gaji_pokok")));
    }

    @Test
    void upahMemberiPeringatanKomposisiDanMinimum() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(penetapanJson().replace("\"gaji_pokok\":5000000", "\"gaji_pokok\":1000000")
                                .replace("\"tunjangan_tetap\":500000", "\"tunjangan_tetap\":1000000")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.peringatan[*]", hasItem(containsString("75%"))))
                .andExpect(jsonPath("$.peringatan[*]", hasItem(containsString("UMP/UMK"))));
    }

    @Test
    void metadataPhk() throws Exception {
        mockMvc.perform(get("/dokumen/templates/keputusan_phk"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.kode").value("keputusan_phk"))
                .andExpect(jsonPath("$.preset").value("DokumenSuratPHK"))
                .andExpect(jsonPath("$.fields[?(@.nama=='upah_bulanan')].wajib", hasItem(true)))
                .andExpect(jsonPath("$.fields[?(@.nama=='alasan_phk')].pilihan", not(empty())))
                .andExpect(jsonPath("$.reasoning.kontrakDiizinkan", hasItem("PKWTT")));
    }

    @Test
    void phkGoldenCase() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(phkJson("120", "EfisiensiRugi", "PKWTT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nilai.bulan_up").value(4.5))
                .andExpect(jsonPath("$.nilai.bulan_upmk").value(4.0))
                .andExpect(jsonPath("$.nilai.total_bulan").value(8.5))
                .andExpect(jsonPath("$.nilai.nominal_total").value(42500000.0))
                .andExpect(jsonPath("$.template", containsString("4,5 bulan")))
                .andExpect(jsonPath("$.template", containsString("Rp 22.500.000")))
                .andExpect(jsonPath("$.template", containsString("Rp 42.500.000")))
                .andExpect(jsonPath("$.inferensi.hak", hasItem("Pesangon")))
                .andExpect(jsonPath("$.pasal", not(empty())))
                .andExpect(jsonPath("$.pasal", hasItem("PP 35/2021 Pasal 43 ayat (1)")))
                .andExpect(jsonPath("$.nilai.pasal_rujukan").value("PP 35/2021 Pasal 43 ayat (1)"))
                .andExpect(jsonPath("$.referensi[0].ditemukan").value(true))
                .andExpect(jsonPath("$.bagian[?(@.id=='uph')].teks",
                        hasItem(containsString("UPH diberikan"))))
                .andExpect(jsonPath("$.bagian[?(@.id=='uph')].terkunci",
                        hasItem(true)))
                .andExpect(jsonPath("$.bagian[?(@.id=='total')].teks",
                        hasItem(containsString("tidak termasuk UPH"))));
    }

    @Test
    void phkUangPisahTetapTampil() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(phkJson("120", "Mangkir", "PKWTT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bagian[?(@.id=='uang_pisah')].teks",
                        hasItem(containsString("uang pisah"))))
                .andExpect(jsonPath("$.bagian[?(@.id=='uang_pisah')].teks",
                        hasItem(containsString("Besaran belum dihitung"))));
    }

    @Test
    void nilaiTurunanMenandaiBagianTerkunci() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(contoh("pkwtt")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bagian[?(@.id=='upah')].terkunci", hasItem(true)))
                .andExpect(jsonPath("$.bagian[?(@.id=='upah')].alasanKunci",
                        hasItem(containsString("nilai turunan"))))
                .andExpect(jsonPath("$.bagian[?(@.id=='jabatan')].terkunci", hasItem(false)));
    }

    @Test
    void tolakOverrideNilaiTurunan() throws Exception {
        String json = phkJson("120", "EfisiensiRugi", "PKWTT")
                .replace("\"prosedur_terkonfirmasi\":true",
                        "\"prosedur_terkonfirmasi\":true,\"nominal_total\":1");
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.detail[0].msg", containsString("dihitung server")));
    }

    @Test
    void tolakPkwttPhk() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(phkJson("120", "EfisiensiRugi", "PKWT")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.detail[0].msg", containsString("PKWTT")));
    }

    @Test
    void cutiTahunanSesuaiHak() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cutiJson(12, 5, 8)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.inferensi.hak", hasItem("CutiTahunan")))
                .andExpect(jsonPath("$.nilai.hak_cuti", containsString("CutiTahunan")))
                .andExpect(jsonPath("$.nilai.hak_cuti_label").value("Cuti tahunan"))
                .andExpect(jsonPath("$.template", containsString("Jenis cuti yang diperiksa")))
                .andExpect(jsonPath("$.template", not(containsString("Hasil pemeriksaan KB"))));
    }

    @Test
    void cutiTahunanBelumMemenuhiMasaKerja() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cutiJson(6, 5, 8)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.inferensi.hak", not(hasItem("CutiTahunan"))))
                .andExpect(jsonPath("$.peringatan", not(empty())))
                .andExpect(jsonPath("$.peringatan[0]", containsString("tidak memuat hak")))
                .andExpect(jsonPath("$.peringatan[0]", containsString("bukan bukti ketidaklayakan")));
    }

    @Test
    void persetujuanCutiTanpaHakTetapMenyatakanPersetujuanAdministratif() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dokumen":"persetujuan_cuti","fakta":{
                                  "nama_perusahaan":"PT Contoh","alamat_perusahaan":"Jl. Contoh",
                                  "nama_penandatangan":"Budi","jabatan_penandatangan":"Direktur",
                                  "nama_pekerja":"Ani","nik_pekerja":"123","jabatan_pekerja":"Staf",
                                  "nomor_surat":"004/CUTI/2026","tempat":"Surakarta","tanggal_surat":"2026-12-01",
                                  "masa_kerja_bulan":6,"jenis_cuti":"tahunan",
                                  "tanggal_mulai":"2027-01-04","tanggal_selesai":"2027-01-06",
                                  "durasi_cuti":3,"sisa_cuti_sebelum":8,
                                  "tanggal_masuk_kembali":"2027-01-07","persetujuan_terkonfirmasi":true}}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.template", containsString("menyetujui")))
                .andExpect(jsonPath("$.peringatan[0]", containsString("bukan bukti ketidaklayakan")))
                .andExpect(jsonPath("$.peringatan[0]", containsString("konfirmasi pengguna")));
    }

    @Test
    void fallbackPasalAmbiguTidakMengarangRegulasi() {
        assertEquals("Pasal 43 ayat (1)", referensi.lengkapiPasal("Pasal 43 ayat (1)"));
        assertFalse(referensi.punyaRegulasi("Pasal 43 ayat (1)"));
        assertEquals("PP 35/2021 Pasal 43 ayat (1)",
                referensi.lengkapiPasal("Pasal 43 ayat (1)", "PP 35/2021"));
    }

    @Test
    void cutiTahunanHanyaMembawaRujukanCutiTahunan() throws Exception {
        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cutiJson(12, 5, 8)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.referensi[*].iri",
                        not(hasItem("ktn:KetentuanCutiMelahirkan"))))
                .andExpect(jsonPath("$.referensi[*].iri",
                        not(hasItem("ktn:UpahCutiMenikah"))));

        mockMvc.perform(post("/dokumen")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(persetujuanJson()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.referensi[*].iri",
                        hasItem("ktn:UpahHakIstirahatCuti")))
                .andExpect(jsonPath("$.referensi[*].iri",
                        not(hasItem("ktn:UpahCutiMenikah"))))
                .andExpect(jsonPath("$.referensi[*].iri",
                        not(hasItem("ktn:KetentuanUpahCutiMelahirkan"))));
    }

    @Test
    void semuaTemplateDapatDirender() throws Exception {
        String[] kode = {
            "peraturan_perusahaan", "pkwt", "pkwtt",
            "permohonan_cuti", "persetujuan_cuti",
            "pemberitahuan_phk", "keputusan_phk",
            "penetapan_upah", "penyesuaian_upah"
        };
        for (String item : kode) {
            mockMvc.perform(post("/dokumen")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(contoh(item)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.template", not(containsString("{"))))
                    .andExpect(jsonPath("$.bagian", not(empty())));
        }
    }

    private static String contoh(String kode) {
        return switch (kode) {
            case "peraturan_perusahaan" -> """
                    {"dokumen":"peraturan_perusahaan","fakta":{
                      "nama_perusahaan":"PT Contoh","nama_penandatangan":"Budi",
                      "jabatan_penandatangan":"Direktur","nomor_peraturan":"001/PP/2026",
                      "tanggal_berlaku":"2026-12-01","jam_mulai":"08:00","jam_selesai":"17:00",
                      "ketentuan_hari_libur":"Hari libur resmi","jabatan_dikecualikan_lembur":"Manajer",
                      "masa_berlaku":"2 tahun","tempat":"Surakarta","tanggal_pengesahan":"2026-12-01"}}
                    """;
            case "pkwt" -> """
                    {"dokumen":"pkwt","fakta":{
                      "nama_perusahaan":"PT Contoh","alamat_perusahaan":"Jl. Contoh",
                      "nama_penandatangan":"Budi","jabatan_penandatangan":"Direktur",
                      "nama_pekerja":"Ani","nik_pekerja":"123","alamat_pekerja":"Jl. Pekerja",
                      "jabatan_pekerja":"Staf","nomor_perjanjian":"001/PKWT/2026",
                      "tanggal_perjanjian":"2026-01-02","tempat":"Surakarta",
                      "unit_lokasi_kerja":"Kantor Pusat","uraian_pekerjaan":"Administrasi",
                      "upah_pokok":5000000,"tunjangan_tetap":500000,"tunjangan_tidak_tetap":0,
                      "tanggal_pembayaran_upah":25,"jam_mulai":"08:00","jam_selesai":"17:00",
                      "kota_penyelesaian_sengketa":"Surakarta","tanggal_mulai_kontrak":"2026-01-05",
                      "tanggal_akhir_kontrak":"2027-01-04"}}
                    """;
            case "pkwtt" -> """
                    {"dokumen":"pkwtt","fakta":{
                      "nama_perusahaan":"PT Contoh","alamat_perusahaan":"Jl. Contoh",
                      "nama_penandatangan":"Budi","jabatan_penandatangan":"Direktur",
                      "nama_pekerja":"Ani","nik_pekerja":"123","alamat_pekerja":"Jl. Pekerja",
                      "jabatan_pekerja":"Staf","nomor_perjanjian":"001/PKWTT/2026",
                      "tanggal_perjanjian":"2026-01-02","tempat":"Surakarta",
                      "unit_lokasi_kerja":"Kantor Pusat","uraian_pekerjaan":"Administrasi",
                      "upah_pokok":5000000,"tunjangan_tetap":500000,"tunjangan_tidak_tetap":0,
                      "tanggal_pembayaran_upah":25,"jam_mulai":"08:00","jam_selesai":"17:00",
                      "kota_penyelesaian_sengketa":"Surakarta","tanggal_mulai_kerja":"2026-01-05",
                      "masa_percobaan_bulan":3,"usia_pensiun":58}}
                    """;
            case "permohonan_cuti" -> cutiJson(12, 5, 8);
            case "persetujuan_cuti" -> persetujuanJson();
            case "pemberitahuan_phk" -> pemberitahuanJson();
            case "keputusan_phk" -> phkJson("120", "EfisiensiRugi", "PKWTT");
            case "penetapan_upah" -> penetapanJson();
            case "penyesuaian_upah" -> penyesuaianJson(5000000, 5500000);
            default -> throw new IllegalArgumentException(kode);
        };
    }

    private static String penetapanJson() {
        return """
                {"dokumen":"penetapan_upah","fakta":{
                  "nama_perusahaan":"PT Contoh","alamat_perusahaan":"Jl. Contoh",
                  "kontak_perusahaan":"0271-123456","nomor_surat":"005/UPAH/2026",
                  "nama_penandatangan":"Budi","jabatan_penandatangan":"Direktur",
                  "nama_pekerja":"Ani","nik_pekerja":"123","jabatan_pekerja":"Staf",
                  "status_pekerja":"PKWTT","tanggal_mulai_kerja":"2025-01-06",
                  "gaji_pokok":5000000,"tunjangan_tetap":500000,"tunjangan_tidak_tetap":0,
                  "upah_minimum":2000000,"tanggal_berlaku":"2027-01-01",
                  "tempat":"Surakarta","tanggal_surat":"2026-12-01"}}
                """;
    }

    private static String penyesuaianJson(int lama, int baru) {
        return """
                {"dokumen":"penyesuaian_upah","fakta":{
                  "nama_perusahaan":"PT Contoh","alamat_perusahaan":"Jl. Contoh",
                  "kontak_perusahaan":"0271-123456","nomor_surat":"006/UPAH/2026",
                  "nama_penandatangan":"Budi","jabatan_penandatangan":"Direktur",
                  "nama_pekerja":"Ani","nik_pekerja":"123","jabatan_pekerja":"Staf",
                  "tanggal_mulai_kerja":"2025-01-06","dasar_penyesuaian":"Peninjauan berkala",
                  "keterangan_penyesuaian":"Evaluasi tahunan",
                  "gaji_pokok_lama":%d,"tunjangan_tetap_lama":500000,"tunjangan_tidak_tetap_lama":0,
                  "gaji_pokok":%d,"tunjangan_tetap":500000,"tunjangan_tidak_tetap":0,
                  "upah_minimum":2000000,"tanggal_berlaku":"2027-01-01",
                  "tempat":"Surakarta","tanggal_surat":"2026-12-01"}}
                """.formatted(lama, baru);
    }

    private static String penyesuaianNolJson() {
        return """
                {"dokumen":"penyesuaian_upah","fakta":{
                  "nama_perusahaan":"PT Contoh","alamat_perusahaan":"Jl. Contoh",
                  "kontak_perusahaan":"0271-123456","nomor_surat":"006/UPAH/2026",
                  "nama_penandatangan":"Budi","jabatan_penandatangan":"Direktur",
                  "nama_pekerja":"Ani","nik_pekerja":"123","jabatan_pekerja":"Staf",
                  "tanggal_mulai_kerja":"2025-01-06","dasar_penyesuaian":"Peninjauan berkala",
                  "keterangan_penyesuaian":"Evaluasi tahunan",
                  "gaji_pokok_lama":0,"tunjangan_tetap_lama":0,"tunjangan_tidak_tetap_lama":0,
                  "gaji_pokok":5000000,"tunjangan_tetap":500000,"tunjangan_tidak_tetap":0,
                  "upah_minimum":2000000,"tanggal_berlaku":"2027-01-01",
                  "tempat":"Surakarta","tanggal_surat":"2026-12-01"}}
                """;
    }

    private static String phkJson(String masaKerja, String alasan, String kontrak) {
        return """
                {"dokumen":"keputusan_phk","fakta":{
                  "nama_perusahaan":"PT Contoh","alamat_perusahaan":"Jl. Contoh",
                  "nama_penandatangan":"Budi","jabatan_penandatangan":"Direktur",
                  "nama_pekerja":"Ani","jabatan_pekerja":"Staf","alamat_pekerja":"Jl. Pekerja",
                  "nomor_surat":"001/PHK/2026","tempat":"Surakarta","tanggal_surat":"2026-12-01",
                  "masa_kerja_bulan":%s,"upah_bulanan":5000000,
                  "bentuk_hubungan_kerja":"%s","alasan_phk":"%s",
                  "tanggal_efektif":"2026-12-31","tanggal_pemberitahuan":"2026-12-01",
                  "uraian_dasar_final":"Perundingan bipartit selesai",
                  "prosedur_terkonfirmasi":true}}
                """.formatted(masaKerja, kontrak, alasan);
    }

    private static String pemberitahuanJson() {
        return """
                {"dokumen":"pemberitahuan_phk","fakta":{
                  "nama_perusahaan":"PT Contoh","alamat_perusahaan":"Jl. Contoh",
                  "nama_penandatangan":"Budi","jabatan_penandatangan":"Direktur",
                  "nama_pekerja":"Ani","jabatan_pekerja":"Staf","alamat_pekerja":"Jl. Pekerja",
                  "nomor_surat":"002/PHK/2026","tempat":"Surakarta","tanggal_surat":"2026-12-01",
                  "masa_kerja_bulan":120,"upah_bulanan":5000000,
                  "bentuk_hubungan_kerja":"PKWTT","alasan_phk":"EfisiensiRugi",
                  "tanggal_efektif":"2026-12-31"}}
                """;
    }

    private static String cutiJson(int masaKerja, int durasi, int saldo) {
        return """
                {"dokumen":"permohonan_cuti","fakta":{
                  "nama_perusahaan":"PT Contoh","alamat_perusahaan":"Jl. Contoh",
                  "nama_pekerja":"Ani","nik_pekerja":"123","jabatan_pekerja":"Staf",
                  "nomor_surat":"003/CUTI/2026","tempat":"Surakarta","tanggal_surat":"2026-12-01",
                  "masa_kerja_bulan":%d,"jenis_cuti":"tahunan",
                  "tanggal_mulai":"2027-01-04","tanggal_selesai":"2027-01-08",
                  "durasi_cuti":%d,"sisa_cuti_sebelum":%d,
                  "nama_atasan":"Sari","jabatan_atasan":"Manajer"}}
                """.formatted(masaKerja, durasi, saldo);
    }

    private static String persetujuanJson() {
        return """
                {"dokumen":"persetujuan_cuti","fakta":{
                  "nama_perusahaan":"PT Contoh","alamat_perusahaan":"Jl. Contoh",
                  "nama_penandatangan":"Budi","jabatan_penandatangan":"Direktur",
                  "nama_pekerja":"Ani","nik_pekerja":"123","jabatan_pekerja":"Staf",
                  "nomor_surat":"004/CUTI/2026","tempat":"Surakarta","tanggal_surat":"2026-12-01",
                  "masa_kerja_bulan":12,"jenis_cuti":"tahunan",
                  "tanggal_mulai":"2027-01-04","tanggal_selesai":"2027-01-06",
                  "durasi_cuti":3,"sisa_cuti_sebelum":8,
                  "tanggal_masuk_kembali":"2027-01-07","persetujuan_terkonfirmasi":true}}
                """;
    }
}
