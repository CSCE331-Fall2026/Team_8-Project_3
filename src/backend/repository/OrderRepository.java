package repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.util.*;

import models.*;

import javax.sql.DataSource;

public class OrderRepository {
    private static final String EFFECTIVE_COMBO_PRICE =
            "CASE WHEN c.combo_name::text = 'A la carte' AND COALESCE(c.combo_price, 0) = 0 "
                    + "THEN 4.99 ELSE c.combo_price END";
    private static final String COLUMNS = "order_id, customer_id, cashier_id, order_status::text AS order_status, "
            + "order_channel::text AS order_channel, created_at::text AS created_at, updated_at::text AS updated_at, "
            + "payment_method::text AS payment_method, order_total, rewards_earned, rewards_spent";

    private final DataSource pool;

    public OrderRepository(DataSource pool) {
        this.pool = pool;
    }

    public Order placeOrder(PlaceOrderRequest request, OrderChannel channel, PaymentType paymentType) throws SQLException {
        try (Connection conn = pool.getConnection()) {
            conn.setAutoCommit(false);
            try {
                int orderId = insertOrderRow(conn, request.customerId(), request.cashierId(), channel, paymentType);
                for (OrderLine line : request.lines()) {
                    insertLine(conn, orderId, line);
                }
                Order order = writeOrderTotal(conn, orderId);
                if (order.rewardsSpent() > 0 && order.customerId() == null) {
                    throw new IllegalArgumentException("Rewards payment requires a customer");
                }
                if (order.customerId() != null) {
                    applyRewards(conn, order);
                }
                updateIngredientStock(conn, orderId);
                conn.commit();
                return order;
            } catch (SQLException | RuntimeException e) {
                conn.rollback();
                throw e;
            }
        }
    }

    public Order getOrderById(int id) throws SQLException {
        try (Connection conn = pool.getConnection()) {
            PreparedStatement stmt = conn.prepareStatement("SELECT " + COLUMNS + " FROM orders WHERE order_id = ?");
            stmt.setInt(1, id);
            List<Order> orders = query(stmt);
            return orders.isEmpty() ? null : orders.get(0);
        }
    }

    public List<Order> getRecentOrders(int n) throws SQLException {
        try (Connection conn = pool.getConnection()) {
            PreparedStatement stmt = conn.prepareStatement(
                    "SELECT " + COLUMNS + " FROM orders ORDER BY created_at DESC LIMIT ?");
            stmt.setInt(1, n);
            return query(stmt);
        }
    }

    public List<CustomerOrder> getOrdersForCustomer(int customerId, int limit) throws SQLException {
        try (Connection conn = pool.getConnection()) {
            List<Order> orders;
            try (PreparedStatement stmt = conn.prepareStatement(
                    "SELECT " + COLUMNS + " FROM orders WHERE customer_id = ? "
                            + "ORDER BY created_at DESC LIMIT ?")) {
                stmt.setInt(1, customerId);
                stmt.setInt(2, limit);
                orders = query(stmt);
            }
            if (orders.isEmpty()) {
                return List.of();
            }

            // order_id -> order_detail_id -> line, kept in query order
            Map<Integer, Map<Integer, OrderLineSummary>> linesByOrder = new HashMap<>();
            try (PreparedStatement stmt = conn.prepareStatement(
                    "SELECT od.order_id, od.order_detail_id, c.combo_name::text AS combo_name, "
                            + "od.order_qty, od.paid_with_rewards, mi.menu_item_name, cd.servings "
                            + "FROM order_details od "
                            + "JOIN combos c ON c.combo_id = od.combo_id "
                            + "LEFT JOIN combo_details cd ON cd.order_detail_id = od.order_detail_id "
                            + "LEFT JOIN menu_items mi ON mi.menu_item_id = cd.menu_item_id "
                            + "WHERE od.order_id = ANY(?) "
                            + "ORDER BY od.order_id, od.order_detail_id, cd.combo_detail_id")) {
                stmt.setArray(1, conn.createArrayOf("integer",
                        orders.stream().map(Order::orderId).toArray()));
                ResultSet rs = stmt.executeQuery();
                while (rs.next()) {
                    OrderLineSummary line = linesByOrder
                            .computeIfAbsent(rs.getInt("order_id"), id -> new LinkedHashMap<>())
                            .computeIfAbsent(rs.getInt("order_detail_id"), id -> {
                                try {
                                    return new OrderLineSummary(
                                            rs.getString("combo_name"),
                                            rs.getInt("order_qty"),
                                            rs.getBoolean("paid_with_rewards"),
                                            new ArrayList<>());
                                } catch (SQLException e) {
                                    throw new RuntimeException(e);
                                }
                            });
                    String itemName = rs.getString("menu_item_name");
                    // a double portion is listed twice
                    for (int i = 0; itemName != null && i < Math.max(1, rs.getInt("servings")); i++) {
                        line.items().add(itemName);
                    }
                }
            }
            List<CustomerOrder> result = new ArrayList<>();
            for (Order order : orders) {
                Map<Integer, OrderLineSummary> lines = linesByOrder.getOrDefault(order.orderId(), Map.of());
                result.add(new CustomerOrder(
                        order.orderId(),
                        order.createdAt(),
                        order.orderStatus(),
                        order.orderTotal(),
                        order.rewardsEarned(),
                        order.rewardsSpent(),
                        new ArrayList<>(lines.values())));
            }
            return result;
        }
    }

