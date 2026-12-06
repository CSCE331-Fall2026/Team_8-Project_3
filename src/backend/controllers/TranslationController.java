package controllers;

import java.io.IOException;
import java.sql.SQLException;
import java.util.List;

import io.javalin.config.JavalinConfig;
import io.javalin.http.Context;

import models.Access;
import models.Language;
import models.TranslationRequest;
import models.TranslationResponse;
import services.TranslationService;

public class TranslationController {
    private final TranslationService translationService;

    public TranslationController(TranslationService translationService) {
        this.translationService = translationService;
    }

    // Public: the login page is translated before anyone signs in
    public void registerRoutes(JavalinConfig config) {
        config.routes.get("/translate/languages", this::getLanguages, Access.PUBLIC);
        config.routes.post("/translate", this::translate, Access.PUBLIC);
    }

    // GET /translate/languages
    public void getLanguages(Context ctx) throws InterruptedException {
        try {
            List<Language> languages = translationService.getLanguages();
            ctx.json(languages);
        } catch (IOException e) {
            ctx.status(502).result(e.getMessage());
        } catch (IllegalStateException e) {
            // Thrown by Database.setting when the API key isn't configured
            ctx.status(503).result(e.getMessage());
        }
    }

    // POST /translate
    public void translate(Context ctx) throws SQLException, InterruptedException {
        TranslationRequest request = ctx.bodyAsClass(TranslationRequest.class);
        try {
            List<String> translations = translationService.translate(request.target(), request.texts());
            ctx.json(new TranslationResponse(translations));
        } catch (IllegalArgumentException e) {
            ctx.status(400).result(e.getMessage());
        } catch (IOException e) {
            ctx.status(502).result(e.getMessage());
        } catch (IllegalStateException e) {
            ctx.status(503).result(e.getMessage());
        }
    }
}
