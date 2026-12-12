package ac.id.uns.kbr;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasItems;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import ac.id.uns.kbr.kb.LlmRouter;

@SpringBootTest(properties = {
        "llm.base-url=",
        "llm.api-key="
})
@AutoConfigureMockMvc
class ChatLlmRouteTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private LlmRouter llmRouter;

    @Test
    void topikRouteNonKanonikTetapDikenali() throws Exception {
        when(llmRouter.route(any(), any()))
                .thenReturn(new LlmRouter.Route(
                        "retrieval", List.of("cuti"), Map.of()));

        mockMvc.perform(post("/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"sesi":"llm-topik-case","pesan":"Cuti"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mode").value("retrieval"))
                .andExpect(jsonPath("$.scope.topik", hasItem("Cuti")));
    }

    @Test
    void jawabanKlarifikasiInferensiTidakJatuhKeRetrieval() throws Exception {
        when(llmRouter.route(any(), any()))
                .thenReturn(new LlmRouter.Route(
                        "inferensi", List.of(), Map.of()))
                .thenReturn(new LlmRouter.Route(
                        "retrieval", List.of("cuti"), Map.of()));

        mockMvc.perform(post("/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"sesi":"llm-pending-inferensi","pesan":"apa hak saya"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mode").value("klarifikasi"))
                .andExpect(jsonPath("$.pertanyaan")
                        .value("Ini soal hak pada topik apa?"));

        mockMvc.perform(post("/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"sesi":"llm-pending-inferensi","pesan":"PHK"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mode").value("klarifikasi"))
                .andExpect(jsonPath("$.slot.topik").value("PHK"))
                .andExpect(jsonPath("$.kurang",
                        hasItems("masaKerjaBulan", "upahBulanan", "alasanPHK")));
    }
}
