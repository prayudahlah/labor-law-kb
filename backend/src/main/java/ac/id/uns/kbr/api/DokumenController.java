package ac.id.uns.kbr.api;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import ac.id.uns.kbr.api.dto.DokumenRequest;
import ac.id.uns.kbr.api.dto.DokumenResponse;
import ac.id.uns.kbr.api.dto.DokumenTemplateDetail;
import ac.id.uns.kbr.api.dto.DokumenTemplateRingkas;
import ac.id.uns.kbr.kb.DokumenService;

@RestController
public class DokumenController {

    private final DokumenService dokumen;

    public DokumenController(DokumenService dokumen) {
        this.dokumen = dokumen;
    }

    @GetMapping("/dokumen/templates")
    public List<DokumenTemplateRingkas> daftarTemplate() {
        return dokumen.daftarTemplate();
    }

    @GetMapping("/dokumen/templates/{kode}")
    public DokumenTemplateDetail detailTemplate(@PathVariable String kode) {
        return dokumen.detail(kode);
    }

    @PostMapping("/dokumen")
    public DokumenResponse buat(@RequestBody DokumenRequest request) {
        return dokumen.buat(request);
    }
}
