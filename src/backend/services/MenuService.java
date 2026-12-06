package services;

import models.Combo;
import models.CreateMenuItemRequest;
import models.MenuItem;
import models.RecipeIngredient;
import repository.MenuRepository;

import java.sql.SQLException;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class MenuService {
    private final MenuRepository menuRepository;

    public MenuService(MenuRepository menuRepository) {
        this.menuRepository = menuRepository;
    }

    public MenuItem createMenuItem(CreateMenuItemRequest request) throws SQLException {
        String name = request.menuItemName() == null ? "" : request.menuItemName().trim();
        if (name.isEmpty()) {
            throw new IllegalArgumentException("Menu item name is required");
        }
        if (name.length() > 50) {
            throw new IllegalArgumentException("Menu item name must be 50 characters or less");
        }
        if (request.menuItemType() == null) {
            throw new IllegalArgumentException("Menu item type is required");
        }
        if (request.premiumCharge() < 0) {
            throw new IllegalArgumentException("Premium charge cannot be negative");
        }
        if (request.ingredients().isEmpty()) {
            throw new IllegalArgumentException("At least one ingredient is required");
        }
        Set<Integer> seen = new HashSet<>();
        for (RecipeIngredient ingredient : request.ingredients()) {
            if (ingredient.ingredientId() == null || !seen.add(ingredient.ingredientId())) {

                throw new IllegalArgumentException("Each ingredient must be listed once");
            }
            if (ingredient.quantity() == null || ingredient.quantity() <= 0) {
                throw new IllegalArgumentException("Ingredient quantities must be greater than 0");
            }
        }
        if (menuRepository.menuItemNameExists(name)) {
            throw new IllegalArgumentException("A menu item with this name already exists");
        }
        // Ten points redeem for one dollar
        int premiumRewardCost = (int) Math.round(request.premiumCharge() * 10);
        CreateMenuItemRequest cleaned = new CreateMenuItemRequest(
                name, request.menuItemType(), request.premiumCharge(), request.ingredients());
        return menuRepository.insertMenuItem(cleaned, premiumRewardCost);
    }

    public MenuItem getMenuItemByID(int id) throws SQLException {
        return menuRepository.getMenuItemByID(id);
    }

    public List<MenuItem> getMenuItems() throws SQLException {
        return menuRepository.getMenuItems();
    }

    public boolean updateMenuItem(int id, MenuItem menuItem) throws SQLException {
        return menuRepository.updateMenuItem(id, menuItem);
    }

    public boolean deleteMenuItem(int id) throws SQLException {
        return menuRepository.deleteMenuItem(id);
    }
}
