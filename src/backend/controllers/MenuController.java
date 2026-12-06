package controllers;

import io.javalin.config.JavalinConfig;
import io.javalin.http.Context;
import models.*;
import services.MenuService;

import java.sql.SQLException;
import java.util.List;


public class MenuController {
    private final MenuService menuService;
    private static final String FOREIGN_KEY_VIOLATION = "23503";

    public MenuController(MenuService menuService) {
        this.menuService = menuService;
    }

    public void registerRoutes(JavalinConfig config) {
        config.routes.post("/menu", this::createMenuItem, UserRole.MANAGER);
        config.routes.get("/menu/{menuItemID}", this::getMenuItemByID, Access.PUBLIC);
        config.routes.get("/menu", this::getMenuItems, Access.PUBLIC);
        config.routes.put("/menu/{menuItemID}", this::updateMenuItem, UserRole.MANAGER);
        config.routes.delete("/menu/{menuItemID}", this::deleteMenuItem, UserRole.MANAGER);
    }

    // POST /menu
    public void createMenuItem(Context ctx) throws SQLException {
        CreateMenuItemRequest request = ctx.bodyAsClass(CreateMenuItemRequest.class);
        try {
            MenuItem created = menuService.createMenuItem(request);
            ctx.status(201).json(created);
        } catch (IllegalArgumentException e) {
            ctx.status(400).result(e.getMessage());
        } catch (SQLException e) {
            if (FOREIGN_KEY_VIOLATION.equals(e.getSQLState())) {
                ctx.status(400).result("One or more ingredients do not exist");
                return;
            }
            throw e;
        }
    }

    // GET /menu/{menuItemID}
    public void getMenuItemByID(Context ctx) throws SQLException {
        int menuItemID = ctx.pathParamAsClass("menuItemID", Integer.class).get();

        MenuItem menuItem = menuService.getMenuItemByID(menuItemID);
        if (menuItem == null) {
            ctx.status(404).result("Menu Item not found");
            return;
        }
        ctx.json(menuItem);
    }

    // GET /menu
    public void getMenuItems(Context ctx) throws SQLException {
        List<MenuItem> menuItems = menuService.getMenuItems();
        ctx.json(menuItems);
    }

    // PUT /menu/{menuItemID}
    public void updateMenuItem(Context ctx) throws SQLException {
        int menuItemID = ctx.pathParamAsClass("menuItemID", Integer.class).get();
        MenuItem menuItem = ctx.bodyAsClass(MenuItem.class);

        boolean updated = menuService.updateMenuItem(menuItemID, menuItem);
        if (!updated) {
            ctx.status(404).result("Menu item not found");
            return;
        }
        ctx.status(200).result("Menu item updated");
    }

    // DELETE /menu/{menuItemID}
    public void deleteMenuItem(Context ctx) throws SQLException {
        int menuItemID = ctx.pathParamAsClass("menuItemID", Integer.class).get();

        boolean deleted = menuService.deleteMenuItem(menuItemID);
        if (!deleted) {
            ctx.status(404).result("Menu item not found");
            return;
        }
        ctx.status(204);
    }
}

