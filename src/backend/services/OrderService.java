package services;

import java.sql.SQLException;
import java.util.*;

import models.*;
import repository.OrderRepository;

public class OrderService {
    private final OrderRepository orderRepository;

    public OrderService(OrderRepository orderRepository) {
        this.orderRepository = orderRepository;
    }

    public Order placeOrder(PlaceOrderRequest request, User caller) throws SQLException {
        PaymentType paymentType = PaymentType.fromDb(request.paymentMethod());
        if (paymentType == null) {
            throw new IllegalArgumentException("Invalid PaymentMethod: " + request.paymentMethod());
        }
        if (request.lines().isEmpty()) {
            throw new IllegalArgumentException("Order must have at least one line");
        }

        PlaceOrderRequest authorized = authorizeParties(request, caller);
        OrderChannel channel = OrderChannel.fromDb(authorized.channel());
        validateParties(authorized, channel);

        Set<Integer> itemIds = new HashSet<>();
        for (OrderLine line : authorized.lines()) {
            itemIds.addAll(line.menuItemIds());
        }
        Map<Integer, MenuItemType> itemTypes = orderRepository.getActiveItemTypes(itemIds);
        for (OrderLine line : authorized.lines()) {
            validateLine(line, itemTypes);
        }
        return orderRepository.placeOrder(authorized, channel, paymentType);
    }

    public Order getOrder(int id) throws SQLException {
        return orderRepository.getOrderById(id);
    }

    public List<Order> getRecentOrders(int n) throws SQLException {
        return orderRepository.getRecentOrders(n);
    }

    public List<CustomerOrder> getCustomerOrders(int customerId, int limit) throws SQLException {
        if (limit < 1 || limit > 100) {
            throw new IllegalArgumentException("n must be between 1 and 100");
        }
        return orderRepository.getOrdersForCustomer(customerId, limit);
    }

    public boolean updateOrder(int id, Order order) throws SQLException {
        return orderRepository.updateOrder(id, order);
    }

    public boolean deleteOrder(int id) throws SQLException {
        return orderRepository.deleteOrder(id);
    }

    //Helpers
    private void validateLine(OrderLine line, Map<Integer, MenuItemType> itemTypes) {
        if (line.comboId() == null) {
            throw new IllegalArgumentException("Order line must have a comboId");
        }
        ComboType combo = ComboType.fromId(line.comboId());
        if (combo == null) {
            throw new IllegalArgumentException("Unknown comboId: " + line.comboId());
        }
        if (line.quantity() <= 0) {
            throw new IllegalArgumentException("Quantity must be greater than zero");
        }

        Map<MenuItemType, Integer> counts = new EnumMap<>(MenuItemType.class);
        for (Integer id : line.menuItemIds()) {
            MenuItemType type = itemTypes.get(id);
            if (type == null) {
                throw new IllegalArgumentException("ItemId does not exist or not available: " + id);
            }
            counts.merge(type, 1, Integer::sum);
        }

        if (combo.isALaCarte()) {
            if (line.menuItemIds().size() != 1 || counts.containsKey(MenuItemType.DRINK)) {
                throw new IllegalArgumentException("A La Carte must be one side, entree, or appetizer (not a drink)");
            }
            return;
        }
        for (MenuItemType type : MenuItemType.values()) {
            int required = combo.limitFor(type);
            if (counts.getOrDefault(type, 0) != required) {
                throw new IllegalArgumentException(
                        combo.displayName() + " requires " + required + " " + type.dbValue() + "(s)");
            }
        }
    }

    // Customer tokens place online orders for themselves. Cashier/manager tokens place
    // in-store orders as the cashier; body customerId may attach the guest being served.
    private PlaceOrderRequest authorizeParties(PlaceOrderRequest request, User caller) {
        return switch (caller.userRole()) {
            case CUSTOMER -> new PlaceOrderRequest(
                    caller.userId(),
                    null,
                    OrderChannel.ONLINE.dbValue(),
                    request.paymentMethod(),
                    request.lines());
            case CASHIER, MANAGER -> new PlaceOrderRequest(
                    request.customerId(),
                    caller.userId(),
                    OrderChannel.IN_STORE.dbValue(),
                    request.paymentMethod(),
                    request.lines());
            default -> throw new IllegalArgumentException("Action not permitted");
        };
    }

    private void validateParties(PlaceOrderRequest request, OrderChannel channel) throws SQLException {
        if (request.customerId() != null && orderRepository.getActiveUserRole(request.customerId()) == null) {
            throw new IllegalArgumentException("Unknown or inactive customer: " + request.customerId());
        }
        if (channel == OrderChannel.IN_STORE) {
            if (request.cashierId() == null) {
                throw new IllegalArgumentException("In-store orders need a cashierId");
            }
        } else {
            if (request.cashierId() != null) {
                throw new IllegalArgumentException("Online orders cannot have a cashier");
            }
            if (request.customerId() == null) {
                throw new IllegalArgumentException("Online orders need a customerId");
            }
        }
    }
}

// Services does not know about http and deals with java types + our own models
