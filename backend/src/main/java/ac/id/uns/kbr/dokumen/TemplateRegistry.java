package ac.id.uns.kbr.dokumen;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Component;
import org.yaml.snakeyaml.LoaderOptions;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;

import ac.id.uns.kbr.dokumen.DokumenTemplate.BagianSpec;
import ac.id.uns.kbr.dokumen.DokumenTemplate.BranchSpec;
import ac.id.uns.kbr.dokumen.DokumenTemplate.FieldSpec;
import ac.id.uns.kbr.dokumen.DokumenTemplate.ReasoningSpec;
import ac.id.uns.kbr.dokumen.DokumenTemplate.ValueSpec;
import jakarta.annotation.PostConstruct;

/**
 * Memuat dan memvalidasi seluruh template schema v1.
 *
 * <p>Registry gagal saat startup bila ada kode ganda, field ganda, operasi
 * atau kondisi yang tidak dikenal, referensi yang bukan {@code ktn:}, atau
 * nama validasi yang belum punya handler. Ini disengaja: template rusak harus
 * terlihat sebelum melayani request.
 */
@Component
public class TemplateRegistry {

    private static final Set<String> TIPE_FIELD = Set.of(
            "text", "textarea", "date", "time", "integer", "decimal", "select", "boolean");

    private static final Set<String> OPERASI = Set.of(
            "case_references", "case_result", "case_result_by_branch", "enum_label",
            "leave_unit", "multiply", "ontology_label", "percentage_change",
            "change_direction", "subtract", "sum", "weekday_id", "years_months_display");

    private static final Set<String> KUNCI_KONDISI = Set.of(
            "field", "equals", "in", "gt", "inferred_right", "all_values_present");

    private static final Set<String> VALIDASI = Set.of(
            "supported_pkwtt_case_only", "reason_supported_by_calculation_provider",
            "positive_wage_and_integral_months", "require_consistent_inference_outputs",
            "no_user_override_of_computed_values", "effective_date_review",
            "prior_notice_date_order", "procedure_confirmation_required",
            "review_work_schedule", "review_company_policy",
            "date_order", "integer_days_when_day_unit",
            "annual_balance_only_for_annual_leave",
            "check_requested_duration_against_supported_entitlement",
            "kia_special_condition_confirmation", "no_calendar_day_subtraction",
            "return_date_after_leave", "approval_confirmation_required",
            "insufficient_balance_blocks_approved_draft",
            "nonnegative_wage_components", "contract_date_and_time_order",
            "review_minimum_wage_and_work_schedule", "pkwt_end_after_start",
            "review_contract_term_and_actual_extensions", "review_probation_limit_from_kb",
            "positive_wage_total", "wage_composition_review", "minimum_wage_review",
            "effective_date_order_review");

    private final Map<String, DokumenTemplate> templates = new LinkedHashMap<>();

    @PostConstruct
    public void muat() throws IOException {
        PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver();
        Resource[] resources = resolver.getResources("classpath:dokumen/templates/*.yml");
        if (resources.length == 0) {
            throw new IllegalStateException("Tidak ada template di dokumen/templates");
        }
        List<String> berkas = new ArrayList<>();
        for (Resource resource : resources) {
            berkas.add(resource.getFilename());
        }
        berkas.sort(String::compareTo);
        for (String nama : berkas) {
            Resource resource = resolver.getResource("classpath:dokumen/templates/" + nama);
            DokumenTemplate template = baca(resource, nama);
            if (templates.putIfAbsent(template.kode(), template) != null) {
                throw new IllegalStateException("Kode template ganda: " + template.kode());
            }
        }
    }

    public List<DokumenTemplate> semua() {
        return List.copyOf(templates.values());
    }

    public DokumenTemplate ambil(String kode) {
        DokumenTemplate template = templates.get(kode);
        if (template == null) {
            throw new IllegalArgumentException("template dokumen tidak dikenal: " + kode);
        }
        return template;
    }

    private DokumenTemplate baca(Resource resource, String nama) throws IOException {
        try (InputStream input = resource.getInputStream()) {
            LoaderOptions options = new LoaderOptions();
            options.setAllowDuplicateKeys(false);
            Yaml yaml = new Yaml(new SafeConstructor(options));
            Map<String, Object> root = map(yaml.load(input));
            return parse(root, nama);
        } catch (RuntimeException exc) {
            if (exc instanceof IllegalStateException state) {
                throw state;
            }
            throw new IllegalStateException("Template " + nama + " tidak valid: " + exc.getMessage(), exc);
        }
    }

