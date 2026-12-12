package ac.id.uns.kbr.kb;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;

import ac.id.uns.kbr.api.dto.ButirKetentuan;
import ac.id.uns.kbr.api.dto.DokumenBagian;
import ac.id.uns.kbr.api.dto.DokumenBagianInfo;
import ac.id.uns.kbr.api.dto.DokumenButir;
import ac.id.uns.kbr.api.dto.DokumenFieldInfo;
import ac.id.uns.kbr.api.dto.DokumenInferensi;
import ac.id.uns.kbr.api.dto.DokumenReasoningInfo;
import ac.id.uns.kbr.api.dto.DokumenReferensi;
import ac.id.uns.kbr.api.dto.DokumenRequest;
import ac.id.uns.kbr.api.dto.DokumenResponse;
import ac.id.uns.kbr.api.dto.DokumenTemplateDetail;
import ac.id.uns.kbr.api.dto.DokumenTemplateRingkas;
import ac.id.uns.kbr.api.dto.InferRequest;
import ac.id.uns.kbr.api.error.ValidationException;
import ac.id.uns.kbr.dokumen.DokumenRenderer;
import ac.id.uns.kbr.dokumen.DokumenTemplate;
import ac.id.uns.kbr.dokumen.DokumenTemplate.BagianSpec;
import ac.id.uns.kbr.dokumen.DokumenTemplate.BranchSpec;
import ac.id.uns.kbr.dokumen.DokumenTemplate.FieldSpec;
import ac.id.uns.kbr.dokumen.DokumenTemplate.ReasoningSpec;
import ac.id.uns.kbr.dokumen.DokumenTemplate.ValueSpec;
import ac.id.uns.kbr.dokumen.DokumenValidator;
import ac.id.uns.kbr.dokumen.Kondisi;
import ac.id.uns.kbr.dokumen.ReferensiService;
import ac.id.uns.kbr.dokumen.TemplateRegistry;
import ac.id.uns.kbr.kb.InferenceService.HasilInferensi;

/**
 * Orkestrasi penyusunan dokumen: validasi input, inferensi (bila diperlukan),
 * nilai turunan, resolusi referensi, dan rendering.
 */
@Service
public class DokumenService {

    private static final Pattern PLACEHOLDER = Pattern.compile("\\{([a-zA-Z0-9_]+)}");

    private final TemplateRegistry registry;
    private final ReferensiService referensi;
    private final DokumenValidator validator;
    private final DokumenRenderer renderer;
    private final InferenceService inference;
    private final DokumenLegacyService legacy;

    public DokumenService(
            TemplateRegistry registry,
            ReferensiService referensi,
            DokumenValidator validator,
            DokumenRenderer renderer,
            InferenceService inference,
            DokumenLegacyService legacy) {
        this.registry = registry;
        this.referensi = referensi;
        this.validator = validator;
        this.renderer = renderer;
        this.inference = inference;
        this.legacy = legacy;
    }

    public List<DokumenTemplateRingkas> daftarTemplate() {
        return registry.semua().stream()
                .map(template -> new DokumenTemplateRingkas(
                        template.kode(),
                        template.preset(),
                        template.judul(),
                        template.status(),
                        template.reasoning() != null,
                        template.fields().size(),
                        template.bagian().size()))
                .toList();
    }

    public DokumenTemplateDetail detail(String kode) {
        DokumenTemplate template = registry.ambil(kode);
        List<DokumenFieldInfo> fields = template.fields().stream()
                .map(field -> new DokumenFieldInfo(
                        field.nama(),
                        field.label(),
                        field.tipe(),
                        field.wajib(),
                        field.wajibSaat(),
                        field.tampilSaat(),
                        field.harusSama(),
                        field.minimum(),
                        field.maximum(),
                        field.minimumEksklusif(),
                        pilihan(field),
                        field.format(),
                        field.bantuan(),
                        field.placeholder(),
                        field.contoh(),
                        field.labelPilihan(),
                        field.deskripsiPilihan()))
                .toList();
        List<DokumenBagianInfo> bagian = template.bagian().stream()
                .map(item -> new DokumenBagianInfo(
                        item.id(),
                        item.judul(),
                        item.tipe(),
                        item.kondisi(),
                        item.referensi(),
                        item.statusReview(),
                        terkunci(template, item),
                        alasanKunci(template, item)))
                .toList();
        DokumenReasoningInfo reasoning = null;
        if (template.reasoning() != null) {
            ReasoningSpec spec = template.reasoning();
            reasoning = new DokumenReasoningInfo(
                    spec.strategi(),
                    spec.topik(),
                    spec.pemilih(),
                    spec.pemetaanInput(),
                    spec.kontrakDiizinkan(),
                    List.copyOf(spec.cabang().keySet()));
        }
        return new DokumenTemplateDetail(
                template.kode(),
                template.preset(),
                template.judul(),
                template.status(),
                fields,
                template.validation(),
                bagian,
                reasoning,
                template.reviewNotes());
    }

