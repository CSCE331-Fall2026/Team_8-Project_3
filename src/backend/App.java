import io.javalin.Javalin;
import java.util.Arrays;
import javax.sql.DataSource;

import controllers.CombosController;
import controllers.IngredientsController;
import controllers.OrderController;
import controllers.MenuController;
import controllers.ReportsController;
import controllers.TranslationController;
import controllers.UsersController;
import database.Database;
import firebase.AccessControl;
import firebase.FirebaseSetup;
import repository.CombosRepository;
import repository.IngredientRepository;
import repository.MenuRepository;
import repository.OrderRepository;
import repository.ReportsRepository;
import repository.TranslationRepository;
import repository.UsersRepository;
import services.CombosService;
import services.IngredientService;
import services.MenuService;
import services.OrderService;
import services.ReportsService;
import services.TranslationService;
import services.UsersService;


public class App {
    public static void main(String[] args) {
        DataSource pool = null;

        try {
            pool = Database.dataSource();
        } catch (ExceptionInInitializerError e) {
            System.err.println("Error connecting to database: " + e.getCause().getMessage());
            System.exit(1);
        }

        try {
            FirebaseSetup.init();
        } catch (Exception e) {
            Throwable cause = e.getCause() != null ? e.getCause() : e;
            System.err.println("Error initializing FirebaseApp: " + cause.getMessage());
            System.exit(1);
        }

        CombosRepository combosRepository = new CombosRepository(pool);
        CombosService combosService = new CombosService(combosRepository);
        CombosController combosController = new CombosController(combosService);

        OrderRepository orderRepository = new OrderRepository(pool);
        OrderService orderService = new OrderService(orderRepository);
        OrderController orderController = new OrderController(orderService);

        MenuRepository menuRepository = new MenuRepository(pool);
        MenuService menuService = new MenuService(menuRepository);
        MenuController menuController = new MenuController(menuService);

        IngredientRepository ingredientRepository = new IngredientRepository(pool);
        IngredientService ingredientService = new IngredientService(ingredientRepository);
        IngredientsController ingredientsController = new IngredientsController(ingredientService);

        ReportsRepository reportsRepository = new ReportsRepository(pool);
        ReportsService reportsService = new ReportsService(reportsRepository);
        ReportsController reportsController = new ReportsController(reportsService);

        UsersRepository usersRepository = new UsersRepository(pool);
        UsersService usersService = new UsersService(usersRepository);
        UsersController usersController = new UsersController(usersService);

        TranslationRepository translationRepository = new TranslationRepository(pool);
        TranslationService translationService = new TranslationService(translationRepository);
        TranslationController translationController = new TranslationController(translationService);

        Javalin app = Javalin.create(config -> {
            AccessControl.register(config, usersService);
            combosController.registerRoutes(config);
            orderController.registerRoutes(config);
            menuController.registerRoutes(config);
            ingredientsController.registerRoutes(config);
            reportsController.registerRoutes(config);
            usersController.registerRoutes(config);
            translationController.registerRoutes(config);
            config.bundledPlugins.enableCors(cors -> {
                cors.addRule(rule -> {
                    String[] configured = allowedOrigins();
                    String[] rest = new String[configured.length + 1];
                    rest[0] = "http://localhost:5174";
                    System.arraycopy(configured, 0, rest, 1, configured.length);
                    rule.allowHost("http://localhost:5173", rest);
                });
            });
        });

        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            app.stop();
            Database.close();
        }));

        // Render supplies PORT and requires binding to 0.0.0.0
        String port = System.getenv("PORT");
        app.start("0.0.0.0", port == null || port.isBlank() ? 8080 : Integer.parseInt(port));
    }

    // Comma-separated deployed frontend origins, e.g. https://team8.onrender.com
    private static String[] allowedOrigins() {
        String origins = System.getenv("CORS_ORIGINS");
        if (origins == null || origins.isBlank()) {
            return new String[0];
        }
        return Arrays.stream(origins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toArray(String[]::new);
    }
}
