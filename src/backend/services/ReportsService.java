package services;

import models.XReportRow;
import models.ProductUsageRow;
import models.RestockReportRow;
import models.SalesReportRow;
import repository.ReportsRepository;

import java.sql.SQLException;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Set;

public class ReportsService {
    private static final Set<String> STORAGE_TYPES = Set.of("freezer", "refrigerator", "pantry");

    private final ReportsRepository reportsRepository;

    public ReportsService(ReportsRepository reportsRepository) {
        this.reportsRepository = reportsRepository;
    }

    public List<SalesReportRow> getSalesReport(String start, String end) throws SQLException {
        LocalDate startDate = parseDate("start", start);
        LocalDate endDate = parseDate("end", end);
        checkRange(startDate, endDate);
        return reportsRepository.getSalesReport(startDate, endDate);
    }

    public List<ProductUsageRow> getProductUsage(String start, String end, String storageType) throws SQLException {
        LocalDate startDate = parseDate("start", start);
        LocalDate endDate = parseDate("end", end);
        checkRange(startDate, endDate);
        return reportsRepository.getProductUsage(startDate, endDate, parseStorageType(storageType));
    }

    public List<RestockReportRow> getRestockReport(String storageType) throws SQLException {
        return reportsRepository.getRestockReport(parseStorageType(storageType));
    }

    public List<XReportRow> getXReport() throws SQLException {
        return reportsRepository.getXReport();
    }

    private static LocalDate parseDate(String field, String value) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(field + " is required (YYYY-MM-DD)");
        }
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException(field + " must be a date in YYYY-MM-DD format");
        }
    }

    private static void checkRange(LocalDate start, LocalDate end) {
        if (start.isAfter(end)) {
            throw new IllegalArgumentException("start must be on or before end");
        }
    }

    // A missing storage type or "all" means no filter
    private static String parseStorageType(String value) {
        if (value == null || value.isBlank() || value.equalsIgnoreCase("all")) {
            return null;
        }
        String storageType = value.toLowerCase();
        if (!STORAGE_TYPES.contains(storageType)) {
            throw new IllegalArgumentException("storageType must be freezer, refrigerator, pantry or all");
        }
        return storageType;
    }
}