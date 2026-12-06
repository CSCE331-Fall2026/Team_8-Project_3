package models;

import java.util.List;

public record CreateMenuItemRequest(
        String menuItemName,
        MenuItemType menuItemType,
        Double premiumCharge,
        List<RecipeIngredient> ingredients) {
    public CreateMenuItemRequest {
        premiumCharge = premiumCharge == null ? 0.0 : premiumCharge;
        ingredients = ingredients == null ? List.of() : List.copyOf(ingredients);
    }
}