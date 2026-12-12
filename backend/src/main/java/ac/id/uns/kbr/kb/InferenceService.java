package ac.id.uns.kbr.kb;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import org.semanticweb.owlapi.model.OWLNamedIndividual;
import org.springframework.stereotype.Service;

import ac.id.uns.kbr.api.dto.InferRequest;
import ac.id.uns.kbr.api.dto.InferResponse;
import ac.id.uns.kbr.validation.CaseValidator;
import ac.id.uns.kbr.validation.ValidationService;
import openllet.owlapi.OpenlletReasoner;

@Service
public class InferenceService {

    private final ReasonerService reasoner;
    private final Forms forms;
    private final CalculationProvider calculation;
    private final PasalService pasal;
    private final NarasiService narasi;
    private final ValidationService validation;
    private final CaseValidator caseValidator;

    public InferenceService(
            ReasonerService reasoner,
            Forms forms,
            CalculationProvider calculation,
            PasalService pasal,
            NarasiService narasi,
            ValidationService validation,
            CaseValidator caseValidator) {
        this.reasoner = reasoner;
        this.forms = forms;
        this.calculation = calculation;
        this.pasal = pasal;
        this.narasi = narasi;
        this.validation = validation;
        this.caseValidator = caseValidator;
    }

    public InferResponse infer(InferRequest request) {
        HasilInferensi hasil = inferStruktur(request);
        String teks = narasi.inferensi(
                hasil.topik(),
                hasil.hak(),
                new CalculationResult(hasil.rincian(), hasil.nominal()),
                hasil.pasal(),
                request.fakta());

        return new InferResponse(
                "inferensi", hasil.hak(), hasil.rincian(), hasil.nominal(),
                hasil.pasal(), teks, "Bukan nasihat hukum.");
    }

    /**
     * Jalur inferensi tanpa narasi, dipakai oleh penyusunan dokumen.
     * Nilai yang dikembalikan sama dengan yang dipakai {@link #infer(InferRequest)}.
     */
    public HasilInferensi inferStruktur(InferRequest request) {
        validation.validasi(request);

        return reasoner.denganKasus(session -> {
            forms.isi(session, request.topik(), request.fakta());
            caseValidator.validasi(session, request.topik());
            OpenlletReasoner owlReasoner = session.reasoner();
            OWLNamedIndividual kasus = OntologyValues.individual(session.manager(), "KasusPekerja");

            Set<String> tipe = owlReasoner.getTypes(kasus, false).getFlattened().stream()
                    .map(kelas -> kelas.getIRI().getFragment())
                    .collect(Collectors.toSet());
            List<String> hak = HakMapper.map(tipe);
            if ("Cuti".equals(request.topik())
                    && !"CutiHaid".equals(request.fakta().get("peristiwa"))) {
                hak = hak.stream()
                        .filter(item -> !"CutiHaid".equals(item))
                        .toList();
            }

            CalculationResult hasil = calculation.hitung(
                    request.topik(), kasus, session.manager(), owlReasoner, tipe);
            List<String> dasar = pasal.pasal(request.topik(), session, request.fakta());

            return new HasilInferensi(
                    request.topik(), hak, hasil.rincian(), hasil.nominal(), dasar);
        });
    }

    public record HasilInferensi(
            String topik,
            List<String> hak,
            java.util.Map<String, Object> rincian,
            Double nominal,
            List<String> pasal) {
    }
}
