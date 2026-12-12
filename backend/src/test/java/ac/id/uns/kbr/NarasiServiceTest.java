package ac.id.uns.kbr;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import ac.id.uns.kbr.config.LlmProperties;
import ac.id.uns.kbr.kb.CalculationResult;
import ac.id.uns.kbr.kb.LlmClient;
import ac.id.uns.kbr.kb.NarasiService;

class NarasiServiceTest {

    private static NarasiService deterministik() {
        LlmProperties kosong = new LlmProperties("", "", "", "");
        return new NarasiService(new LlmClient(kosong), new ObjectMapper());
    }

    @Test
    void narasiPhkTerpotongJatuhKeFallbackDeterministik() throws Exception {
        LlmClient client = mock(LlmClient.class);
        when(client.siap()).thenReturn(true);
        when(client.modelNarasi()).thenReturn("model");
        JsonNode respons = new ObjectMapper().readTree(
                "{\"choices\":[{\"message\":{\"content\":\"Narasi terpotong\"},\"finish_reason\":\"length\"}]}");
        when(client.chat(eq("model"), anyList(), isNull(), eq(600))).thenReturn(respons);
        NarasiService service = new NarasiService(client, new ObjectMapper());
        String teks = service.inferensi(
                "PHK",
                List.of("Pesangon", "UPMK", "UPH"),
                new CalculationResult(
                        Map.of("pesangon_bulan", 4.5, "upmk_bulan", 4, "total_bulan", 8.5),
                        42_500_000.0),
                List.of("PP 35/2021 Pasal 43 ayat (1)"),
                Map.of("upahBulanan", 5_000_000));
        assertTrue(teks.contains("Uang pesangon"));
        assertFalse(teks.contains("Narasi terpotong"));
    }

    @Test
    void instruksiPhkTidakDipakaiUntukTopikLain() throws Exception {
        LlmClient client = mock(LlmClient.class);
        when(client.siap()).thenReturn(true);
        when(client.modelNarasi()).thenReturn("model");
        JsonNode respons = new ObjectMapper().readTree(
                "{\"choices\":[{\"message\":{\"content\":\"Narasi lembur\"},\"finish_reason\":\"stop\"}]}");
        when(client.chat(eq("model"), anyList(), isNull(), eq(600))).thenReturn(respons);
        NarasiService service = new NarasiService(client, new ObjectMapper());
        service.inferensi(
                "Lembur",
                List.of("UpahLembur"),
                new CalculationResult(Map.of("jam", 2), 100_000.0),
                List.of("PP 35/2021 Pasal 31"),
                Map.of("upahBulanan", 5_000_000));
        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<Map<String, String>>> captor = ArgumentCaptor.forClass(List.class);
        verify(client).chat(eq("model"), captor.capture(), isNull(), eq(600));
        String sistem = captor.getValue().get(0).get("content");
        assertFalse(sistem.contains("Sebut nominal sebagai total UP + UPMK"));
        assertFalse(sistem.contains("Sebut nominalPesangon"));
    }

    @Test
    void narasiPhkMemisahkanHakUtamaDanTambahan() {
        String teks = deterministik().inferensi(
                "PHK",
                List.of("Pesangon", "UPMK", "UPH", "CutiTahunan", "JaminanSosial"),
                new CalculationResult(
                        Map.of("pesangon_bulan", 4.5, "upmk_bulan", 4, "total_bulan", 8.5),
                        42_500_000.0),
                List.of("PP 35/2021 Pasal 43 ayat (1)"),
                Map.of("upahBulanan", 5_000_000));

        assertTrue(teks.contains("Rp22.500.000"));
        assertTrue(teks.contains("Rp20.000.000"));
        assertTrue(teks.contains("Rp42.500.000"));
        assertTrue(teks.contains("UPH"));
        assertTrue(teks.contains("tidak dihitung"));
        assertTrue(teks.contains("cuti tahunan"));
        assertTrue(teks.contains("jaminan sosial"));
        assertTrue(teks.contains("PP 35/2021 Pasal 43 ayat (1)"));
        assertFalse(teks.contains("hak yang mencakup inferensi"));
        assertFalse(teks.contains("Pesangon, UPMK, UPH, CutiTahunan"));
    }
}
