package models;

public record Combo(
        Integer comboId,
        String comboName,
        Double comboPrice,
        Integer rewardsCost,
        String imageUrl) {
}
