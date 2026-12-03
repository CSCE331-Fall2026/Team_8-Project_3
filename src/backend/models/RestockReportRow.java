package models;

public record RestockReportRow(
        Integer ingredientId,
        String itemName,
        String storageType,
        Double quantityInStock,
        Double minimumThreshold,
        String unit,
        Integer shelfLifeDays,
        String expiresOn,
        Integer daysUntilExpiry,
        String status) {

}