    public DokumenResponse buat(DokumenRequest request) {
        if (request == null || request.dokumen() == null || request.dokumen().isBlank()) {
            throw new IllegalArgumentException("dokumen wajib diisi");
        }
        if (legacy.cocok(request)) {
            return legacy.buat(request);
        }
        DokumenTemplate template = registry.ambil(request.dokumen());
        Map<String, Object> fakta = request.fakta() == null ? Map.of() : request.fakta();

        DokumenValidator.Hasil validasi = validator.validasi(template, fakta);
        Map<String, Object> nilai = new LinkedHashMap<>(validasi.nilai());
        List<String> peringatan = new ArrayList<>(validasi.peringatan());

        Jalur jalur = tentukanJalur(template, nilai);
        HasilInferensi hasil = null;
        if (jalur != null) {
            try {
                hasil = inference.inferStruktur(new InferRequest(jalur.topik(), jalur.fakta()));
            } catch (ValidationException exc) {
                throw exc;
            } catch (RuntimeException exc) {
                throw new IllegalArgumentException(
                        "Inferensi gagal: " + pesan(exc), exc);
            }
            validasiHasil(template, nilai, hasil, jalur, peringatan);
        }

        hitungNilai(template, nilai, hasil, jalur);
        List<DokumenBagian> bagian = renderBagian(
                template, nilai, hasil, jalur, peringatan);
        if (bagian.isEmpty()) {
            throw new IllegalArgumentException("tidak ada bagian dokumen yang bisa dirender");
        }

        List<String> pasal = new ArrayList<>();
        Set<String> pasalUnik = new LinkedHashSet<>();
        Map<String, DokumenReferensi> referensiUnik = new LinkedHashMap<>();
        for (DokumenBagian item : bagian) {
            for (DokumenReferensi ref : item.referensi()) {
                referensiUnik.putIfAbsent(ref.iri(), ref);
                if (ref.ditemukan() && Kondisi.ada(ref.pasal())) {
                    pasalUnik.add(ref.pasal());
                }
            }
        }
        if (hasil != null) {
            for (String kutipan : hasil.pasal()) {
                if (!referensi.punyaRegulasi(kutipan)) {
                    peringatan.add("Sumber regulasi untuk rujukan '"
                            + kutipan + "' tidak dapat dipastikan dari KB.");
                }
                String lengkap = referensi.lengkapiPasal(kutipan);
                if (Kondisi.ada(lengkap)) {
                    pasalUnik.add(lengkap);
                }
            }
        }
        pasal.addAll(pasalUnik);

        List<DokumenButir> wajib = new ArrayList<>();
        List<DokumenButir> opsional = new ArrayList<>();
        int urutan = 0;
        for (DokumenBagian item : bagian) {
            urutan++;
            BagianSpec spec = cariBagian(template, item.id());
            boolean wajibBagian = spec == null
                    || spec.kondisi() == null
                    || spec.kondisi().isEmpty();
            List<String> topik = item.referensi().stream()
                    .flatMap(ref -> ref.topik().stream())
                    .distinct()
                    .toList();
            List<ButirKetentuan> butir = item.referensi().stream()
                    .filter(DokumenReferensi::ditemukan)
                    .map(ref -> new ButirKetentuan(
                            ref.topik().isEmpty() ? "" : ref.topik().get(0),
                            "Rujukan",
                            ref.pasal(),
                            fragmen(ref.iri()),
                            ref.tautan()))
                    .toList();
            DokumenButir hasilButir = new DokumenButir(
                    item.judul(), urutan, topik, wajibBagian, item.teks(), butir);
            if (wajibBagian) {
                wajib.add(hasilButir);
            } else {
                opsional.add(hasilButir);
            }
        }

        DokumenInferensi inferensi = null;
        if (hasil != null) {
            inferensi = new DokumenInferensi(
                    hasil.topik(),
                    hasil.hak(),
                    hasil.rincian(),
                    hasil.nominal(),
                    hasil.pasal().stream().map(referensi::lengkapiPasal).toList());
        }

        return new DokumenResponse(
                "dokumen",
                template.kode(),
                template.judul(),
                wajib,
                opsional,
                renderer.susunDraf(template.judul(), bagian),
                pasal,
                "Draf, bukan nasihat hukum.",
                template.preset(),
                template.status(),
                true,
                bagian,
                nilai,
                List.copyOf(referensiUnik.values()),
                peringatan.stream().distinct().toList(),
                inferensi);
    }

