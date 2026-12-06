package models;

import java.util.List;

public record OrderLineSummary(
        String comboName,
        Integer quantity,
        Boolean paidWithRewards,
        List<String> items) {

}
