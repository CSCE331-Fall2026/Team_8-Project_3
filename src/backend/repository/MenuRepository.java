package repository;

import models.*;

import javax.sql.DataSource;
import java.sql.*;
import java.util.ArrayList;
import java.util.List;

public class MenuRepository {
    private static final String COLUMNS = "menu_item_id, menu_item_name::text AS menu_item_name, "
            + "premium_charge, active, menu_item_type::text AS menu_item_type, "
            + "ROUND(premium_charge::numeric * 10)::int AS premium_reward_cost, "
            + "image_path";
    private static final String IMAGE_BASE_URL = System.getenv().getOrDefault(
            "IMAGE_BASE_URL", "https://storage.googleapis.com/team8project3");

    private final DataSource pool;

    public MenuRepository(DataSource pool) {
        this.pool = pool;
    }

    public MenuItem insertMenuItem(CreateMenuItemRequest request, int premiumRewardCost) throws SQLException {
        try (Connection conn = pool.getConnection()) {
            conn.setAutoCommit(false);
            try {
                MenuItem created;
                try (PreparedStatement stmt = conn.prepareStatement(
                        "INSERT INTO menu_items (menu_item_name, premium_charge, menu_item_type, premium_reward_cost) "
                                + "VALUES (?, ?, ?::menu_item_type, ?) RETURNING " + COLUMNS)) {
                    stmt.setString(1, request.menuItemName());
                    stmt.setDouble(2, request.premiumCharge());
                    stmt.setString(3, request.menuItemType().dbValue());
                    stmt.setInt(4, premiumRewardCost);
                    created = query(stmt).get(0);
                }

                try (PreparedStatement stmt = conn.prepareStatement(
                        "INSERT INTO menu_item_details (menu_item_id, ingredient_id, ingredient_quantity) "
                                + "VALUES (?, ?, ?)")) {
                    for (RecipeIngredient ingredient : request.ingredients()) {
                        stmt.setInt(1, created.menuItemId());
                        stmt.setInt(2, ingredient.ingredientId());
                        stmt.setDouble(3, ingredient.quantity());
                        stmt.addBatch();
                    }
                    stmt.executeBatch();
                }
                conn.commit();
                return created;
            } catch (SQLException | RuntimeException e) {
                conn.rollback();
                throw e;
            }
        }
    }

    public MenuItem getMenuItemByID(int id) throws SQLException {
        try (Connection conn = pool.getConnection()) {
            PreparedStatement stmt = conn.prepareStatement("SELECT " + COLUMNS + " FROM menu_items WHERE menu_item_id = ?");
            stmt.setInt(1, id);
            List<MenuItem> menuItems = query(stmt);
            return menuItems.isEmpty() ? null : menuItems.get(0);
        }
    }

    public List<MenuItem> getMenuItems() throws SQLException {
        try (Connection conn = pool.getConnection()) {
            PreparedStatement stmt = conn.prepareStatement(
                    "SELECT " + COLUMNS + " FROM menu_items ORDER BY menu_item_name");
            return query(stmt);
        }
    }

    // Fields left null in the request keep their current value
    public boolean updateMenuItem(int id, MenuItem menuItem) throws SQLException {
        try (Connection conn = pool.getConnection()) {
            PreparedStatement stmt = conn.prepareStatement(
                    "UPDATE menu_items SET menu_item_name = COALESCE(?, menu_item_name), "
                            + "premium_charge = COALESCE(?, premium_charge), "
                            + "active = COALESCE(?, active), "
                            + "menu_item_type = COALESCE(?::menu_item_type, menu_item_type), "
                            + "premium_reward_cost = ROUND(COALESCE(?, premium_charge) * 10)::int "
                            + "WHERE menu_item_id = ?");
            stmt.setString(1, menuItem.menuItemName());
            stmt.setObject(2, menuItem.premiumCharge(), Types.DOUBLE);
            stmt.setObject(3, menuItem.isActive(), Types.BOOLEAN);
            MenuItemType type = menuItem.menuItemType();
            stmt.setString(4, type == null ? null : type.dbValue());
            stmt.setObject(5, menuItem.premiumCharge(), Types.DOUBLE);
            stmt.setInt(6, id);
            return stmt.executeUpdate() > 0;
        }
    }

    public boolean deleteMenuItem(int id) throws SQLException {
        try (Connection conn = pool.getConnection()) {
            PreparedStatement stmt = conn.prepareStatement(
                    "UPDATE menu_items SET active = FALSE WHERE menu_item_id = ?");
            stmt.setInt(1, id);
            return stmt.executeUpdate() > 0;
        }
    }

    private List<MenuItem> query(PreparedStatement stmt) throws SQLException {
        List<MenuItem> menuItems = new ArrayList<>();
        ResultSet rs = stmt.executeQuery();
        while (rs.next()) {
            String path = rs.getString("image_path");
            menuItems.add(new MenuItem(
                    rs.getInt("menu_item_id"),
                    rs.getString("menu_item_name"),
                    rs.getDouble("premium_charge"),
                    rs.getBoolean("active"),
                    MenuItemType.fromDb(rs.getString("menu_item_type")),
                    rs.getInt("premium_reward_cost"),
                    path == null ? null : IMAGE_BASE_URL + "/" + path));
        }
        stmt.close();
        return menuItems;
    }

    public boolean menuItemNameExists(String name) throws SQLException {
        try (Connection conn = pool.getConnection();
             PreparedStatement stmt = conn.prepareStatement(
                     "SELECT 1 FROM menu_items WHERE LOWER(menu_item_name) = LOWER(?)")) {
            stmt.setString(1, name);
            return stmt.executeQuery().next();
        }
    }
}