    private Jalur tentukanJalur(DokumenTemplate template, Map<String, Object> nilai) {
        ReasoningSpec reasoning = template.reasoning();
        if (reasoning == null) {
            return null;
        }
        if ("single".equals(reasoning.strategi())) {
            Map<String, Object> fakta = new LinkedHashMap<>();
            reasoning.pemetaanInput().forEach((internal, field) -> {
                if (nilai.containsKey(field)) {
                    fakta.put(internal, nilai.get(field));
                }
            });
            if (!reasoning.kontrakDiizinkan().isEmpty()) {
                Object kontrak = nilai.get("bentuk_hubungan_kerja");
                if (kontrak == null
                        || !reasoning.kontrakDiizinkan().contains(String.valueOf(kontrak))) {
                    throw new IllegalArgumentException(
                            "Kontrak " + kontrak + " belum didukung dokumen ini. Didukung: "
                                    + String.join(", ", reasoning.kontrakDiizinkan()));
                }
            }
            if (template.validation().contains("reason_supported_by_calculation_provider")) {
                Object alasan = nilai.get("alasan_phk");
                if (alasan == null || !referensi.alasanPhk().contains(String.valueOf(alasan))) {
                    throw new IllegalArgumentException(
                            "Alasan PHK tidak didukung calculation provider: " + alasan);
                }
            }
            return new Jalur(reasoning.topik(), fakta, null);
        }

        Object pilihan = nilai.get(reasoning.pemilih());
        BranchSpec cabang = reasoning.cabang().get(String.valueOf(pilihan));
        if (cabang == null) {
            throw new IllegalArgumentException(
                    "Nilai " + reasoning.pemilih() + " tidak didukung: " + pilihan);
        }
        Map<String, Object> fakta = new LinkedHashMap<>();
        if ("Cuti".equals(cabang.topik())) {
            reasoning.pemetaanInputUmum().forEach((internal, field) -> {
                if (nilai.containsKey(field)) {
                    fakta.put(internal, nilai.get(field));
                }
            });
        }
        fakta.putAll(cabang.konstanta());
        cabang.pemetaanInput().forEach((internal, field) -> {
            if (nilai.containsKey(field)) {
                fakta.put(internal, nilai.get(field));
            }
        });
        return new Jalur(cabang.topik(), fakta, cabang);
    }

