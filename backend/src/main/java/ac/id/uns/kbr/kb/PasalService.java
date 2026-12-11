package ac.id.uns.kbr.kb;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.semanticweb.owlapi.model.IRI;
import org.semanticweb.owlapi.model.OWLAnnotation;
import org.semanticweb.owlapi.model.OWLAnnotationProperty;
import org.semanticweb.owlapi.model.OWLClass;
import org.semanticweb.owlapi.model.OWLEntity;
import org.semanticweb.owlapi.model.OWLLiteral;
import org.semanticweb.owlapi.search.EntitySearcher;
import org.springframework.stereotype.Service;

@Service
public class PasalService {

    private static final String DCT_SOURCE = "http://purl.org/dc/terms/source";

    private final OntologyService ontology;

    public PasalService(OntologyService ontology) {
        this.ontology = ontology;
    }

    public List<String> pasal(String topik, CaseSession session, Map<String, Object> fakta) {
        List<OWLEntity> entities = new ArrayList<>();
        switch (topik) {
            case "PHK" -> entities.add(individu(session, teks(fakta, "alasanPHK")));
            case "Lembur" -> {
                entities.add(individu(session, "UpahSejamLembur"));
                entities.add(individu(session, "BatasJamLembur"));
            }
            case "PKWT" -> entities.add(individu(session, "BesaranUangKompensasiPKWT"));
            case "Jamsos" -> {
                entities.add(individu(session, "JHT"));
                entities.add(individu(session, "JP"));
            }
            case "KIA" -> entities.add(individu(session, "KetentuanUpahCutiMelahirkan"));
            case "Cuti" -> {
                String peristiwa = teks(fakta, "peristiwa");
                if (peristiwa.isBlank()) {
                    entities.add(kelas(session, "MemenuhiSyaratCutiTahunan"));
                }
                switch (peristiwa) {
                    case "CutiHaid" ->
                        entities.add(kelas(session, "MemenuhiSyaratCutiHaid"));
                    case "CutiKeguguran" ->
                        entities.add(kelas(session, "MemenuhiSyaratCutiKeguguran"));
                    case "" -> {
                        // Cuti tahunan tanpa peristiwa khusus tidak memakai pasal cuti khusus.
                    }
                    default ->
                        entities.add(kelas(session, "MemenuhiSyaratCutiKhusus"));
                }
            }
            default -> {
            }
        }

        OWLAnnotationProperty pasal = session.df()
                .getOWLAnnotationProperty(IRI.create(OntologyValues.KTN + "pasal"));
        return entities.stream()
                .flatMap(entity -> {
                    String regulasi = namaRegulasi(anotasiIri(entity, DCT_SOURCE));
                    return EntitySearcher.getAnnotations(entity, ontology.modul(), pasal)
                            .map(OWLAnnotation::getValue)
                            .map(value -> value.asLiteral()
                                    .map(OWLLiteral::getLiteral).orElse(""))
                            .filter(teks -> !teks.isBlank())
                            .map(teks -> lengkapi(regulasi, teks));
                })
                .distinct()
                .toList();
    }

    private String anotasiIri(OWLEntity entity, String properti) {
        OWLAnnotationProperty prop = ontology.manager().getOWLDataFactory()
                .getOWLAnnotationProperty(IRI.create(properti));
        return ontology.modul()
                .flatMap(modul -> EntitySearcher.getAnnotations(entity, modul, prop))
                .map(OWLAnnotation::getValue)
                .flatMap(value -> value.asIRI().stream())
                .map(IRI::toString)
                .findFirst()
                .orElse(null);
    }

    private static String lengkapi(String regulasi, String pasal) {
        if (pasal.matches("^(UU|PP|PERPPU|PERPRES|PERMEN|KEPPRES|INPRES|SE|PERDA)\\s.*")) {
            return pasal;
        }
        return regulasi == null || regulasi.isBlank() ? pasal : regulasi + " " + pasal;
    }

    private static String namaRegulasi(String iri) {
        if (iri == null
                || !iri.startsWith("https://example.org/kbr/regulasi#")) {
            return null;
        }
        int hash = iri.lastIndexOf('#');
        String fragmen = hash >= 0 ? iri.substring(hash + 1) : iri;
        String[] bagian = fragmen.split("-");
        if (bagian.length == 3 && bagian[1].matches("\\d+") && bagian[2].matches("\\d{4}")) {
            return bagian[0] + " " + bagian[1] + "/" + bagian[2];
        }
        return fragmen.replace('-', ' ');
    }

    private static OWLEntity individu(CaseSession session, String nama) {
        return session.df().getOWLNamedIndividual(IRI.create(OntologyValues.KTN + nama));
    }

    private static OWLEntity kelas(CaseSession session, String nama) {
        return session.df().getOWLClass(IRI.create(OntologyValues.KTN + nama));
    }

    private static String teks(Map<String, Object> fakta, String key) {
        Object value = fakta.get(key);
        return value == null ? "" : value.toString();
    }
}
