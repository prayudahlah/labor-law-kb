package ac.id.uns.kbr.dokumen;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.semanticweb.owlapi.model.IRI;
import org.semanticweb.owlapi.model.OWLAnnotation;
import org.semanticweb.owlapi.model.OWLAnnotationProperty;
import org.semanticweb.owlapi.model.OWLAnnotationValue;
import org.semanticweb.owlapi.model.OWLEntity;
import org.semanticweb.owlapi.model.OWLLiteral;
import org.semanticweb.owlapi.model.OWLOntology;
import org.semanticweb.owlapi.model.OWLOntologyManager;
import org.semanticweb.owlapi.search.EntitySearcher;
import org.springframework.stereotype.Component;

import ac.id.uns.kbr.api.dto.DokumenReferensi;
import ac.id.uns.kbr.kb.OntologyService;
import ac.id.uns.kbr.kb.OntologyValues;
import jakarta.annotation.PostConstruct;

/**
 * Menjembatani IRI template ke entitas dan anotasi di KB.
 *
 * <p>Hanya memakai data yang benar-benar ada di ontology. Referensi yang tidak
 * ditemukan dikembalikan dengan {@code ditemukan=false}, bukan diganti dengan
 * kutipan karangan.
 */
@Component
public class ReferensiService {

    private static final String DCT_SOURCE = "http://purl.org/dc/terms/source";
    private static final String RDFS_LABEL = "http://www.w3.org/2000/01/rdf-schema#label";

    private final OntologyService ontology;
    private final Map<String, OWLEntity> index = new LinkedHashMap<>();
    private final Map<String, String> pasalKeRegulasi = new LinkedHashMap<>();

    public ReferensiService(OntologyService ontology) {
        this.ontology = ontology;
    }

    @PostConstruct
    public void muat() {
        OWLOntologyManager manager = ontology.manager();
        OWLAnnotationProperty pasal = manager.getOWLDataFactory()
                .getOWLAnnotationProperty(IRI.create(OntologyValues.KTN + "pasal"));
        for (OWLOntology modul : ontology.modul().toList()) {
            for (OWLEntity entity : modul.signature().toList()) {
                index.putIfAbsent(entity.getIRI().getFragment(), entity);
                String regulasi = namaRegulasi(anotasiIri(entity, modul, DCT_SOURCE));
                for (OWLAnnotation annotation : EntitySearcher.getAnnotations(entity, modul, pasal).toList()) {
                    String teks = literal(annotation.getValue());
                    if (teks != null && !teks.isBlank()) {
                        pasalKeRegulasi.putIfAbsent(teks, regulasi);
                    }
                }
            }
        }
    }

    public List<DokumenReferensi> resolusi(List<String> iris) {
        List<DokumenReferensi> hasil = new ArrayList<>();
        Set<String> sudah = new LinkedHashSet<>();
        for (String teks : iris) {
            if (teks == null || !teks.startsWith("ktn:")) {
                continue;
            }
            String nama = teks.substring("ktn:".length());
            if (!sudah.add(nama)) {
                continue;
            }
            OWLEntity entity = index.get(nama);
            if (entity == null) {
                hasil.add(new DokumenReferensi(teks, null, null, List.of(), false));
                continue;
            }
            String pasal = anotasiTeks(entity, "pasal");
            String regulasi = namaRegulasi(anotasiIri(entity, DCT_SOURCE));
            String tautan = anotasiIri(entity, "tautanSumber");
            List<String> topik = topik(entity);
            hasil.add(new DokumenReferensi(
                    teks,
                    lengkapiPasal(pasal, regulasi),
                    tautan,
                    topik,
                    true));
        }
        return hasil;
    }

    public String label(String nama) {
        if (nama == null || nama.isBlank()) {
            return "";
        }
        OWLEntity entity = index.get(nama);
        if (entity != null) {
            String label = anotasiTeks(entity, RDFS_LABEL);
            if (label != null && !label.isBlank()) {
                return label;
            }
        }
        return pisahKataNama(nama);
    }

    public List<String> alasanPhk() {
        OWLOntologyManager manager = ontology.manager();
        return OntologyValues.individuals(manager, "AlasanPHK").stream()
                .filter(individu -> OntologyValues.optionalString(
                        manager, individu, "pengaliUP") != null)
                .filter(individu -> OntologyValues.optionalString(
                        manager, individu, "pengaliUPMK") != null)
                .map(individu -> individu.getIRI().getFragment())
                .sorted()
                .toList();
    }