    private void validasiHasil(
            DokumenTemplate template,
            Map<String, Object> nilai,
            HasilInferensi hasil,
            Jalur jalur,
            List<String> peringatan) {
        if (jalur.cabang() != null && Kondisi.ada(jalur.cabang().hakWajib())
                && !hasil.hak().contains(jalur.cabang().hakWajib())) {
            String pesan = "Hasil KB tidak memuat hak " + jalur.cabang().hakWajib()
                    + ". Ini bukan bukti ketidaklayakan.";
            if ("persetujuan_cuti".equals(template.kode())) {
                pesan += " Persetujuan administratif berasal dari konfirmasi pengguna, bukan dari hasil KB.";
            } else {
                pesan += " Draf tetap berupa permohonan, bukan persetujuan.";
            }
            peringatan.add(pesan);
        }

        if (template.validation().contains("integer_days_when_day_unit")
                && jalur.cabang() != null
                && jalur.cabang().satuan() != null
                && jalur.cabang().satuan().startsWith("hari")) {
            BigDecimal durasi = Kondisi.angka(nilai.get("durasi_cuti"));
            if (durasi != null && durasi.stripTrailingZeros().scale() > 0) {
                throw new IllegalArgumentException(
                        "Durasi cuti dalam satuan hari harus bilangan bulat");
            }
        }

        if (template.validation().contains("check_requested_duration_against_supported_entitlement")
                && jalur.cabang() != null) {
            BigDecimal durasi = Kondisi.angka(nilai.get("durasi_cuti"));
            if (durasi != null && "tahunan".equals(nilai.get("jenis_cuti"))) {
                BigDecimal saldo = Kondisi.angka(nilai.get("sisa_cuti_sebelum"));
                if (saldo != null && durasi.compareTo(saldo) > 0) {
                    throw new IllegalArgumentException(
                            "Saldo cuti tidak cukup: diminta " + durasi.toPlainString()
                                    + ", tersedia " + saldo.toPlainString());
                }
                BigDecimal hak = Kondisi.angka(
                        hasil.rincian().get("cuti_tahunan_hari"));
                if (hak != null && durasi.compareTo(hak) > 0) {
                    peringatan.add("Durasi yang diminta melebihi hak cuti tahunan "
                            + hak.toPlainString() + " hari menurut KB.");
                }
            } else if (durasi != null
                    && Kondisi.ada(jalur.cabang().pathDurasi())
                    && !"KIA".equals(jalur.topik())) {
                BigDecimal acuan = Kondisi.angka(
                        bacaPath(hasil, jalur.cabang().pathDurasi()));
                if (acuan != null && durasi.compareTo(acuan) > 0) {
                    peringatan.add("Durasi yang diminta melebihi durasi rujukan KB ("
                            + acuan.stripTrailingZeros().toPlainString() + " "
                            + jalur.cabang().satuan() + ").");
                }
            }
        }

        if (template.validation().contains("kia_special_condition_confirmation")
                && jalur.cabang() != null
                && !jalur.cabang().konfirmasiWajib().isEmpty()) {
            Map<String, Object> konfirmasi = jalur.cabang().konfirmasiWajib();
            Map<String, Object> syarat = konfirmasi.get("when") instanceof Map<?, ?> data
                    ? toStringMap(data)
                    : Map.of();
            if (Kondisi.penuh(syarat, nilai)) {
                String field = String.valueOf(konfirmasi.get("field"));
                if (!Boolean.TRUE.equals(nilai.get(field))) {
                    throw new IllegalArgumentException(
                            "Konfirmasi " + field + " wajib diisi true untuk durasi ini");
                }
            }
        }

        if (template.validation().contains("require_consistent_inference_outputs")) {
            for (String hak : List.of("Pesangon", "UPMK", "UPH")) {
                if (!hasil.hak().contains(hak)) {
                    peringatan.add("Hak " + hak
                            + " tidak ditemukan dalam hasil inferensi; bagian terkait tidak dirender.");
                }
            }
            BigDecimal bulanUp = Kondisi.angka(hasil.rincian().get("pesangon_bulan"));
            BigDecimal bulanUpmk = Kondisi.angka(hasil.rincian().get("upmk_bulan"));
            BigDecimal total = Kondisi.angka(hasil.rincian().get("total_bulan"));
            BigDecimal upah = Kondisi.angka(nilai.get("upah_bulanan"));
            BigDecimal nominal = Kondisi.angka(hasil.nominal());
            if (bulanUp == null || bulanUpmk == null || total == null || nominal == null) {
                throw new IllegalArgumentException(
                        "Hasil inferensi tidak lengkap; dokumen tidak disusun");
            }
            if (bulanUp.add(bulanUpmk).compareTo(total) != 0) {
                throw new IllegalArgumentException(
                        "Hasil inferensi tidak konsisten: pesangon + UPMK tidak sama dengan total");
            }
            if (upah != null && total.multiply(upah).compareTo(nominal) != 0) {
                throw new IllegalArgumentException(
                        "Hasil inferensi tidak konsisten: nominal tidak sama dengan total bulan x upah");
            }
        }
    }