    private DokumenTemplate parse(Map<String, Object> root, String berkas) {
        int versi = angka(root.get("schema_version"), 0).intValue();
        if (versi != 1) {
            gagal(berkas, "schema_version harus 1");
        }
        String kode = teks(root.get("kode"));
        if (kode.isBlank()) {
            gagal(berkas, "kode wajib diisi");
        }

        List<FieldSpec> fields = new ArrayList<>();
        Set<String> namaField = new LinkedHashSet<>();
        for (Object item : daftar(root.get("fields"))) {
            Map<String, Object> data = map(item);
            FieldSpec field = new FieldSpec(
                    teks(data.get("nama")),
                    teks(data.get("label")),
                    teks(data.get("type")),
                    bool(data.get("required")),
                    map(data.get("required_when")),
                    map(data.get("show_when")),
                    data.get("must_equal"),
                    desimal(data.get("minimum")),
                    desimal(data.get("maximum")),
                    desimal(data.get("exclusive_minimum")),
                    teksList(data.get("options")),
                    teks(data.get("options_source")),
                    teks(data.get("format")),
                    teks(data.get("help_text")).isBlank()
                            ? teks(data.get("help"))
                            : teks(data.get("help_text")),
                    teks(data.get("placeholder")),
                    teks(data.get("example")),
                    petaTeks(data.get("option_labels")),
                    petaTeks(data.get("option_descriptions")));
            if (field.nama().isBlank()) {
                gagal(berkas, "field tanpa nama");
            }
            if (!namaField.add(field.nama())) {
                gagal(berkas, "field ganda: " + field.nama());
            }
            if (!TIPE_FIELD.contains(field.tipe())) {
                gagal(berkas, "tipe field tidak dikenal: " + field.tipe());
            }
            if (!field.sumberPilihan().isEmpty()
                    && !field.sumberPilihan().equals("ontology:AlasanPHK")) {
                gagal(berkas, "options_source tidak didukung: " + field.sumberPilihan());
            }
            validasiKondisi(field.wajibSaat(), berkas, "required_when " + field.nama());
            validasiKondisi(field.tampilSaat(), berkas, "show_when " + field.nama());
            fields.add(field);
        }

        List<ValueSpec> values = new ArrayList<>();
        Set<String> namaValue = new LinkedHashSet<>();
        for (Object item : daftar(root.get("values"))) {
            Map<String, Object> data = map(item);
            ValueSpec value = new ValueSpec(
                    teks(data.get("nama")),
                    teks(data.get("source")),
                    teks(data.get("operation")),
                    teks(data.get("input")),
                    teksList(data.get("inputs")),
                    teks(data.get("path")),
                    teks(data.get("format")),
                    map(data.get("condition")),
                    teks(data.get("on_negative")));
            if (value.nama().isBlank()) {
                gagal(berkas, "value tanpa nama");
            }
            if (!namaValue.add(value.nama())) {
                gagal(berkas, "value ganda: " + value.nama());
            }
            if (namaField.contains(value.nama())) {
                gagal(berkas, "value menimpa field: " + value.nama());
            }
            if (!OPERASI.contains(value.operasi())) {
                gagal(berkas, "operasi tidak dikenal: " + value.operasi());
            }
            if (!value.saatNegatif().isEmpty() && !value.saatNegatif().equals("error")) {
                gagal(berkas, "on_negative tidak didukung: " + value.saatNegatif());
            }
            validasiKondisi(value.kondisi(), berkas, "condition " + value.nama());
            values.add(value);
        }

        List<String> validation = teksList(root.get("validation"));
        for (String nama : validation) {
            if (!VALIDASI.contains(nama)) {
                gagal(berkas, "validasi belum punya handler: " + nama);
            }
        }

        List<BagianSpec> bagian = new ArrayList<>();
        Set<String> idBagian = new LinkedHashSet<>();
        for (Object item : daftar(root.get("sections"))) {
            Map<String, Object> data = map(item);
            List<String> referensi = teksList(data.get("references"));
            for (String ref : referensi) {
                if (!ref.startsWith("ktn:")) {
                    gagal(berkas, "referensi harus berawalan ktn:: " + ref);
                }
            }
            Map<String, List<String>> referensiCabang = new LinkedHashMap<>();
            for (Map.Entry<String, Object> entry
                    : map(data.get("references_by_branch")).entrySet()) {
                List<String> daftar = teksList(entry.getValue());
                for (String ref : daftar) {
                    if (!ref.startsWith("ktn:")) {
                        gagal(berkas, "referensi cabang harus berawalan ktn:: " + ref);
                    }
                }
                referensiCabang.put(entry.getKey(), daftar);
            }
            BagianSpec spec = new BagianSpec(
                    teks(data.get("id")),
                    teks(data.get("title")),
                    teks(data.get("type")).isBlank() ? "paragraph" : teks(data.get("type")),
                    teks(data.get("template")),
                    referensi,
                    referensiCabang,
                    teksList(data.get("source_citations")),
                    teks(data.get("review_status")),
                    map(data.get("condition")),
                    teks(data.get("reference_selection")));
            if (spec.id().isBlank()) {
                gagal(berkas, "section tanpa id");
            }
            if (!idBagian.add(spec.id())) {
                gagal(berkas, "section ganda: " + spec.id());
            }
            if (spec.template().isBlank()) {
                gagal(berkas, "section tanpa template: " + spec.id());
            }
            validasiKondisi(spec.kondisi(), berkas, "condition " + spec.id());
            bagian.add(spec);
        }

        ReasoningSpec reasoning = null;
        if (root.get("reasoning") instanceof Map<?, ?> raw) {
            Map<String, Object> data = map(raw);
            String strategi = teks(data.get("strategy"));
            Map<String, String> pemetaan = petaTeks(data.get("input_mapping"));
            Map<String, String> pemetaanUmum = petaTeks(data.get("common_input_mapping"));
            List<String> kontrak = teksList(data.get("allowed_contracts"));
            Map<String, BranchSpec> cabang = new LinkedHashMap<>();
            for (Map.Entry<String, Object> entry : map(data.get("branches")).entrySet()) {
                Map<String, Object> b = map(entry.getValue());
                List<String> referensi = teksList(b.get("references"));
                for (String ref : referensi) {
                    if (!ref.startsWith("ktn:")) {
                        gagal(berkas, "referensi cabang harus berawalan ktn:: " + ref);
                    }
                }
                cabang.put(entry.getKey(), new BranchSpec(
                        teks(b.get("topik")),
                        map(b.get("constants")),
                        petaTeks(b.get("input_mapping")),
                        teks(b.get("required_right")),
                        teks(b.get("duration_path")),
                        teks(b.get("unit")),
                        referensi,
                        map(b.get("required_confirmation")),
                        teks(b.get("review"))));
            }
            if (!strategi.equals("single") && !strategi.equals("select_by_field")) {
                gagal(berkas, "strategi reasoning tidak dikenal: " + strategi);
            }
            if (strategi.equals("single") && teks(data.get("topik")).isBlank()) {
                gagal(berkas, "reasoning single tanpa topik");
            }
            if (strategi.equals("select_by_field")) {
                if (teks(data.get("selector")).isBlank()) {
                    gagal(berkas, "reasoning select_by_field tanpa selector");
                }
                if (cabang.isEmpty()) {
                    gagal(berkas, "reasoning select_by_field tanpa cabang");
                }
            }
            reasoning = new ReasoningSpec(
                    strategi,
                    teks(data.get("topik")),
                    teks(data.get("selector")),
                    pemetaan,
                    pemetaanUmum,
                    kontrak,
                    cabang);
        }

        return new DokumenTemplate(
                kode,
                teks(root.get("preset")),
                teks(root.get("judul")),
                teks(root.get("status")).isBlank() ? "draft_pending_expert_review" : teks(root.get("status")),
                List.copyOf(fields),
                List.copyOf(values),
                validation,
                List.copyOf(bagian),
                teksList(root.get("review_notes")),
                reasoning);
    }