    /**
     * Menambahkan nama regulasi pada kutipan pasal yang belum memuatnya.
     * Bila tidak ada bukti regulasi, teks asli dikembalikan apa adanya.
     */
    public String lengkapiPasal(String pasal) {
        return lengkapiPasal(pasal, null);
    }

    public String lengkapiPasal(String pasal, String regulasi) {
        if (pasal == null || pasal.isBlank()) {
            return null;
        }
        if (pasal.matches("^(UU|PP|PERPPU|PERPRES|PERMEN|KEPPRES|INPRES|SE|PERDA)\\s.*")) {
            return pasal;
        }
        String sumber = regulasi == null || regulasi.isBlank()
                ? pasalKeRegulasi.get(pasal)
                : regulasi;
        return sumber == null || sumber.isBlank() ? pasal : sumber + " " + pasal;
    }

    private String anotasiTeks(OWLEntity entity, String nama) {
        for (OWLOntology modul : ontology.modul().toList()) {
            String teks = anotasiTeks(entity, modul, nama);
            if (teks != null) {
                return teks;
            }
        }
        return null;
    }

    private String anotasiTeks(OWLEntity entity, OWLOntology modul, String nama) {
        OWLAnnotationProperty properti = ontology.manager().getOWLDataFactory()
                .getOWLAnnotationProperty(IRI.create(
                        nama.startsWith("http") ? nama : OntologyValues.KTN + nama));
        return EntitySearcher.getAnnotations(entity, modul, properti)
                .map(OWLAnnotation::getValue)
                .map(ReferensiService::literal)
                .filter(teks -> teks != null && !teks.isBlank())
                .findFirst()
                .orElse(null);
    }

    private String anotasiIri(OWLEntity entity, String nama) {
        for (OWLOntology modul : ontology.modul().toList()) {
            String teks = anotasiIri(entity, modul, nama);
            if (teks != null) {
                return teks;
            }
        }
        return null;
    }

    private String anotasiIri(OWLEntity entity, OWLOntology modul, String nama) {
        OWLAnnotationProperty properti = ontology.manager().getOWLDataFactory()
                .getOWLAnnotationProperty(IRI.create(
                        nama.startsWith("http") ? nama : OntologyValues.KTN + nama));
        return EntitySearcher.getAnnotations(entity, modul, properti)
                .map(OWLAnnotation::getValue)
                .map(ReferensiService::iri)
                .filter(teks -> teks != null && !teks.isBlank())
                .findFirst()
                .orElse(null);
    }

    private List<String> topik(OWLEntity entity) {
        Set<String> hasil = new LinkedHashSet<>();
        for (OWLOntology modul : ontology.modul().toList()) {
            OWLAnnotationProperty properti = ontology.manager().getOWLDataFactory()
                    .getOWLAnnotationProperty(IRI.create(
                            OntologyValues.KTN + "berkaitanTopik"));
            List<OWLAnnotation> anotasi =
                    EntitySearcher.getAnnotations(entity, modul, properti).toList();
            for (OWLAnnotation item : anotasi) {
                tambahTopik(hasil, iri(item.getValue()));
            }
            if (entity instanceof org.semanticweb.owlapi.model.OWLNamedIndividual individu) {
                var property = ontology.manager().getOWLDataFactory()
                        .getOWLObjectProperty(IRI.create(
                                OntologyValues.KTN + "berkaitanTopik"));
                EntitySearcher.getObjectPropertyValues(individu, property, modul)
                        .filter(org.semanticweb.owlapi.model.OWLNamedIndividual.class::isInstance)
                        .map(org.semanticweb.owlapi.model.OWLNamedIndividual.class::cast)
                        .forEach(item -> tambahTopik(hasil, item.getIRI().toString()));
            }
        }
        return List.copyOf(hasil);
    }

    private static void tambahTopik(Set<String> hasil, String iri) {
        if (iri == null) {
            return;
        }
        int hash = iri.lastIndexOf('#');
        String fragmen = hash >= 0 ? iri.substring(hash + 1) : iri;
        hasil.add(fragmen.startsWith("Topik")
                ? fragmen.substring("Topik".length())
                : fragmen);
    }

    private static String literal(OWLAnnotationValue value) {
        return value.asLiteral().map(OWLLiteral::getLiteral).orElse(null);
    }

    private static String iri(OWLAnnotationValue value) {
        return value.asIRI().map(IRI::toString).orElse(null);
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

    private static String pisahKataNama(String nama) {
        String hasil = nama.replaceAll("([a-z0-9])([A-Z])", "$1 $2")
                .replace('_', ' ')
                .trim();
        return hasil.isBlank() ? nama : hasil;
    }
}
