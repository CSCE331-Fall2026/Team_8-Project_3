package repository;

import models.Combo;
import models.UpdateComboRequest;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.util.ArrayList;
import java.util.List;

public class CombosRepository {
    private static final String EFFECTIVE_PRICE =
            "CASE WHEN combo_name::text = 'A la carte' AND COALESCE(combo_price, 0) = 0 "
                    + "THEN 4.99 ELSE combo_price END";
    private static final String COLUMNS = "combo_id, combo_name::text AS combo_name, "
            + EFFECTIVE_PRICE + " AS combo_price, "
            + "ROUND((" + EFFECTIVE_PRICE + ")::numeric * 10)::int AS rewards_cost, "
            + "image_path";

    private static final String IMAGE_BASE_URL = System.getenv().getOrDefault(
            "IMAGE_BASE_URL", "https://storage.googleapis.com/team8project3");

    private final DataSource pool;

    public CombosRepository(DataSource pool) {
        this.pool = pool;
    }

    public List<Combo> getCombos() throws SQLException {
        List<Combo> combos = new ArrayList<>();
        try (Connection conn = pool.getConnection();
             PreparedStatement stmt = conn.prepareStatement(
                     "SELECT " + COLUMNS + " FROM combos ORDER BY combo_id")) {
            ResultSet rs = stmt.executeQuery();
            while (rs.next()) {
                combos.add(toCombo(rs));
            }
        }
        return combos;
    }

    public Combo getComboByID(int id) throws SQLException {
        try (Connection conn = pool.getConnection();
             PreparedStatement stmt = conn.prepareStatement(
                     "SELECT " + COLUMNS + " FROM combos WHERE combo_id = ?")) {
            stmt.setInt(1, id);
            ResultSet rs = stmt.executeQuery();
            return rs.next() ? toCombo(rs) : null;
        }
    }

    public Combo updateCombo(int id, UpdateComboRequest request) throws SQLException {
        try (Connection conn = pool.getConnection();
             PreparedStatement stmt = conn.prepareStatement(
                     "UPDATE combos SET combo_price = COALESCE(?, combo_price), "
                             + "rewards_cost = ROUND(COALESCE(?, combo_price) * 10)::int "
                             + "WHERE combo_id = ? RETURNING " + COLUMNS)) {
            stmt.setObject(1, request.comboPrice(), Types.DOUBLE);
            stmt.setObject(2, request.comboPrice(), Types.DOUBLE);
            stmt.setInt(3, id);
            ResultSet rs = stmt.executeQuery();
            return rs.next() ? toCombo(rs) : null;
        }
    }

    private Combo toCombo(ResultSet rs) throws SQLException {
        String path = rs.getString("image_path");
        return new Combo(
                rs.getInt("combo_id"),
                rs.getString("combo_name"),
                rs.getDouble("combo_price"),
                rs.getInt("rewards_cost"),
                path == null ? null : IMAGE_BASE_URL + "/" + path);
    }
}