    // Fields left null in the request keep their current value
    public boolean updateOrder(int id, Order order) throws SQLException {
        try (Connection conn = pool.getConnection()) {
            PreparedStatement stmt = conn.prepareStatement(
                    "UPDATE orders SET order_status = COALESCE(?::order_status, order_status), "
                            + "payment_method = COALESCE(?::payment_method, payment_method), "
                            + "order_total = COALESCE(?, order_total), updated_at = CURRENT_TIMESTAMP "
                            + "WHERE order_id = ?");
            stmt.setString(1, order.orderStatus());
            stmt.setString(2, order.paymentMethod());
            stmt.setObject(3, order.orderTotal(), Types.DOUBLE);
            stmt.setInt(4, id);
            return stmt.executeUpdate() > 0;
        }
    }

    // order_details and combo_details reference the order, so they are deleted in the same statement
    public boolean deleteOrder(int id) throws SQLException {
        try (Connection conn = pool.getConnection()) {
            PreparedStatement stmt = conn.prepareStatement(
                    "WITH details AS (DELETE FROM order_details WHERE order_id = ? RETURNING order_detail_id), "
                            + "combos AS (DELETE FROM combo_details WHERE order_detail_id IN "
                            + "(SELECT order_detail_id FROM details)) "
                            + "DELETE FROM orders WHERE order_id = ?");
            stmt.setInt(1, id);
            stmt.setInt(2, id);
            return stmt.executeUpdate() > 0;
        }
    }

    private List<Order> query(PreparedStatement stmt) throws SQLException {
        List<Order> orders = new ArrayList<>();
        ResultSet rs = stmt.executeQuery();
        while (rs.next()) {
            orders.add(new Order(
                    rs.getInt("order_id"),
                    rs.getObject("customer_id", Integer.class),
                    rs.getObject("cashier_id", Integer.class),
                    rs.getString("order_status"),
                    rs.getString("order_channel"),
                    rs.getString("created_at"),
                    rs.getString("updated_at"),
                    rs.getString("payment_method"),
                    rs.getDouble("order_total"),
                    rs.getInt("rewards_earned"),
                    rs.getInt("rewards_spent")));
        }
        stmt.close();
        return orders;
    }


    // Helper functions used internally
    private int insertOrderRow(Connection conn, Integer customerId, Integer cashierId,
                               OrderChannel channel, PaymentType paymentType) throws SQLException {
        try (PreparedStatement stmt = conn.prepareStatement(
                "INSERT INTO orders (customer_id, cashier_id, order_channel, payment_method) "
                        + "VALUES (?, ?, ?::order_channel, ?::payment_method) RETURNING order_id")) {
            stmt.setObject(1, customerId, Types.INTEGER);
            stmt.setObject(2, cashierId, Types.INTEGER);
            stmt.setString(3, channel.dbValue());
            stmt.setString(4, paymentType.dbValue());
            ResultSet rs = stmt.executeQuery();
            rs.next();
            return rs.getInt("order_id");
        }
    }

    private void insertLine(Connection conn, int orderId, OrderLine line) throws SQLException {
        int orderDetailId;
        try (PreparedStatement stmt = conn.prepareStatement(
                "INSERT INTO order_details (order_id, combo_id, order_qty, paid_with_rewards) "
                        + "VALUES (?, ?, ?, ?) RETURNING order_detail_id")) {
            stmt.setInt(1, orderId);
            stmt.setInt(2, line.comboId());
            stmt.setInt(3, line.quantity());
            stmt.setBoolean(4, line.paidWithRewards());
            ResultSet rs = stmt.executeQuery();
            rs.next();
            orderDetailId = rs.getInt("order_detail_id");
        }

        try (PreparedStatement stmt = conn.prepareStatement(
                "INSERT INTO combo_details (order_detail_id, menu_item_id, servings) VALUES (?, ?, 1)")) {
            for (int menuItemId : line.menuItemIds()) {
                stmt.setInt(1, orderDetailId);
                stmt.setInt(2, menuItemId);
                stmt.addBatch();
            }
            stmt.executeBatch();
        }
    }

