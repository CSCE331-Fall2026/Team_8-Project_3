package models;

import java.util.List;

public record TranslationRequest(
        String target,
        List<String> texts) {

}