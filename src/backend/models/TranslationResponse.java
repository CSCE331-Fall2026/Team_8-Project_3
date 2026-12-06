package models;

import java.util.List;

// translations[i] is the translation of texts[i] from the request
public record TranslationResponse(
        List<String> translations) {

}