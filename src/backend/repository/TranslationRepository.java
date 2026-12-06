package repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import javax.sql.DataSource;

public class TranslationRepository {
    private final DataSource pool;

    public TranslationRepository(DataSource pool) {
        this.pool = pool;
    }

    // English text -> cached translation, for the texts already translated into targetLang.
    // Texts missing from the map haven't been translated yet.
    public Map<String, String> findTranslations(List<String> texts, String targetLang) throws SQLException {
        Map<String, String> found = new HashMap<>();
        if (texts.isEmpty()) {
            return found;
        }
        try (Connection conn = pool.getConnection()) {
            PreparedStatement stmt = conn.prepareStatement(
                    "SELECT source_text, translated FROM translations "
                            + "WHERE target_lang = ? AND source_text = ANY(?)");
            stmt.setString(1, targetLang);
            stmt.setArray(2, conn.createArrayOf("text", texts.toArray()));
            ResultSet rs = stmt.executeQuery();
            while (rs.next()) {
                found.put(rs.getString("source_text"), rs.getString("translated"));
            }
        }
        return found;
    }

    // ON CONFLICT DO NOTHING: two requests translating the same new text at once both
    // try to insert it, and the second insert is simply skipped
    public void saveTranslations(Map<String, String> translations, String targetLang) throws SQLException {
        if (translations.isEmpty()) {
            return;
        }
        try (Connection conn = pool.getConnection()) {
            PreparedStatement stmt = conn.prepareStatement(
                    "INSERT INTO translations (source_text, target_lang, translated) VALUES (?, ?, ?) "
                            + "ON CONFLICT (source_text, target_lang) DO NOTHING");
            for (Map.Entry<String, String> entry : translations.entrySet()) {
                stmt.setString(1, entry.getKey());
                stmt.setString(2, targetLang);
                stmt.setString(3, entry.getValue());
                stmt.addBatch();
            }
            stmt.executeBatch();
        }
    }
}