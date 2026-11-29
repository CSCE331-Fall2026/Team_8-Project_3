package controllers;

import io.javalin.config.JavalinConfig;
import io.javalin.http.Context;
import models.Access;
import models.Combo;
import models.UpdateComboRequest;
import models.UserRole;
import services.CombosService;

import java.sql.SQLException;
import java.util.List;

public class CombosController {
    private final CombosService comboService;

    public CombosController(CombosService comboService) {
        this.comboService = comboService;
    }

    public void registerRoutes(JavalinConfig config) {
        config.routes.get("/combos", this::getCombos, Access.PUBLIC);
        config.routes.get("/combos/{comboID}", this::getComboByID, Access.PUBLIC);
        config.routes.patch("/combos/{comboID}", this::updateCombo, UserRole.MANAGER);
    }

    // GET /combos
    public void getCombos(Context ctx) throws SQLException {
        List<Combo> combos = comboService.getCombos();
        ctx.json(combos);
    }

    // GET /combos/{comboID}
    public void getComboByID(Context ctx) throws SQLException {
        int comboID = ctx.pathParamAsClass("comboID", Integer.class).get();

        Combo combo = comboService.getComboByID(comboID);
        if (combo == null) {
            ctx.status(404).result("Combo not found");
            return;
        }
        ctx.json(combo);
    }

    // PATCH /combos/{comboID}
    public void updateCombo(Context ctx) throws SQLException {
        int comboID = ctx.pathParamAsClass("comboID", Integer.class).get();
        UpdateComboRequest request = ctx.bodyAsClass(UpdateComboRequest.class);

        Combo updated = comboService.updateCombo(comboID, request);
        if (updated == null) {
            ctx.status(404).result("Combo not found");
            return;
        }
        ctx.json(updated);
    }
}