    private void hitungNilai(
            DokumenTemplate template,
            Map<String, Object> nilai,
            HasilInferensi hasil,
            Jalur jalur) {
        List<String> hak = hasil == null ? List.of() : hasil.hak();
        for (ValueSpec value : template.values()) {
            if (value.kondisi() != null && !value.kondisi().isEmpty()
                    && !Kondisi.penuh(value.kondisi(), nilai, hak)) {
                continue;
            }
            Object dihitung = switch (value.operasi()) {
                case "case_result" -> "hak".equals(value.path())
                        ? hakUntukJalur(hasil, jalur)
                        : bacaPath(hasil, value.path());
                case "case_result_by_branch" -> jalur == null || jalur.cabang() == null
                        ? null
                        : bacaPath(hasil, jalur.cabang().pathDurasi());
                case "case_references" -> hasil == null || hasil.pasal().isEmpty()
                        ? null
                        : hasil.pasal().stream()
                                .map(referensi::lengkapiPasal)
                                .reduce((a, b) -> a + "; " + b)
                                .orElse(null);
                case "enum_label" -> labelCuti(nilai.get(value.input()));
                case "leave_unit" -> satuanCuti(nilai.get(value.input()));
                case "years_months_display" -> tahunBulan(nilai.get(value.input()));
                case "multiply" -> kali(nilai, value.inputs());
                case "sum" -> jumlah(nilai, value.inputs());
                case "subtract" -> kurang(nilai, value.inputs(), value.saatNegatif());
                case "percentage_change" -> persentasePerubahan(nilai, value.inputs());
                case "change_direction" -> arahPerubahan(nilai, value.inputs());
                case "weekday_id" -> hari(nilai.get(value.input()));
                case "ontology_label" -> referensi.label(
                        nilai.get(value.input()) == null
                                ? null
                                : String.valueOf(nilai.get(value.input())));
                default -> null;
            };
            if (dihitung != null) {
                nilai.put(value.nama(), dihitung);
            }
        }
    }

    private List<DokumenBagian> renderBagian(
            DokumenTemplate template,
            Map<String, Object> nilai,
            HasilInferensi hasil,
            Jalur jalur,
            List<String> peringatan) {
        List<String> hak = hasil == null ? List.of() : hasil.hak();
        Map<String, String> tampil = new LinkedHashMap<>();
        for (FieldSpec field : template.fields()) {
            if (nilai.containsKey(field.nama())) {
                String teks = renderer.tampil(
                        nilai.get(field.nama()), field.tipe(), field.format());
                if (teks != null) {
                    tampil.put(field.nama(), teks);
                }
            }
        }
        for (ValueSpec value : template.values()) {
            if (nilai.containsKey(value.nama())) {
                String teks = renderer.tampil(nilai.get(value.nama()), "text", value.format());
                if (teks != null) {
                    tampil.put(value.nama(), teks);
                }
            }
        }

        List<DokumenBagian> bagian = new ArrayList<>();
        for (BagianSpec section : template.bagian()) {
            if (section.kondisi() != null && !section.kondisi().isEmpty()
                    && !Kondisi.penuh(section.kondisi(), nilai, hak)) {
                continue;
            }
            List<String> daftarRef = section.referensi();
            if ("reasoning_branch_only".equals(section.pemilihanReferensi())
                    && jalur != null
                    && jalur.cabang() != null
                    && !jalur.cabang().referensi().isEmpty()) {
                daftarRef = jalur.cabang().referensi();
            } else if (section.referensiCabang() != null
                    && !section.referensiCabang().isEmpty()
                    && nilai.get("jenis_cuti") != null) {
                List<String> khusus = section.referensiCabang()
                        .get(String.valueOf(nilai.get("jenis_cuti")));
                if (khusus != null && !khusus.isEmpty()) {
                    daftarRef = khusus;
                }
            }
            List<DokumenReferensi> resolved = referensi.resolusi(daftarRef);
            for (DokumenReferensi ref : resolved) {
                if (!ref.ditemukan()) {
                    peringatan.add("Rujukan tidak ditemukan di KB: " + ref.iri());
                }
            }
            String teks = renderer.isi(section.template(), tampil);
            if (teks.isBlank()) {
                continue;
            }
            bagian.add(new DokumenBagian(
                    section.id(), section.judul(), section.tipe(), teks, resolved,
                    terkunci(template, section), alasanKunci(template, section)));
        }
        return bagian;
    }

    private static Set<String> namaNilaiTurunan(DokumenTemplate template) {
        return template.values().stream()
                .map(ValueSpec::nama)
                .collect(java.util.stream.Collectors.toSet());
    }

