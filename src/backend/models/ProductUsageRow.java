package models;

public record ProductUsageRow(
        String itemName,
        String storageType,
        Double quantityUsed,
        String unit) {

}