    private Order writeOrderTotal(Connection conn, int orderId) throws SQLException {
        PreparedStatement stmt = conn.prepareStatement(
                "WITH totals AS (SELECT "
                        + "COALESCE((SELECT SUM((" + EFFECTIVE_COMBO_PRICE + ") * od.order_qty) "
                        + "FROM order_details od "
                        + "JOIN combos c ON c.combo_id = od.combo_id "
                        + "WHERE od.order_id = ? AND NOT od.paid_with_rewards), 0) "
                        + "+ COALESCE((SELECT SUM(mi.premium_charge * od.order_qty) FROM order_details od "
                        + "JOIN combo_details cd ON cd.order_detail_id = od.order_detail_id "
                        + "JOIN menu_items mi ON mi.menu_item_id = cd.menu_item_id "
                        + "WHERE od.order_id = ? AND NOT od.paid_with_rewards), 0) AS cash_total, "
                        + "COALESCE((SELECT SUM(ROUND((" + EFFECTIVE_COMBO_PRICE
                        + ")::numeric * 10)::int * od.order_qty) "
                        + "FROM order_details od "
                        + "JOIN combos c ON c.combo_id = od.combo_id "
                        + "WHERE od.order_id = ? AND od.paid_with_rewards), 0) "
                        + "+ COALESCE((SELECT SUM(ROUND(mi.premium_charge::numeric * 10)::int * od.order_qty) "
                        + "FROM order_details od "
                        + "JOIN combo_details cd ON cd.order_detail_id = od.order_detail_id "
                        + "JOIN menu_items mi ON mi.menu_item_id = cd.menu_item_id "
                        + "WHERE od.order_id = ? AND od.paid_with_rewards), 0) AS points_spent) "
                        + "UPDATE orders SET order_total = totals.cash_total, "
                        + "rewards_spent = totals.points_spent::int, "
                        + "rewards_earned = CASE WHEN customer_id IS NULL THEN 0 "
                        + "ELSE CEIL(ROUND(totals.cash_total::numeric, 2))::int END "
                        + "FROM totals WHERE order_id = ? RETURNING " + COLUMNS);
        for (int i = 1; i <= 5; i++) {
            stmt.setInt(i, orderId);
        }
        return query(stmt).get(0);
    }

    private void applyRewards(Connection conn, Order order) throws SQLException {
        try (PreparedStatement stmt = conn.prepareStatement(
                "UPDATE users SET rewards_points = COALESCE(rewards_points, 0) + ? - ? "
                        + "WHERE user_id = ? AND COALESCE(rewards_points, 0) >= ?")) {
            stmt.setInt(1, order.rewardsEarned());
            stmt.setInt(2, order.rewardsSpent());
            stmt.setInt(3, order.customerId());
            stmt.setInt(4, order.rewardsSpent());
            if (stmt.executeUpdate() == 0) {
                throw new IllegalArgumentException("Not enough rewards points");
            }
        }
    }

    private void updateIngredientStock(Connection conn, int orderId) throws SQLException {
        try (PreparedStatement stmt = conn.prepareStatement(
                "UPDATE ingredients AS i SET quantity_in_stock = i.quantity_in_stock - u.used "
                        + "FROM (SELECT mid.ingredient_id, "
                        + "SUM(mid.ingredient_quantity * cd.servings * od.order_qty) AS used "
                        + "FROM order_details AS od "
                        + "JOIN combo_details AS cd ON cd.order_detail_id = od.order_detail_id "
                        + "JOIN menu_item_details AS mid ON mid.menu_item_id = cd.menu_item_id "
                        + "WHERE od.order_id = ? GROUP BY mid.ingredient_id) AS u "
                        + "WHERE i.ingredient_id = u.ingredient_id")) {
            stmt.setInt(1, orderId);
            stmt.executeUpdate();
        }
    }

    // Helper function for service
    public Map<Integer, MenuItemType> getActiveItemTypes(Collection<Integer> itemIds) throws SQLException {
        Map<Integer, MenuItemType> itemTypes = new HashMap<>();
        if (itemIds.isEmpty()) {
            return itemTypes;
        }
        try (Connection conn = pool.getConnection();
             PreparedStatement stmt = conn.prepareStatement(
                     "SELECT menu_item_id, menu_item_type::text AS menu_item_type "
                             + "FROM menu_items WHERE active = TRUE AND menu_item_id = ANY(?)")) {
            stmt.setArray(1, conn.createArrayOf("integer", itemIds.toArray()));
            ResultSet rs = stmt.executeQuery();
            while (rs.next()) {
                itemTypes.put(rs.getInt("menu_item_id"), MenuItemType.fromDb(rs.getString("menu_item_type")));
            }
        }
        return itemTypes;
    }

    public UserRole getActiveUserRole(int userId) throws SQLException {
        try (Connection conn = pool.getConnection();
            PreparedStatement stmt = conn.prepareStatement(
                 "SELECT user_role::text AS user_role FROM users WHERE user_id = ? AND active = TRUE")) {
            stmt.setInt(1, userId);
            ResultSet rs = stmt.executeQuery();
            return rs.next() ? UserRole.fromDb(rs.getString("user_role")) : null;
        }
    }
}
