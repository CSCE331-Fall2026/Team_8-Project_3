package repository;

import models.XReportRow;
import models.ProductUsageRow;
import models.RestockReportRow;
import models.SalesReportRow;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class ReportsRepository {
    private static final String STORE_TIME_ZONE = "America/Chicago"; // Converts database UTC time to Central
    private static final String ORDER_DATE = "(o.created_at AT TIME ZONE '" + STORE_TIME_ZONE + "')::date";
    private static final String STORE_TODAY = "(now() AT TIME ZONE '" + STORE_TIME_ZONE + "')::date";

    private final DataSource pool;

    public ReportsRepository(DataSource pool) { this.pool = pool; }

    private static final String SALES_QUERY =
            "SELECT mi.menu_item_name, "
                    + "SUM(od.order_qty * cd.servings) AS quantity_sold, "
                    + "COALESCE(SUM(od.order_qty * cd.servings * COALESCE(mi.premium_charge, 0)), 0) AS premium_revenue "
                    + "FROM orders o "
                    + "JOIN order_details od ON od.order_id = o.order_id "
                    + "JOIN combo_details cd ON cd.order_detail_id = od.order_detail_id "
                    + "JOIN menu_items mi ON mi.menu_item_id = cd.menu_item_id "
                    + "WHERE o.order_status = 'paid' AND " + ORDER_DATE + " BETWEEN ? AND ? "
                    + "GROUP BY mi.menu_item_id, mi.menu_item_name "
                    + "ORDER BY mi.menu_item_name";

    private static final String USAGE_QUERY =
            "SELECT i.ingredient_name, i.storage_type::text AS storage_type, i.measurement_units, "
                    + "SUM(od.order_qty * cd.servings * mid.ingredient_quantity) AS quantity_used "
                    + "FROM orders o "
                    + "JOIN order_details od ON od.order_id = o.order_id "
                    + "JOIN combo_details cd ON cd.order_detail_id = od.order_detail_id "
                    + "JOIN menu_item_details mid ON mid.menu_item_id = cd.menu_item_id "
                    + "JOIN ingredients i ON i.ingredient_id = mid.ingredient_id "
                    + "WHERE o.order_status = 'paid' AND " + ORDER_DATE + " BETWEEN ? AND ? "
                    + "AND (?::text IS NULL OR i.storage_type::text = ?) "
                    + "GROUP BY i.ingredient_id, i.ingredient_name, i.storage_type, i.measurement_units "
                    + "ORDER BY i.ingredient_name";

    // Critical means at or below min threshold or expired
    // Warning is stock <= 1.5x min threshold or expiring in 7 days
    private static final String RESTOCK_QUERY =
            "SELECT * FROM ("
                    + "SELECT ingredient_id, ingredient_name, storage_type::text AS storage_type, quantity_in_stock, "
                    + "min_qty_on_hand, measurement_units, shelf_life_days, "
                    + "(expiry_date AT TIME ZONE '" + STORE_TIME_ZONE + "')::date::text AS expires_on, "
                    + "GREATEST((expiry_date AT TIME ZONE '" + STORE_TIME_ZONE + "')::date - " + STORE_TODAY + ", 0) "
                    + "AS days_until_expiry "
                    + "FROM ingredients "
                    + "WHERE (?::text IS NULL OR storage_type::text = ?)"
                    + ") AS i "
                    + "WHERE quantity_in_stock <= min_qty_on_hand * 1.5 OR days_until_expiry <= 7 "
                    + "ORDER BY (quantity_in_stock <= min_qty_on_hand OR days_until_expiry <= 0) DESC, "
                    + "days_until_expiry, ingredient_name";

    private static final String X_REPORT_QUERY =
            "SELECT EXTRACT(HOUR FROM o.created_at AT TIME ZONE '" + STORE_TIME_ZONE + "')::int AS sale_hour, "
                    + "COUNT(*) AS order_count, SUM(o.order_total) AS sales_total "
                    + "FROM orders o "
                    + "WHERE o.order_status = 'paid' AND " + ORDER_DATE + " = " + STORE_TODAY + " "
                    + "GROUP BY sale_hour ORDER BY sale_hour";


    public List<SalesReportRow> getSalesReport(LocalDate start, LocalDate end) throws SQLException {
        List<SalesReportRow> rows = new ArrayList<>();
        try (Connection conn = pool.getConnection();
             PreparedStatement stmt = conn.prepareStatement(SALES_QUERY)) {
            stmt.setDate(1, Date.valueOf(start));
            stmt.setDate(2, Date.valueOf(end));
            ResultSet rs = stmt.executeQuery();
            while (rs.next()) {
                rows.add(new SalesReportRow(
                        rs.getString("menu_item_name"),
                        rs.getInt("quantity_sold"),
                        rs.getDouble("premium_revenue")));
            }
        }
        return rows;
    }

    public List<ProductUsageRow> getProductUsage(LocalDate start, LocalDate end, String storageType)
            throws SQLException {
        List<ProductUsageRow> rows = new ArrayList<>();
        try (Connection conn = pool.getConnection();
             PreparedStatement stmt = conn.prepareStatement(USAGE_QUERY)) {
            stmt.setDate(1, Date.valueOf(start));
            stmt.setDate(2, Date.valueOf(end));
            stmt.setString(3, storageType);
            stmt.setString(4, storageType);
            ResultSet rs = stmt.executeQuery();
            while (rs.next()) {
                rows.add(new ProductUsageRow(
                        rs.getString("ingredient_name"),
                        rs.getString("storage_type"),
                        rs.getDouble("quantity_used"),
                        rs.getString("measurement_units")));
            }
        }
        return rows;
    }

    public List<RestockReportRow> getRestockReport(String storageType) throws SQLException {
        List<RestockReportRow> rows = new ArrayList<>();
        try (Connection conn = pool.getConnection();
             PreparedStatement stmt = conn.prepareStatement(RESTOCK_QUERY)) {
            stmt.setString(1, storageType);
            stmt.setString(2, storageType);
            ResultSet rs = stmt.executeQuery();
            while (rs.next()) {
                double quantity = rs.getDouble("quantity_in_stock");
                double minimum = rs.getDouble("min_qty_on_hand");
                int daysUntilExpiry = rs.getInt("days_until_expiry");
                boolean critical = quantity <= minimum || daysUntilExpiry <= 0;
                rows.add(new RestockReportRow(
                        rs.getInt("ingredient_id"),
                        rs.getString("ingredient_name"),
                        rs.getString("storage_type"),
                        quantity,
                        minimum,
                        rs.getString("measurement_units"),
                        rs.getInt("shelf_life_days"),
                        rs.getString("expires_on"),
                        daysUntilExpiry,
                        critical ? "critical" : "warning"));
            }
        }
        return rows;
    }

    public List<XReportRow> getXReport() throws SQLException {
        List<XReportRow> rows = new ArrayList<>();
        try (Connection conn = pool.getConnection();
             PreparedStatement stmt = conn.prepareStatement(X_REPORT_QUERY)) {
            ResultSet rs = stmt.executeQuery();
            while (rs.next()) {
                rows.add(new XReportRow(
                        String.format("%02d:00", rs.getInt("sale_hour")),
                        rs.getInt("order_count"),
                        rs.getDouble("sales_total")));
            }
        }
        return rows;
    }
}
