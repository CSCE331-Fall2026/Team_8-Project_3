package controllers;

import java.sql.SQLException;
import java.util.List;

import io.javalin.http.Context;
import io.javalin.config.JavalinConfig;

import models.Order;
import models.PlaceOrderRequest;
import models.User;
import models.UserRole;
import services.OrderService;

public class OrderController {
    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    public void registerRoutes(JavalinConfig config) {
        config.routes.post("/orders", this::placeOrder,
                UserRole.MANAGER, UserRole.CUSTOMER, UserRole.CASHIER);
        config.routes.get("/orders/mine", this::getMyOrders, UserRole.CUSTOMER);
        config.routes.get("/orders/{orderID}", this::getOrderByID, UserRole.values());
        config.routes.get("/orders", this::getOrders,
                UserRole.MANAGER, UserRole.KITCHEN, UserRole.CASHIER);
        config.routes.put("/orders/{orderID}", this::updateOrder, UserRole.MANAGER);
        config.routes.delete("/orders/{orderID}", this::deleteOrder, UserRole.MANAGER);
    }

    // POST /orders
    public void placeOrder(Context ctx) throws SQLException {
        User caller = ctx.attribute("user");
        PlaceOrderRequest request = ctx.bodyAsClass(PlaceOrderRequest.class);

        try {
            Order createdOrder = orderService.placeOrder(request, caller);
            ctx.status(201).json(createdOrder);
        } catch (IllegalArgumentException e) {
            ctx.status(400).result(e.getMessage());
        }
    }

    // GET /orders/{orderID}
    public void getOrderByID(Context ctx) throws SQLException {
        User caller = ctx.attribute("user");
        int orderID = ctx.pathParamAsClass("orderID", Integer.class).get();

        Order order = orderService.getOrder(orderID);
        boolean isOwner = order != null && caller.userId().equals(order.customerId());
        if (order == null || (caller.userRole() == UserRole.CUSTOMER && !isOwner)) {
            ctx.status(404).result("Order not found");
            return;
        }
        ctx.json(order);
    }

    // GET /orders?n=10
    public void getOrders(Context ctx) throws SQLException {
        int n = ctx.queryParamAsClass("n", Integer.class)
                .check(value -> value > 0, "n must be a positive number")
                .get();

        List<Order> orders = orderService.getRecentOrders(n);
        ctx.json(orders);
    }

    // GET /orders/mine?n=20 (the signed-in customer's own orders, newest first)
    public void getMyOrders(Context ctx) throws SQLException {
        User caller = ctx.attribute("user");
        int n = ctx.queryParamAsClass("n", Integer.class).getOrDefault(20);

        try {
            ctx.json(orderService.getCustomerOrders(caller.userId(), n));
        } catch (IllegalArgumentException e) {
            ctx.status(400).result(e.getMessage());
        }
    }

    // PUT /orders/{orderID}
    public void updateOrder(Context ctx) throws SQLException {
        int orderID = ctx.pathParamAsClass("orderID", Integer.class).get();
        Order order = ctx.bodyAsClass(Order.class);

        boolean updated = orderService.updateOrder(orderID, order);
        if (!updated) {
            ctx.status(404).result("Order not found");
            return;
        }
        ctx.status(200).result("Order updated");
    }

    // DELETE /orders/{orderID}
    public void deleteOrder(Context ctx) throws SQLException {
        int orderID = ctx.pathParamAsClass("orderID", Integer.class).get();

        boolean deleted = orderService.deleteOrder(orderID);
        if (!deleted) {
            ctx.status(404).result("Order not found");
            return;
        }
        ctx.status(204);
    }
}