    private static void validasiKondisi(Map<String, Object> kondisi, String berkas, String konteks) {
        if (kondisi == null || kondisi.isEmpty()) {
            return;
        }
        for (String kunci : kondisi.keySet()) {
            if (!KUNCI_KONDISI.contains(kunci)) {
                gagal(berkas, konteks + " memakai kunci tidak dikenal: " + kunci);
            }
        }
        if (kondisi.containsKey("field")) {
            boolean punyaOperator = kondisi.containsKey("equals")
                    || kondisi.containsKey("in")
                    || kondisi.containsKey("gt");
            if (!punyaOperator) {
                gagal(berkas, konteks + " field tanpa operator");
            }
        } else if (!kondisi.containsKey("inferred_right")
                && !kondisi.containsKey("all_values_present")) {
            gagal(berkas, konteks + " tidak punya kondisi yang dikenal");
        }
    }

    private static void gagal(String berkas, String pesan) {
        throw new IllegalStateException("Template " + berkas + ": " + pesan);
    }

    private static Map<String, Object> map(Object value) {
        if (value instanceof Map<?, ?> data) {
            Map<String, Object> hasil = new LinkedHashMap<>();
            data.forEach((k, v) -> hasil.put(String.valueOf(k), v));
            return hasil;
        }
        return Map.of();
    }

    private static List<Object> daftar(Object value) {
        if (value instanceof List<?> data) {
            return List.copyOf(data);
        }
        return List.of();
    }

    private static List<String> teksList(Object value) {
        if (value instanceof List<?> data) {
            return data.stream().map(String::valueOf).toList();
        }
        return List.of();
    }

    private static Map<String, String> petaTeks(Object value) {
        Map<String, String> hasil = new LinkedHashMap<>();
        map(value).forEach((k, v) -> hasil.put(k, String.valueOf(v)));
        return hasil;
    }

    private static String teks(Object value) {
        return value == null ? "" : String.valueOf(value);
    }

    private static boolean bool(Object value) {
        return value instanceof Boolean b && b;
    }

    private static BigDecimal angka(Object value, int bawaan) {
        return desimal(value) == null ? BigDecimal.valueOf(bawaan) : desimal(value);
    }

    private static BigDecimal desimal(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return new BigDecimal(String.valueOf(value));
        } catch (NumberFormatException exc) {
            return null;
        }
    }
}