    private static boolean terkunci(DokumenTemplate template, BagianSpec section) {
        if ("assessment".equals(section.tipe())) {
            return true;
        }
        Set<String> turunan = namaNilaiTurunan(template);
        Matcher matcher = PLACEHOLDER.matcher(
                section.template() == null ? "" : section.template());
        while (matcher.find()) {
            if (turunan.contains(matcher.group(1))) {
                return true;
            }
        }
        Map<String, Object> kondisi = section.kondisi();
        return kondisi != null
                && (kondisi.containsKey("inferred_right")
                        || kondisi.containsKey("all_values_present"));
    }

    private static String alasanKunci(DokumenTemplate template, BagianSpec section) {
        if ("assessment".equals(section.tipe())) {
            return "Catatan verifikasi berasal dari hasil pemeriksaan KB.";
        }
        Set<String> turunan = namaNilaiTurunan(template);
        List<String> dipakai = new ArrayList<>();
        Matcher matcher = PLACEHOLDER.matcher(
                section.template() == null ? "" : section.template());
        while (matcher.find()) {
            String nama = matcher.group(1);
            if (turunan.contains(nama) && !dipakai.contains(nama)) {
                dipakai.add(nama);
            }
        }
        if (!dipakai.isEmpty()) {
            return "Memuat nilai turunan/inferensi (" + String.join(", ", dipakai)
                    + "). Ubah data sumber lalu susun ulang.";
        }
        Map<String, Object> kondisi = section.kondisi();
        if (kondisi != null
                && (kondisi.containsKey("inferred_right")
                        || kondisi.containsKey("all_values_present"))) {
            return "Bagian ini bergantung pada hasil inferensi/hitungan. "
                    + "Ubah data sumber lalu susun ulang.";
        }
        return null;
    }

    private static Object hakUntukJalur(HasilInferensi hasil, Jalur jalur) {
        if (hasil == null) {
            return null;
        }
        if (jalur == null || jalur.cabang() == null) {
            return hasil.hak().isEmpty() ? null : String.join(", ", hasil.hak());
        }
        String wajib = jalur.cabang().hakWajib();
        if (wajib == null || wajib.isBlank() || !hasil.hak().contains(wajib)) {
            return null;
        }
        return wajib;
    }

    private Object bacaPath(HasilInferensi hasil, String path) {
        if (hasil == null || path == null || path.isBlank()) {
            return null;
        }
        return switch (path) {
            case "hak" -> hasil.hak().isEmpty() ? null : String.join(", ", hasil.hak());
            case "pasal" -> hasil.pasal().isEmpty()
                    ? null
                    : hasil.pasal().stream()
                            .map(referensi::lengkapiPasal)
                            .reduce((a, b) -> a + "; " + b)
                            .orElse(null);
            case "nominal" -> hasil.nominal();
            default -> path.startsWith("rincian.")
                    ? hasil.rincian().get(path.substring("rincian.".length()))
                    : null;
        };
    }

    private static BigDecimal kali(Map<String, Object> nilai, List<String> inputs) {
        if (inputs.size() < 2) {
            return null;
        }
        BigDecimal hasil = Kondisi.angka(nilai.get(inputs.get(0)));
        if (hasil == null) {
            return null;
        }
        for (int i = 1; i < inputs.size(); i++) {
            BigDecimal faktor = Kondisi.angka(nilai.get(inputs.get(i)));
            if (faktor == null) {
                return null;
            }
            hasil = hasil.multiply(faktor);
        }
        return hasil;
    }

    private static BigDecimal jumlah(Map<String, Object> nilai, List<String> inputs) {
        BigDecimal hasil = BigDecimal.ZERO;
        for (String input : inputs) {
            BigDecimal angka = Kondisi.angka(nilai.get(input));
            if (angka == null) {
                return null;
            }
            hasil = hasil.add(angka);
        }
        return hasil;
    }

    private static BigDecimal persentasePerubahan(
            Map<String, Object> nilai, List<String> inputs) {
        if (inputs.size() < 2) {
            return null;
        }
        BigDecimal baru = Kondisi.angka(nilai.get(inputs.get(0)));
        BigDecimal lama = Kondisi.angka(nilai.get(inputs.get(1)));
        if (baru == null || lama == null || lama.signum() == 0) {
            return null;
        }
        return baru.subtract(lama)
                .multiply(BigDecimal.valueOf(100))
                .divide(lama, 2, RoundingMode.HALF_UP);
    }

