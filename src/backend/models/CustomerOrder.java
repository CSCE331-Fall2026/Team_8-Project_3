package models;

import java.util.List;

public record CustomerOrder(
        Integer orderId,
        String createdAt,
        String orderStatus,
        Double orderTotal,
        Integer rewardsEarned,
        Integer rewardsSpent,
        List<OrderLineSummary> lines) {

}