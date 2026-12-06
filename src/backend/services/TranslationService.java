package services;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import database.Database;
import models.Language;
import repository.TranslationRepository;

// Translates English UI text through Google Cloud Translation and caches results in the database
public class TranslationService {
    private static final String GOOGLE_URL = "https://translation.googleapis.com/language/translate/v2";
    // Google accepts at most 128 texts per call
    private static final int CHUNK_TEXTS = 100;
    private static final int CHUNK_CHARS = 5_000;
    // /translate is public since the login page needs it so each request is capped
    private static final int MAX_TEXTS = 1_000;
    private static final int MAX_CHARS = 50_000;

    private final TranslationRepository translationRepository;
    private final HttpClient http = HttpClient.newHttpClient();
    private final ObjectMapper json = new ObjectMapper();
    // Google's language list rarely changes, so it's fetched once per server start
    private volatile List<Language> languages;

    public TranslationService(TranslationRepository translationRepository) {
        this.translationRepository = translationRepository;
    }

    // Texts are HTML (format "html"), and so are the translations returned
    public List<String> translate(String target, List<String> texts)
            throws SQLException, IOException, InterruptedException {
        if (texts == null || texts.isEmpty()) {
            return List.of();
        }
        if (texts.size() > MAX_TEXTS || texts.contains(null)) {
            throw new IllegalArgumentException("Send between 1 and " + MAX_TEXTS + " non-null texts");
        }
        if (texts.stream().mapToInt(String::length).sum() > MAX_CHARS) {
            throw new IllegalArgumentException("Texts may total at most " + MAX_CHARS + " characters");
        }
        if (target == null || getLanguages().stream().noneMatch(l -> l.code().equals(target))) {
            throw new IllegalArgumentException("Unsupported language: " + target);
        }
        if (target.equals("en")) {
            return texts;
        }

        List<String> unique = texts.stream().filter(t -> !t.isBlank()).distinct().toList();
        Map<String, String> translated = new HashMap<>(translationRepository.findTranslations(unique, target));
        List<String> missing = unique.stream().filter(t -> !translated.containsKey(t)).toList();
        if (!missing.isEmpty()) {
            Map<String, String> fresh = callGoogle(missing, target);
            translationRepository.saveTranslations(fresh, target);
            translated.putAll(fresh);
        }
        // Blank texts were never sent, so they come back as-is
        return texts.stream().map(t -> translated.getOrDefault(t, t)).toList();
    }

    public List<Language> getLanguages() throws IOException, InterruptedException {
        if (languages == null) {
            HttpRequest request = googleRequest(GOOGLE_URL + "/languages?target=en").GET().build();
            List<Language> list = new ArrayList<>();
            for (JsonNode node : send(request).path("data").path("languages")) {
                list.add(new Language(node.path("language").asText(), node.path("name").asText()));
            }
            languages = List.copyOf(list);
        }
        return languages;
    }

    // Splits the texts into chunks Google accepts and returns English -> translation
    private Map<String, String> callGoogle(List<String> texts, String target)
            throws IOException, InterruptedException {
        Map<String, String> results = new HashMap<>();
        List<String> chunk = new ArrayList<>();
        int chunkChars = 0;
        for (String text : texts) {
            if (!chunk.isEmpty() && (chunk.size() == CHUNK_TEXTS || chunkChars + text.length() > CHUNK_CHARS)) {
                translateChunk(chunk, target, results);
                chunk = new ArrayList<>();
                chunkChars = 0;
            }
            chunk.add(text);
            chunkChars += text.length();
        }
        translateChunk(chunk, target, results);
        return results;
    }

    private void translateChunk(List<String> chunk, String target, Map<String, String> results)
            throws IOException, InterruptedException {
        String body = json.writeValueAsString(Map.of(
                "q", chunk,
                "source", "en",
                "target", target,
                "format", "html"));
        HttpRequest request = googleRequest(GOOGLE_URL)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        JsonNode translations = send(request).path("data").path("translations");
        // Google returns the translations in the same order as the texts
        for (int i = 0; i < chunk.size(); i++) {
            results.put(chunk.get(i), translations.get(i).path("translatedText").asText());
        }
    }

    // The key goes in a header rather than the URL, so it never shows up in logged URLs
    private HttpRequest.Builder googleRequest(String url) {
        return HttpRequest.newBuilder(URI.create(url))
                .header("X-goog-api-key", Database.setting("GOOGLE_TRANSLATE_API_KEY", "translateApiKey"));
    }

    private JsonNode send(HttpRequest request) throws IOException, InterruptedException {
        HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            System.err.println("Translation service error: " + response.body());
            throw new IOException("Translation service returned " + response.statusCode());
        }
        return json.readTree(response.body());
    }
}