    private static String arahPerubahan(
            Map<String, Object> nilai, List<String> inputs) {
        if (inputs.size() < 2) {
            return null;
        }
        BigDecimal baru = Kondisi.angka(nilai.get(inputs.get(0)));
        BigDecimal lama = Kondisi.angka(nilai.get(inputs.get(1)));
        if (baru == null || lama == null) {
            return null;
        }
        int banding = baru.compareTo(lama);
        return banding > 0 ? "kenaikan" : banding < 0 ? "penurunan" : "tidak ada perubahan";
    }

    private static BigDecimal kurang(
            Map<String, Object> nilai, List<String> inputs, String saatNegatif) {
        if (inputs.size() < 2) {
            return null;
        }
        BigDecimal hasil = Kondisi.angka(nilai.get(inputs.get(0)));
        if (hasil == null) {
            return null;
        }
        for (int i = 1; i < inputs.size(); i++) {
            BigDecimal pengurang = Kondisi.angka(nilai.get(inputs.get(i)));
            if (pengurang == null) {
                return null;
            }
            hasil = hasil.subtract(pengurang);
        }
        if (hasil.signum() < 0 && "error".equals(saatNegatif)) {
            throw new IllegalArgumentException("Nilai turunan tidak boleh negatif");
        }
        return hasil;
    }

    private static String tahunBulan(Object value) {
        BigDecimal angka = Kondisi.angka(value);
        if (angka == null) {
            return null;
        }
        int bulan = angka.intValue();
        int tahun = bulan / 12;
        int sisa = bulan % 12;
        if (tahun == 0) {
            return sisa + " bulan";
        }
        if (sisa == 0) {
            return tahun + " tahun";
        }
        return tahun + " tahun " + sisa + " bulan";
    }

    private static String labelCuti(Object value) {
        if (value == null) {
            return null;
        }
        return switch (String.valueOf(value)) {
            case "tahunan" -> "Cuti tahunan";
            case "haid" -> "Cuti haid";
            case "keguguran" -> "Cuti keguguran";
            case "menikah" -> "Cuti menikah";
            case "keluarga_2_hari" -> "Cuti keluarga 2 hari";
            case "kematian_serumah" -> "Cuti kematian anggota serumah";
            case "melahirkan" -> "Cuti melahirkan";
            case "CutiTahunan" -> "Cuti tahunan";
            case "CutiHaid" -> "Cuti haid";
            case "CutiKeguguran" -> "Cuti keguguran";
            case "CutiMenikah" -> "Cuti menikah";
            case "CutiKeluarga" -> "Cuti keluarga";
            case "CutiKematian" -> "Cuti kematian";
            case "CutiMelahirkan" -> "Cuti melahirkan";
            default -> String.valueOf(value);
        };
    }

    private static String satuanCuti(Object value) {
        if (value == null) {
            return null;
        }
        return switch (String.valueOf(value)) {
            case "tahunan" -> "hari kerja";
            case "haid", "menikah", "keluarga_2_hari", "kematian_serumah" -> "hari";
            case "keguguran", "melahirkan" -> "bulan";
            default -> "hari";
        };
    }

    private String hari(Object value) {
        if (value == null) {
            return null;
        }
        return renderer.hari(String.valueOf(value));
    }

    private List<String> pilihan(FieldSpec field) {
        if (!field.pilihan().isEmpty()) {
            return field.pilihan();
        }
        if ("ontology:AlasanPHK".equals(field.sumberPilihan())) {
            return referensi.alasanPhk();
        }
        return List.of();
    }

    private static BagianSpec cariBagian(DokumenTemplate template, String id) {
        return template.bagian().stream()
                .filter(item -> item.id().equals(id))
                .findFirst()
                .orElse(null);
    }

    private static String fragmen(String iri) {
        if (iri == null) {
            return null;
        }
        int hash = iri.lastIndexOf('#');
        return hash >= 0 ? iri.substring(hash + 1) : iri;
    }

    private static Map<String, Object> toStringMap(Map<?, ?> data) {
        Map<String, Object> hasil = new LinkedHashMap<>();
        data.forEach((k, v) -> hasil.put(String.valueOf(k), v));
        return hasil;
    }

    private static String pesan(RuntimeException exc) {
        String pesan = exc.getMessage();
        return pesan == null || pesan.isBlank() ? exc.getClass().getSimpleName() : pesan;
    }

    private record Jalur(String topik, Map<String, Object> fakta, BranchSpec cabang) {
    }
}
