package controllers;

import io.javalin.config.JavalinConfig;
import io.javalin.http.Context;
import models.UserRole;
import services.ReportsService;

import java.sql.SQLException;

public class ReportsController {
    private final ReportsService reportsService;

    public ReportsController(ReportsService reportsService) {
        this.reportsService = reportsService;
    }

    public void registerRoutes(JavalinConfig config) {
        config.routes.get("/reports/sales", this::getSalesReport, UserRole.MANAGER);
        config.routes.get("/reports/product-usage", this::getProductUsage, UserRole.MANAGER);
        config.routes.get("/reports/restock", this::getRestockReport, UserRole.MANAGER);
        config.routes.get("/reports/x", this::getXReport, UserRole.MANAGER);
    }

    // GET /reports/sales?start=YYYY-MM-DD&end=YYYY-MM-DD
    public void getSalesReport(Context ctx) throws SQLException {
        try {
            ctx.json(reportsService.getSalesReport(ctx.queryParam("start"), ctx.queryParam("end")));
        } catch (IllegalArgumentException e) {
            ctx.status(400).result(e.getMessage());
        }
    }

    // GET /reports/product-usage?start=YYYY-MM-DD&end=YYYY-MM-DD&storageType=pantry
    public void getProductUsage(Context ctx) throws SQLException {
        try {
            ctx.json(reportsService.getProductUsage(
                    ctx.queryParam("start"), ctx.queryParam("end"), ctx.queryParam("storageType")));
        } catch (IllegalArgumentException e) {
            ctx.status(400).result(e.getMessage());
        }
    }

    // GET /reports/restock?storageType=freezer
    public void getRestockReport(Context ctx) throws SQLException {
        try {
            ctx.json(reportsService.getRestockReport(ctx.queryParam("storageType")));
        } catch (IllegalArgumentException e) {
            ctx.status(400).result(e.getMessage());
        }
    }

    // GET /reports/x
    public void getXReport(Context ctx) throws SQLException {
        ctx.json(reportsService.getXReport());
    }
}